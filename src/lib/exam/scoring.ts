/**
 * Server-side examination scoring (Prompt 8: marking and evaluation engine).
 *
 * The scoring engine is deliberately pure: it takes a frozen profile, a
 * delivered paper and candidate responses, and returns an auditable result. No
 * database, React or network code belongs here, which is what makes the rules
 * unit-testable and safe to run inside a route handler.
 *
 * Prompt 8 restructured the engine around *versioned scoring strategies*
 * (`scoring-strategy.ts`): the profile's `marking.strategy` field selects the
 * evaluation program, this module orchestrates it — normalizing responses,
 * validating the paper, aggregating official totals, section breakdowns and
 * the per-question-type rollup. Exact rational arithmetic is used throughout:
 * a 2-mark GATE MCQ answered incorrectly is exactly -2/3, never
 * -0.6666666666666666.
 */

import {
  add,
  compare,
  fromRational,
  roundFraction,
  toNumber,
  toRational,
  ZERO,
  type Fraction,
} from './fractions'
import { getSectionNodes, descendantLeafIds } from './blueprint'
import { assertValidExamPaper, validateExamPaper, type PaperValidationOptions } from './paper'
import { validateExamProfile } from './validate'
import {
  ScoringStrategyError,
  resolveScoringStrategy,
  stampFor,
  type ScoringStrategy,
} from './scoring-strategy'
import type {
  CandidateResponse,
  ExamPaper,
  ExamProfile,
  ExamQuestion,
  ExamScoreResult,
  QuestionScore,
  ResponseTypeScore,
  ScoreCounts,
  SectionScore,
} from './types'

export type ResponseCollection =
  | CandidateResponse[]
  | Record<string, CandidateResponse>

export interface ScoreExamOptions {
  /** Validate the delivered paper before scoring. Defaults to true. */
  validatePaper?: boolean
  /** Options forwarded to paper validation when enabled. */
  paperValidation?: PaperValidationOptions
  /**
   * Re-run semantic profile validation. Defaults to true so a score can never
   * be produced from a hand-edited configuration object.
   */
  validateProfile?: boolean
  /** Fixed clock for deterministic tests. */
  now?: Date | string
}

export class ExamScoringError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ExamScoringError'
  }
}

function normalizeResponses(
  responses: ResponseCollection,
): Map<string, CandidateResponse> {
  const map = new Map<string, CandidateResponse>()

  if (Array.isArray(responses)) {
    for (const response of responses) {
      if (!response || typeof response.questionId !== 'string' || response.questionId.trim() === '') {
        throw new ExamScoringError('Every response must have a non-empty questionId')
      }
      if (map.has(response.questionId)) {
        throw new ExamScoringError(`Duplicate response for question "${response.questionId}"`)
      }
      map.set(response.questionId, response)
    }
    return map
  }

  for (const [questionId, response] of Object.entries(responses)) {
    if (!response) continue
    map.set(questionId, { ...response, questionId })
  }
  return map
}

/**
 * Penalty magnitude for one incorrect single-correct question, delegated to
 * the profile's selected strategy. Exported for the paper builder (the
 * candidate-facing marking summary) and diagnostics.
 */
export function incorrectPenalty(
  profile: ExamProfile,
  question: ExamQuestion,
): Fraction {
  try {
    return resolveScoringStrategy(profile.marking).penaltyForIncorrect(profile, question)
  } catch (error) {
    if (error instanceof ScoringStrategyError) {
      throw new ExamScoringError(error.message)
    }
    throw error
  }
}

/**
 * Score a single question through the strategy the profile's marking scheme
 * selects. Exported so unit tests and admin diagnostics can inspect individual
 * decisions.
 */
export function scoreQuestion(
  profile: ExamProfile,
  question: ExamQuestion,
  response: CandidateResponse | null = null,
): QuestionScore {
  const strategy = resolveStrategy(profile)
  return strategy.evaluateQuestion(profile, question, response)
}

function resolveStrategy(profile: ExamProfile): ScoringStrategy {
  try {
    return resolveScoringStrategy(profile.marking)
  } catch (error) {
    if (error instanceof ScoringStrategyError) {
      throw new ExamScoringError(error.message)
    }
    throw error
  }
}

interface Aggregate {
  questionCount: number
  answered: number
  correct: number
  incorrect: number
  partial: number
  unanswered: number
  dropped: number
  awarded: Fraction
  penalty: Fraction
  raw: Fraction
}

function emptyAggregate(): Aggregate {
  return {
    questionCount: 0,
    answered: 0,
    correct: 0,
    incorrect: 0,
    partial: 0,
    unanswered: 0,
    dropped: 0,
    awarded: ZERO,
    penalty: ZERO,
    raw: ZERO,
  }
}

function addToAggregate(aggregate: Aggregate, score: QuestionScore): void {
  aggregate.questionCount += 1
  if (score.answered) aggregate.answered += 1
  if (score.outcome === 'correct') aggregate.correct += 1
  else if (score.outcome === 'incorrect') aggregate.incorrect += 1
  else if (score.outcome === 'partial') aggregate.partial += 1
  else if (score.outcome === 'unanswered') aggregate.unanswered += 1
  else aggregate.dropped += 1

  aggregate.awarded = add(aggregate.awarded, fromRational(score.marksAwardedExact))
  aggregate.penalty = add(aggregate.penalty, fromRational(score.penaltyExact))
  aggregate.raw = add(aggregate.raw, fromRational(score.netMarksExact))
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function countsFromAggregate(
  aggregate: Aggregate,
  maxMarks: number,
  profile: ExamProfile,
  finalExact: Fraction,
): ScoreCounts {
  const attempted = aggregate.correct + aggregate.incorrect + aggregate.partial
  const accuracyDenominator =
    profile.result.accuracyBasis === 'attempted'
      ? attempted
      : aggregate.questionCount
  return {
    questionCount: aggregate.questionCount,
    answered: aggregate.answered,
    correct: aggregate.correct,
    incorrect: aggregate.incorrect,
    partial: aggregate.partial,
    unanswered: aggregate.unanswered,
    dropped: aggregate.dropped,
    marksAwarded: toNumber(aggregate.awarded),
    penalty: toNumber(aggregate.penalty),
    rawScore: roundFraction(aggregate.raw, profile.result.roundingDecimals),
    finalScore: roundFraction(finalExact, profile.result.roundingDecimals),
    maxMarks,
    percentage: maxMarks > 0 ? round2((toNumber(finalExact) / maxMarks) * 100) : 0,
    accuracy:
      accuracyDenominator > 0
        ? round2((aggregate.correct / accuracyDenominator) * 100)
        : 0,
  }
}

/**
 * Question-type performance rollup (Prompt 8): official per-question outcomes
 * grouped by response format, in the order the profile declares its question
 * types (falling back to a stable canonical order for profiles that list none).
 */
function responseTypeScores(
  profile: ExamProfile,
  questions: ExamQuestion[],
  scores: QuestionScore[],
): ResponseTypeScore[] {
  const declared = profile.questionTypes.length > 0
    ? profile.questionTypes
    : (['single', 'multiple', 'numeric'] as const)
  const order = new Map<string, number>(
    declared.map((type, index) => [type as string, index] as [string, number]),
  )

  const byType = new Map<string, { questions: ExamQuestion[]; scores: QuestionScore[] }>()
  for (let i = 0; i < questions.length; i += 1) {
    const question = questions[i]
    const score = scores[i]
    if (!score) continue
    const bucket = byType.get(question.responseType) ?? { questions: [], scores: [] }
    bucket.questions.push(question)
    bucket.scores.push(score)
    byType.set(question.responseType, bucket)
  }

  const rollup: ResponseTypeScore[] = []
  for (const [responseType, bucket] of byType) {
    const aggregate = emptyAggregate()
    let marksAvailable = 0
    let timeSpentSec = 0
    for (const score of bucket.scores) {
      addToAggregate(aggregate, score)
      marksAvailable += score.marksAvailable
      timeSpentSec += score.timeSpentSec
    }
    const attempted = aggregate.correct + aggregate.incorrect + aggregate.partial
    const accuracyDenominator =
      profile.result.accuracyBasis === 'attempted' ? attempted : aggregate.questionCount
    rollup.push({
      responseType: responseType as ResponseTypeScore['responseType'],
      questionCount: aggregate.questionCount,
      answered: aggregate.answered,
      correct: aggregate.correct,
      incorrect: aggregate.incorrect,
      unanswered: aggregate.unanswered,
      marksAvailable,
      marksAwarded: toNumber(aggregate.awarded),
      penalty: toNumber(aggregate.penalty),
      netMarks: roundFraction(aggregate.raw, profile.result.roundingDecimals),
      accuracy:
        accuracyDenominator > 0
          ? round2((aggregate.correct / accuracyDenominator) * 100)
          : 0,
      timeSpentSec,
    })
  }

  rollup.sort((left, right) => {
    const leftOrder = order.get(left.responseType) ?? declared.length
    const rightOrder = order.get(right.responseType) ?? declared.length
    return leftOrder - rightOrder || left.responseType.localeCompare(right.responseType)
  })
  return rollup
}

/**
 * Score a delivered paper. By default the paper is validated against the
 * profile first, so a paper with missing answer keys, wrong section counts or
 * disallowed marks can never be scored silently. Evaluation itself runs
 * through the versioned strategy the profile's marking scheme selects; the
 * result stamps that strategy so every score is reproducible and auditable.
 */
export function scoreExam(
  profile: ExamProfile,
  paper: ExamPaper,
  responses: ResponseCollection,
  options: ScoreExamOptions = {},
): ExamScoreResult {
  if (options.validateProfile !== false) {
    const profileValidation = validateExamProfile(profile)
    if (!profileValidation.ok) {
      const details = profileValidation.errors
        .map((issue) => `${issue.path} (${issue.code}) ${issue.message}`)
        .join('; ')
      throw new ExamScoringError(`Cannot score with an invalid profile: ${details}`)
    }
  }

  if (options.validatePaper !== false) {
    if (options.paperValidation) {
      assertValidExamPaper(profile, paper, options.paperValidation)
    } else {
      const paperValidation = validateExamPaper(profile, paper)
      if (!paperValidation.ok) {
        const details = paperValidation.errors
          .map((issue) => `${issue.path} (${issue.code}) ${issue.message}`)
          .join('; ')
        throw new ExamScoringError(`Cannot score an invalid paper: ${details}`)
      }
    }
  }

  const strategy = resolveStrategy(profile)
  const responseMap = normalizeResponses(responses)
  const questionScores = paper.questions.map((question) =>
    strategy.evaluateQuestion(profile, question, responseMap.get(question.id) ?? null),
  )

  const totalAggregate = emptyAggregate()
  for (const score of questionScores) addToAggregate(totalAggregate, score)

  const rawExact = totalAggregate.raw
  const finalExact =
    profile.result.clampTotalToZero && compare(rawExact, ZERO) < 0 ? ZERO : rawExact

  const scoreByQuestion = new Map(questionScores.map((score) => [score.questionId, score]))
  const sectionScores: SectionScore[] = []

  for (const node of getSectionNodes(profile)) {
    const leafIds = descendantLeafIds(node.section)
    const aggregate = emptyAggregate()
    for (const leafId of leafIds) {
      for (const question of paper.questions) {
        if (question.sectionId !== leafId) continue
        const score = scoreByQuestion.get(question.id)
        if (score) addToAggregate(aggregate, score)
      }
    }
    // Clamping is a total-paper rule only. Section scores remain signed so the
    // breakdown stays additive and a negative section is visible to the
    // candidate/admin instead of being silently rewritten to zero.
    const counts = countsFromAggregate(
      aggregate,
      node.section.marks,
      profile,
      aggregate.raw,
    )
    sectionScores.push({
      ...counts,
      sectionId: node.section.id,
      sectionCode: node.section.code,
      sectionName: node.section.name,
      parentSectionIds: [...node.parentIds],
    })
  }

  const totals = countsFromAggregate(
    totalAggregate,
    profile.totalMarks,
    profile,
    finalExact,
  )

  const calculatedAt =
    options.now === undefined
      ? new Date().toISOString()
      : options.now instanceof Date
        ? options.now.toISOString()
        : options.now

  return {
    profile: {
      id: profile.id,
      code: profile.code,
      version: profile.version,
      name: profile.name,
    },
    strategy: stampFor(strategy),
    paperId: paper.id ?? null,
    totals,
    sections: sectionScores,
    responseTypes: responseTypeScores(profile, paper.questions, questionScores),
    questions: questionScores,
    exact: {
      rawScore: toRational(rawExact),
      finalScore: toRational(finalExact),
    },
    calculatedAt,
  }
}

/**
 * Versioned scoring strategies (Prompt 8 — marking and evaluation engine).
 *
 * A scoring strategy is the versioned *program* that interprets a profile's
 * marking scheme: it decides, for one question and one candidate response,
 * whether the answer is correct, and what marks and penalty follow. The
 * strategy is selected by data — `marking.strategy` on the exam profile —
 * never by branching on the exam family inside result pages or routes.
 *
 * Registry discipline:
 *
 * - Every strategy is registered under the stable key `id@version`.
 * - Registered strategies are immutable: fixing behaviour means registering a
 *   new version, exactly like profile versioning (Prompt 3/4). A stored
 *   attempt can therefore be re-scored reproducibly.
 * - `netprep-standard@1` is the default when a profile predates Prompt 8 and
 *   carries no `marking.strategy` field, so every stored profile row and every
 *   historical result stays valid.
 *
 * This module stays pure: no database, React or network code.
 */

import {
  compare,
  frac,
  fromRational,
  mul,
  sub,
  ZERO,
  type Fraction,
} from './fractions'
import type {
  CandidateResponse,
  ExamProfile,
  ExamQuestion,
  QuestionOutcome,
  QuestionScore,
  ResponseType,
  ScoringStrategyRef,
  ScoringStrategyStamp,
} from './types'

export class ScoringStrategyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ScoringStrategyError'
  }
}

/** The evaluation surface every registered strategy must provide. */
export interface ScoringStrategy {
  /** Stable identifier, e.g. `netprep-standard`. */
  readonly id: string
  /** Immutable behaviour version of this id. */
  readonly version: number
  /** Human-readable name for results and audit records. */
  readonly name: string
  /** Question formats this strategy can evaluate. */
  readonly responseTypes: readonly ResponseType[]
  /** Whether the strategy can award partial marks (none today). */
  readonly partialMarking: boolean
  /** Evaluate one question against one candidate response (null = none). */
  evaluateQuestion(
    profile: ExamProfile,
    question: ExamQuestion,
    response: CandidateResponse | null,
  ): QuestionScore
  /** Penalty magnitude (a positive fraction) for one incorrect question. */
  penaltyForIncorrect(profile: ExamProfile, question: ExamQuestion): Fraction
}

// ---------------------------------------------------------------------------
// Shared per-question helpers (used by the standard strategy)
// ---------------------------------------------------------------------------

export function parseNumeric(
  value: number | string | null | undefined,
): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return Number.isFinite(value) ? value : null
}

export function isAnswered(
  question: ExamQuestion,
  response: CandidateResponse | null,
): boolean {
  if (!response) return false
  if (question.responseType === 'single') {
    return (
      typeof response.selectedOptionId === 'string' &&
      response.selectedOptionId.trim() !== ''
    )
  }
  if (question.responseType === 'multiple') {
    return (
      Array.isArray(response.selectedOptionIds) &&
      response.selectedOptionIds.some(
        (optionId) => typeof optionId === 'string' && optionId.trim() !== '',
      )
    )
  }
  return parseNumeric(response.numericValue) !== null
}

export function normalizeOptionIds(ids: string[] | null | undefined): string[] {
  if (!ids) return []
  return Array.from(
    new Set(
      ids
        .filter((id): id is string => typeof id === 'string')
        .map((id) => id.trim())
        .filter((id) => id !== ''),
    ),
  ).sort()
}

export function sameOptionSet(
  selected: string[] | null | undefined,
  correct: string[] | null | undefined,
): boolean {
  const left = normalizeOptionIds(selected)
  const right = normalizeOptionIds(correct)
  if (left.length === 0 || left.length !== right.length) return false
  return left.every((id, index) => id === right[index])
}

function clampPrecision(precision: number): number {
  return Math.max(0, Math.min(6, Math.trunc(precision)))
}

function roundToPrecision(value: number, precision: number): number {
  const places = clampPrecision(precision)
  const factor = 10 ** places
  const sign = Math.sign(value)
  const rounded = Math.round(Math.abs(value) * factor + Number.EPSILON) / factor
  return sign === 0 ? 0 : sign * rounded
}

function numericToleranceMode(
  profile: ExamProfile,
  question: ExamQuestion,
): 'absolute' | 'relative' | 'none' {
  return (
    question.numericAnswer?.toleranceMode ??
    profile.marking.numeric.toleranceMode
  )
}

function numericPrecision(
  profile: ExamProfile,
  question: ExamQuestion,
): number {
  return clampPrecision(
    question.numericAnswer?.precision ?? profile.marking.numeric.precision,
  )
}

function numericTolerance(
  profile: ExamProfile,
  question: ExamQuestion,
): number {
  const value =
    question.numericAnswer?.tolerance ?? profile.marking.numeric.defaultTolerance
  return Math.max(0, value)
}

/** Effective precision shown in result reviews (exported for the CBT layer). */
export function numericAnswerPrecision(
  profile: ExamProfile,
  question: ExamQuestion,
): number {
  return numericPrecision(profile, question)
}

function numericAnswerMatches(
  profile: ExamProfile,
  question: ExamQuestion,
  candidateValue: number,
): boolean {
  if (!question.numericAnswer) return false

  const precision = numericPrecision(profile, question)
  const candidate = roundToPrecision(candidateValue, precision)
  const epsilon = 10 ** -(precision + 6)

  // Explicit accepted interval (Prompt 8): inclusive at both ends and
  // authoritative when present — value/tolerance are ignored.
  const range = question.numericAnswer.range
  if (range) {
    const lower = roundToPrecision(range.min, precision)
    const upper = roundToPrecision(range.max, precision)
    return candidate >= lower - epsilon && candidate <= upper + epsilon
  }

  const expected = roundToPrecision(question.numericAnswer.value, precision)
  const difference = Math.abs(candidate - expected)
  if (difference <= epsilon) return true

  const tolerance = numericTolerance(profile, question)
  if (tolerance <= 0) return false

  const mode = numericToleranceMode(profile, question)
  if (mode === 'none') return false
  if (mode === 'absolute') return difference <= tolerance + epsilon

  // Relative tolerance. If the key is zero, relative error is undefined, so
  // fall back to an absolute comparison against the configured tolerance.
  if (Math.abs(expected) <= epsilon) return difference <= tolerance + epsilon
  return difference / Math.abs(expected) <= tolerance + epsilon
}

function buildQuestionScore(
  question: ExamQuestion,
  outcome: QuestionOutcome,
  awardedExact: Fraction,
  penaltyExact: Fraction,
  answered: boolean,
  response: CandidateResponse | null,
): QuestionScore {
  const netExact = sub(awardedExact, penaltyExact)
  return {
    questionId: question.id,
    sectionId: question.sectionId,
    responseType: question.responseType,
    marksAvailable: question.marks,
    marksAwarded: toNumberSafe(awardedExact),
    penalty: toNumberSafe(penaltyExact),
    netMarks: toNumberSafe(netExact),
    marksAwardedExact: { numerator: awardedExact.n, denominator: awardedExact.d },
    penaltyExact: { numerator: penaltyExact.n, denominator: penaltyExact.d },
    netMarksExact: { numerator: netExact.n, denominator: netExact.d },
    outcome,
    answered,
    markedForReview: response?.markedForReview === true,
    timeSpentSec:
      typeof response?.timeSpentSec === 'number' && response.timeSpentSec > 0
        ? response.timeSpentSec
        : 0,
  }
}

function toNumberSafe(value: Fraction): number {
  return value.n / value.d
}

// ---------------------------------------------------------------------------
// netprep-standard v1
// ---------------------------------------------------------------------------

/**
 * The standard evaluation program, shared by every shipped profile:
 *
 * - MCQ (`single`): exactly one correct choice; the profile's negative-marking
 *   fraction (as a fraction of the question's own marks) applies to wrong
 *   answers — UGC NET's scheme is +2/0/0 because its profile configures the
 *   penalty fraction as `none`; GATE's 1/3 rule yields −1/3 and −2/3 exactly.
 * - MSQ (`multiple`): exact-match comparison against the correct option set;
 *   no partial marking; incorrect attempts are never penalised.
 * - NAT (`numeric`): value comparison at the configured precision with
 *   absolute/relative tolerance or an explicit accepted range; never
 *   penalised.
 * - Dropped questions: marks per the profile's dropped-question policy.
 */
export const NETPREP_STANDARD_V1: ScoringStrategy = {
  id: 'netprep-standard',
  version: 1,
  name: 'CS Prep standard marking (MCQ/MSQ/NAT)',
  responseTypes: ['single', 'multiple', 'numeric'],
  partialMarking: false,

  penaltyForIncorrect(profile: ExamProfile, question: ExamQuestion): Fraction {
    if (question.responseType !== 'single') return ZERO
    const rule = profile.marking.incorrect.single
    if (rule.mode === 'none') return ZERO

    const penalty = mul(frac(question.marks), fromRational(rule.fraction))
    const maximum = frac(question.marks)
    return compare(penalty, maximum) > 0 ? maximum : penalty
  },

  evaluateQuestion(
    profile: ExamProfile,
    question: ExamQuestion,
    response: CandidateResponse | null = null,
  ): QuestionScore {
    const answered = isAnswered(question, response)
    const marks = frac(question.marks)

    if (question.status === 'dropped') {
      const policy = profile.marking.droppedQuestion
      const award =
        policy === 'award-all' || (policy === 'award-attempted' && answered)
      return buildQuestionScore(
        question,
        award ? 'dropped-bonus' : 'dropped',
        award ? marks : ZERO,
        ZERO,
        answered,
        response,
      )
    }

    if (!answered) {
      return buildQuestionScore(question, 'unanswered', ZERO, ZERO, false, response)
    }

    if (question.responseType === 'single') {
      const selected = response?.selectedOptionId?.trim() ?? ''
      const correct = question.correctOptionId?.trim() ?? ''
      if (correct !== '' && selected === correct) {
        return buildQuestionScore(question, 'correct', marks, ZERO, true, response)
      }
      return buildQuestionScore(
        question,
        'incorrect',
        ZERO,
        NETPREP_STANDARD_V1.penaltyForIncorrect(profile, question),
        true,
        response,
      )
    }

    if (question.responseType === 'multiple') {
      // GATE MSQ: no partial marking. Only the exact correct combination earns
      // marks, and an incorrect combination is never penalised.
      if (sameOptionSet(response?.selectedOptionIds, question.correctOptionIds)) {
        return buildQuestionScore(question, 'correct', marks, ZERO, true, response)
      }
      return buildQuestionScore(question, 'incorrect', ZERO, ZERO, true, response)
    }

    const candidateValue = parseNumeric(response?.numericValue)
    if (
      candidateValue !== null &&
      numericAnswerMatches(profile, question, candidateValue)
    ) {
      return buildQuestionScore(question, 'correct', marks, ZERO, true, response)
    }
    // NAT: no negative marking.
    return buildQuestionScore(question, 'incorrect', ZERO, ZERO, true, response)
  },
}

/** Strategy applied when a profile predates `marking.strategy` (Prompt 8). */
export const DEFAULT_SCORING_STRATEGY_REF: ScoringStrategyRef = {
  id: NETPREP_STANDARD_V1.id,
  version: NETPREP_STANDARD_V1.version,
}

const REGISTRY: ReadonlyMap<string, ScoringStrategy> = new Map([
  [`${NETPREP_STANDARD_V1.id}@${NETPREP_STANDARD_V1.version}`, NETPREP_STANDARD_V1],
])

/** All registered strategies, ordered by id then version (for diagnostics). */
export function listScoringStrategies(): ScoringStrategy[] {
  return [...REGISTRY.values()].sort(
    (left, right) =>
      left.id.localeCompare(right.id) || left.version - right.version,
  )
}

export function findScoringStrategy(
  ref: ScoringStrategyRef,
): ScoringStrategy | null {
  const id = typeof ref?.id === 'string' ? ref.id : ''
  const version = typeof ref?.version === 'number' ? ref.version : Number.NaN
  return REGISTRY.get(`${id}@${version}`) ?? null
}

/**
 * Resolve the strategy a profile's marking scheme selects. Profiles without a
 * `strategy` field (stored before Prompt 8) resolve to `netprep-standard@1`,
 * which is exactly the behaviour those profiles were configured and verified
 * with — no stored result can silently change meaning.
 */
export function resolveScoringStrategy(
  marking: ExamProfile['marking'],
): ScoringStrategy {
  const ref = marking?.strategy ?? DEFAULT_SCORING_STRATEGY_REF
  const strategy = findScoringStrategy(ref)
  if (!strategy) {
    throw new ScoringStrategyError(
      `Unknown scoring strategy "${ref.id}@${ref.version}"`,
    )
  }
  return strategy
}

export function stampFor(strategy: ScoringStrategy): ScoringStrategyStamp {
  return { id: strategy.id, version: strategy.version, name: strategy.name }
}

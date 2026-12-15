/**
 * Advanced per-attempt result analysis (Prompt 16).
 *
 * The pure functions roll the stored result snapshot (frozen at submit) into
 * topic / unit / difficulty / section analytics, time allocation and a
 * strength-weakness classification. The server assembly enforces the same
 * release gate as the result endpoint and builds the self-comparison from
 * the candidate's OWN earlier released attempts — never from other
 * candidates. No percentile, AIR or official cut-off is estimated anywhere
 * in this module; the UI carries an explicit privacy note.
 */

import { db } from '@/lib/db'
import {
  CbtAttemptError,
  getAttemptResult,
  listActiveAttempts,
} from './attempt'
import { historyEntryForRow, releaseStates } from './dashboard'
import { recordExamAudit } from './audit'
import type { CbtIdentity } from './candidate'
import type {
  CbtHistoryEntry,
  CbtResult,
  CbtResultAnalytics,
  CbtResultComparisonPoint,
  CbtResultDifficultyRollup,
  CbtResultSectionAttempt,
  CbtResultTimeAllocation,
  CbtResultTopicRollup,
  CbtResultUnitRollup,
} from './types'
import type { ExamAttempt } from '@prisma/client'

type ExamAttemptRow = ExamAttempt

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function pct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0
  return round((numerator / denominator) * 100)
}

const PRIVACY_NOTE =
  'All comparisons are against your own previous attempts only. NETPrep does not estimate percentiles, All-India ranks or official cut-offs.'

// ---------------------------------------------------------------------------
// Pure rollups over the stored review rows
// ---------------------------------------------------------------------------

function classify(accuracy: number, questions: number): CbtResultTopicRollup['classification'] {
  // A topic needs at least three delivered questions before it can be a
  // declared strength or weakness — two lucky guesses must not become a
  // "strength".
  if (questions < 3) return 'neutral'
  if (accuracy >= 70) return 'strength'
  if (accuracy <= 50) return 'weakness'
  return 'neutral'
}

/** Topic-wise accuracy with the strength/weakness classification. */
export function topicRollups(result: CbtResult): CbtResultTopicRollup[] {
  interface Bucket {
    topicId: string | null
    topicName: string
    questions: number
    correct: number
    partial: number
    incorrect: number
    unanswered: number
    timeSpentSec: number
  }
  const buckets = new Map<string, Bucket>()

  for (const question of result.review) {
    const topicName =
      question.topicName?.trim() ||
      question.unitName?.trim() ||
      question.syllabusUnitName?.trim() ||
      'Unlabelled content'
    const key = topicName.toLowerCase()
    const bucket = buckets.get(key) ?? {
      topicId: question.topicId ?? null,
      topicName,
      questions: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      unanswered: 0,
      timeSpentSec: 0,
    }
    bucket.questions += 1
    bucket.timeSpentSec += question.timeSpentSec
    if (question.outcome === 'correct') bucket.correct += 1
    else if (question.outcome === 'partial') bucket.partial += 1
    else if (question.outcome === 'incorrect') bucket.incorrect += 1
    else bucket.unanswered += 1
    buckets.set(key, bucket)
  }

  return Array.from(buckets.values())
    .map((bucket) => {
      const attempted = bucket.correct + bucket.partial + bucket.incorrect
      // Proficiency: partial credit counts half — a 3/4-MSQ is not a win.
      const accuracy = pct(
        bucket.correct + bucket.partial / 2,
        bucket.questions,
      )
      return {
        topicId: bucket.topicId,
        topicName: bucket.topicName,
        questions: bucket.questions,
        correct: bucket.correct,
        partial: bucket.partial,
        incorrect: bucket.incorrect,
        unanswered: bucket.unanswered,
        accuracy,
        attemptRate: pct(attempted, bucket.questions),
        avgTimeSec: Math.round(bucket.timeSpentSec / bucket.questions),
        classification: classify(accuracy, bucket.questions),
      }
    })
    .sort((left, right) => left.accuracy - right.accuracy)
}

/** Unit-wise accuracy over the official syllabus units in this attempt. */
export function unitRollups(result: CbtResult): CbtResultUnitRollup[] {
  const rows = result.units ?? []
  return rows.map((row) => ({
    unitCode: row.unitCode,
    unitName: row.unitName,
    paper: row.paper ?? null,
    questions: row.questionCount,
    correct: row.correct,
    incorrect: row.incorrect,
    unanswered: row.unanswered,
    accuracy: pct(row.correct, Math.max(1, row.correct + row.incorrect)),
    marksPercent: pct(row.marksAwarded, Math.max(1, row.maxMarks)),
  }))
}

/** Difficulty-wise performance. */
export function difficultyRollups(result: CbtResult): CbtResultDifficultyRollup[] {
  const order = ['easy', 'medium', 'hard']
  interface Bucket {
    questions: number
    answered: number
    correct: number
    partial: number
    incorrect: number
    unanswered: number
    timeSpentSec: number
  }
  const buckets = new Map<string, Bucket>()
  for (const question of result.review) {
    const difficulty = question.difficulty ?? 'unlabelled'
    const bucket = buckets.get(difficulty) ?? {
      questions: 0,
      answered: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      unanswered: 0,
      timeSpentSec: 0,
    }
    bucket.questions += 1
    bucket.timeSpentSec += question.timeSpentSec
    if (question.outcome === 'correct') {
      bucket.correct += 1
      bucket.answered += 1
    } else if (question.outcome === 'partial') {
      bucket.partial += 1
      bucket.answered += 1
    } else if (question.outcome === 'incorrect') {
      bucket.incorrect += 1
      bucket.answered += 1
    } else {
      bucket.unanswered += 1
    }
    buckets.set(difficulty, bucket)
  }

  return order
    .concat(Array.from(buckets.keys()).filter((key) => !order.includes(key)))
    .filter((difficulty) => buckets.has(difficulty))
    .map((difficulty) => {
      const bucket = buckets.get(difficulty) as Bucket
      return {
        difficulty,
        questions: bucket.questions,
        answered: bucket.answered,
        correct: bucket.correct,
        partial: bucket.partial,
        incorrect: bucket.incorrect,
        unanswered: bucket.unanswered,
        attemptRate: pct(bucket.answered, bucket.questions),
        accuracy: pct(bucket.correct + bucket.partial / 2, Math.max(1, bucket.answered)),
        avgTimeSec: Math.round(bucket.timeSpentSec / bucket.questions),
      }
    })
}

/** Section-level attempt-rate vs accuracy analysis. */
export function sectionAttempts(result: CbtResult): CbtResultSectionAttempt[] {
  interface Bucket {
    sectionName: string
    questions: number
    attempted: number
    correct: number
    timeSpentSec: number
  }
  const buckets = new Map<string, Bucket>()
  for (const question of result.review) {
    const bucket = buckets.get(question.sectionId) ?? {
      sectionName: question.sectionName,
      questions: 0,
      attempted: 0,
      correct: 0,
      timeSpentSec: 0,
    }
    bucket.questions += 1
    bucket.timeSpentSec += question.timeSpentSec
    if (question.outcome === 'correct' || question.outcome === 'partial' || question.outcome === 'incorrect') {
      bucket.attempted += 1
    }
    if (question.outcome === 'correct') bucket.correct += 1
    buckets.set(question.sectionId, bucket)
  }
  return Array.from(buckets.entries()).map(([sectionId, bucket]) => ({
    sectionId,
    sectionName: bucket.sectionName,
    questions: bucket.questions,
    attempted: bucket.attempted,
    attemptRate: pct(bucket.attempted, bucket.questions),
    correct: bucket.correct,
    accuracy: pct(bucket.correct, Math.max(1, bucket.attempted)),
    avgTimeSec: Math.round(bucket.timeSpentSec / bucket.questions),
  }))
}

/** Time allocation across the attempt. */
export function timeAllocation(
  result: CbtResult,
): CbtResultTimeAllocation {
  const bySection = new Map<string, { name: string; total: number; count: number }>()
  const byOutcome = new Map<string, { total: number; count: number }>()
  let total = 0
  let slowest = { id: '', time: 0 }

  for (const question of result.review) {
    total += question.timeSpentSec
    if (question.timeSpentSec > slowest.time) {
      slowest = { id: question.id, time: question.timeSpentSec }
    }
    const section = bySection.get(question.sectionId) ?? {
      name: question.sectionName,
      total: 0,
      count: 0,
    }
    section.total += question.timeSpentSec
    section.count += 1
    bySection.set(question.sectionId, section)
    const outcome = byOutcome.get(question.outcome) ?? { total: 0, count: 0 }
    outcome.total += question.timeSpentSec
    outcome.count += 1
    byOutcome.set(question.outcome, outcome)
  }

  const questionCount = result.review.length
  return {
    totalSec: total,
    avgSecPerQuestion: questionCount > 0 ? Math.round(total / questionCount) : 0,
    bySection: Array.from(bySection.values()).map((section) => ({
      sectionName: section.name,
      totalSec: section.total,
      avgSec: Math.round(section.total / Math.max(1, section.count)),
      questions: section.count,
    })),
    byOutcome: Array.from(byOutcome.entries()).map(([outcome, bucket]) => ({
      outcome,
      totalSec: bucket.total,
      avgSec: Math.round(bucket.total / Math.max(1, bucket.count)),
      count: bucket.count,
    })),
    slowestQuestionPctOfTime: total > 0 ? pct(slowest.time, total) : 0,
  }
}

// ---------------------------------------------------------------------------
// Server assembly
// ---------------------------------------------------------------------------

function parseStoredResult(row: ExamAttemptRow): CbtResult | null {
  if (!row.resultJson || row.status !== 'submitted') return null
  try {
    return JSON.parse(row.resultJson) as CbtResult
  } catch {
    return null
  }
}

/**
 * The full analytics bundle for one attempt. Raises the SAME errors as the
 * result endpoint (404 ownership, 409 not submitted, 423 release pending)
 * because it reuses getAttemptResult as its gate.
 */
export async function getResultAnalysis(
  identity: CbtIdentity,
  attemptId: string,
  now: Date = new Date(),
): Promise<CbtResultAnalytics> {
  // Gate: ownership + submission + release policy, identical to the result.
  const result = await getAttemptResult(attemptId, identity.userId, now)

  const topics = topicRollups(result)
  const units = unitRollups(result)
  const difficulties = difficultyRollups(result)
  const sections = sectionAttempts(result)
  const timing = timeAllocation(result)

  const strengths = topics
    .filter((topic) => topic.classification === 'strength')
    .map((topic) => topic.topicName)
  const weaknesses = topics
    .filter((topic) => topic.classification === 'weakness')
    .map((topic) => topic.topicName)
  const classificationNote =
    topics.length === 0
      ? 'No topic labels were delivered with this paper.'
      : strengths.length === 0 && weaknesses.length === 0
        ? 'No clear strengths or weaknesses yet — attempt more questions per topic for a reliable classification.'
        : 'Classification needs at least 3 questions per topic; strengths are ≥70% accuracy, weaknesses ≤50%.'

  // Self-comparison: the candidate's OWN earlier released attempts on the
  // same exam code, then every released attempt for the progress chart.
  // The current row is excluded by id — its own startedAt is trivially before
  // its submittedAt, so a time-only filter would count the attempt itself.
  await listActiveAttempts(identity.userId, now)
  const earlierRows = await db.examAttempt.findMany({
    where: {
      userId: identity.userId,
      profileCode: result.profile.code,
      status: 'submitted',
      startedAt: { lt: new Date(result.submittedAt) },
      id: { not: attemptId },
    },
    orderBy: { startedAt: 'asc' },
    take: 50,
  })
  const earlierGates = await releaseStates(earlierRows, now)
  const previousAttempts: CbtResultComparisonPoint[] = []
  for (const row of earlierRows) {
    const gate = earlierGates.get(row.id) ?? { released: true, message: null }
    const earlierResult = parseStoredResult(row)
    if (!gate.released || !earlierResult) continue
    const percent = round(
      (earlierResult.totals.finalScore / Math.max(1, earlierResult.totals.maxMarks)) * 100,
    )
    const accuracy = earlierResult.totals.answered > 0
      ? round((earlierResult.totals.correct / earlierResult.totals.answered) * 100)
      : null
    const currentPercent = round(
      (result.totals.finalScore / Math.max(1, result.totals.maxMarks)) * 100,
    )
    const currentAccuracy = result.totals.answered > 0
      ? round((result.totals.correct / result.totals.answered) * 100)
      : null
    previousAttempts.push({
      attemptId: row.id,
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : result.submittedAt,
      percent,
      accuracy,
      percentDelta: round(currentPercent - percent),
      accuracyDelta:
        accuracy != null && currentAccuracy != null
          ? round(currentAccuracy - accuracy)
          : null,
    })
  }

  // Historical progress across ALL of the candidate's released attempts.
  const allRows = await db.examAttempt.findMany({
    where: { userId: identity.userId, status: 'submitted' },
    orderBy: { startedAt: 'asc' },
    take: 100,
  })
  const allGates = await releaseStates(allRows, now)
  const progressEntries: CbtHistoryEntry[] = []
  for (const row of allRows) {
    const gate = allGates.get(row.id) ?? { released: true, message: null }
    const rowResult = parseStoredResult(row)
    if (!gate.released || !rowResult) continue
    progressEntries.push(
      historyEntryForRow(row, now, {
        released: gate.released,
        pendingMessage: gate.message,
        result: rowResult,
      }),
    )
  }
  const historicalProgress = progressEntries
    .filter((entry) => entry.percent != null)
    .map((entry) => ({
      attemptId: entry.attemptId,
      examName: entry.examName,
      submittedAt: entry.submittedAt ?? entry.startedAt,
      percent: entry.percent ?? 0,
      accuracy: entry.accuracy ?? 0,
    }))

  const latestPrevious = previousAttempts[previousAttempts.length - 1] ?? null
  const vsPrevious = {
    percentDelta: latestPrevious?.percentDelta ?? null,
    accuracyDelta: latestPrevious?.accuracyDelta ?? null,
    note: latestPrevious
      ? `Compared with your previous attempt of ${result.profile.code}.`
      : `This is your first released attempt of ${result.profile.code}.`,
  }

  return {
    attemptId,
    resultAvailable: true,
    topics,
    units,
    difficulties,
    sections,
    timeAllocation: timing,
    classification: {
      strengths,
      weaknesses,
      note: classificationNote,
    },
    previousAttempts,
    historicalProgress,
    comparison: {
      vsPrevious,
      privacyNote: PRIVACY_NOTE,
    },
  }
}

/**
 * File (or idempotently re-file) a defect report from the review screen.
 * The report is metadata only — the frozen attempt and stored result are
 * never modified. The question must actually be part of the attempt's
 * snapshot, so a report always references a paper the candidate received.
 */
export const DEFECT_CATEGORIES = [
  'wrong_answer',
  'typo',
  'ambiguous',
  'outdated',
  'broken_image',
  'broken_code',
  'other',
] as const

export type DefectCategory = (typeof DEFECT_CATEGORIES)[number]

export async function fileDefectReport(
  identity: CbtIdentity,
  attemptId: string,
  input: { questionId: string; category: string; detail?: string },
  now: Date = new Date(),
): Promise<{ report: { id: string; status: string; category: string } }> {
  const row = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!row || row.userId !== identity.userId) {
    throw new CbtAttemptError(404, 'ATTEMPT_NOT_FOUND', 'That attempt was not found')
  }
  const category = input.category as DefectCategory
  if (!DEFECT_CATEGORIES.includes(category)) {
    throw new CbtAttemptError(400, 'INVALID_CATEGORY', 'Unknown defect category')
  }
  const detail = (input.detail ?? '').trim().slice(0, 2000)

  // The question must be part of THIS attempt's frozen paper.
  let snapshot: { questions?: Array<{ id: string; questionText?: string | null }> } = {}
  try {
    snapshot = JSON.parse(row.paperJson)
  } catch {
    throw new CbtAttemptError(500, 'SNAPSHOT_UNREADABLE', 'The attempt snapshot could not be read')
  }
  const delivered = (snapshot.questions ?? []).find((question) => question.id === input.questionId)
  if (!delivered) {
    throw new CbtAttemptError(
      400,
      'QUESTION_NOT_IN_PAPER',
      'That question was not part of this attempt',
    )
  }

  const report = await db.questionDefectReport.upsert({
    where: {
      userId_questionId_attemptId: {
        userId: identity.userId,
        questionId: input.questionId,
        attemptId,
      },
    },
    update: {
      category,
      detail,
      status: 'open',
      resolvedAt: null,
      resolution: null,
      resolvedBy: null,
      updatedAt: now,
    },
    create: {
      userId: identity.userId,
      questionId: input.questionId,
      attemptId,
      profileCode: row.profileCode,
      category,
      detail,
      questionText: (delivered.questionText ?? '').slice(0, 2000),
      questionCode:
        (
          await db.question.findUnique({
            where: { id: input.questionId },
            select: { questionCode: true },
          })
        )?.questionCode ?? null,
    },
  })

  // Audit trail: the complaint is recorded without mutating the attempt.
  await recordExamAudit({
    actorId: identity.userId,
    actorRole: 'candidate',
    action: 'question.defect_reported',
    entityType: 'Question',
    entityId: input.questionId,
    payload: {
      attemptId,
      category,
      reportId: report.id,
      profileCode: row.profileCode,
    },
  })

  return { report: { id: report.id, status: report.status, category: report.category } }
}

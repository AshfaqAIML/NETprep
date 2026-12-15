/**
 * Candidate examination dashboard and history read model (Prompt 15).
 *
 * A strict, ownership-scoped projection of the candidate's own ExamAttempt
 * rows. Every historical figure is computed from the per-attempt result
 * snapshot persisted at submission time (resultJson over the frozen
 * paperJson) — never from the live question bank — so subsequent bank edits
 * cannot rewrite a candidate's history. Managed attempts additionally pass
 * the Prompt-14 release gate before any score is exposed.
 *
 * Reuses the existing identity system (getCbtIdentity): there is no separate
 * CBT registration, and every query is filtered by the authenticated user
 * id. The response for the demo (unauthenticated) user is scoped to the
 * shared demo account, exactly like attempts themselves.
 */

import { db } from '@/lib/db'
import {
  CbtAttemptError,
  listActiveAttempts,
  type ActiveAttemptSummary,
} from './attempt'
import { getCbtCatalogue } from './catalogue'
import type { CbtIdentity } from './candidate'
import {
  isResultReleased,
  resultPendingMessage,
} from '../exam-builder/release-policy'
import {
  ANALYTICS_WINDOW,
  attemptedExams,
  improvement,
  revisionRecommendations,
  subjectPerformance,
  timeManagement,
  topicPerformance,
  trendPoints,
  type CbtDashboardAttempt,
  typePerformance,
} from './dashboard-analytics'
import type {
  CbtActiveAttempt,
  CbtAttemptedExam,
  CbtCandidateDashboardResponse,
  CbtDashboardExamCard,
  CbtHistoryEntry,
  CbtHistoryStatus,
  CbtManagedExamCard,
  CbtResult,
  CbtSavedRegistration,
} from './types'
import type { ExamAttempt } from '@prisma/client'

/**
 * How many history rows ride on the dashboard payload. Rollups and trends
 * are computed over the wider ROW_SCAN_LIMIT window below, not just this
 * page, so summary numbers stay stable while the visible list stays short.
 */
export const DASHBOARD_HISTORY_LIMIT = 25

/** Maximum attempts scanned per dashboard load (protects pathological users). */
export const ROW_SCAN_LIMIT = 200

/**
 * The dashboard never parses the wide frozen-paper / stored-response columns
 * — history and analytics read the persisted resultJson snapshot (Prompt
 * 15) and summary counters. Prompt 20: both dashboard queries select exactly
 * these columns, so a 200-attempt scan no longer drags ~40 MB of paperJson
 * through Postgres and the JSON parser.
 */
type ExamAttemptRow = Omit<
  ExamAttempt,
  'paperJson' | 'responsesJson' | 'integrityJson' | 'allocationJson' | 'responsesHash' | 'resultFlaggedAt' | 'resultFlagReason'
>

const DASHBOARD_ATTEMPT_SELECT = {
  id: true,
  userId: true,
  profileCode: true,
  profileVersion: true,
  profileName: true,
  profileFamily: true,
  subjectName: true,
  candidateName: true,
  candidateId: true,
  status: true,
  startedAt: true,
  expiresAt: true,
  acknowledgedAt: true,
  submittedAt: true,
  submittedReason: true,
  durationSec: true,
  currentSectionId: true,
  currentQuestionId: true,
  totalQuestions: true,
  answeredCount: true,
  markedCount: true,
  visitedCount: true,
  score: true,
  maxMarks: true,
  correctCount: true,
  incorrectCount: true,
  unansweredCount: true,
  penalty: true,
  examDefinitionId: true,
  resultJson: true,
  accommodationApplied: true,
  lastHeartbeatAt: true,
  lastSavedAt: true,
  createdAt: true,
  updatedAt: true,
} as const

function iso(value: Date): string {
  return value.toISOString()
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function scorePercent(score: number, maxMarks: number): number | null {
  if (maxMarks <= 0) return null
  return round((score / maxMarks) * 100)
}

function accuracyPercent(correct: number, answered: number): number | null {
  if (answered <= 0) return null
  return round((correct / answered) * 100)
}

function questionTypesFromResult(result: CbtResult): string[] {
  const fromRollup = (result.responseTypes ?? []).map((row) => row.responseType)
  if (fromRollup.length > 0) return Array.from(new Set(fromRollup))
  return Array.from(new Set(result.review.map((question) => question.responseType)))
}

function parseStoredResult(row: ExamAttemptRow): CbtResult | null {
  if (!row.resultJson || row.status !== 'submitted') return null
  try {
    return JSON.parse(row.resultJson) as CbtResult
  } catch {
    return null
  }
}

/**
 * Build one history row from a stored attempt. `released` is the release-gate
 * answer for managed attempts (always true for profile attempts);
 * `pendingMessage` carries the withheld-result explanation.
 */
export function historyEntryForRow(
  row: ExamAttemptRow,
  now: Date,
  options: {
    released: boolean
    pendingMessage: string | null
    result: CbtResult | null
  },
): CbtHistoryEntry {
  const status = (row.status === 'in_progress' || row.status === 'submitted'
    ? row.status
    : 'abandoned') as CbtHistoryStatus
  const timeSpentSec =
    row.submittedAt != null
      ? Math.max(
          0,
          Math.round((row.submittedAt.getTime() - row.startedAt.getTime()) / 1000),
        )
      : status === 'in_progress'
        ? Math.max(0, Math.round((now.getTime() - row.startedAt.getTime()) / 1000))
        : null

  // Scores surface only for submitted attempts whose stored result parsed
  // AND whose managed release policy (if any) has fired. maxMarks stays
  // visible on submitted-but-pending rows so the card can say "of N marks".
  const showScores = status === 'submitted' && options.result != null && options.released

  return {
    attemptId: row.id,
    examCode: row.profileCode,
    examName: row.profileName,
    family: row.profileFamily,
    managed: row.examDefinitionId != null,
    examDefinitionId: row.examDefinitionId,
    status,
    startedAt: iso(row.startedAt),
    expiresAt: iso(row.expiresAt),
    submittedAt: row.submittedAt ? iso(row.submittedAt) : null,
    submittedReason: row.submittedReason,
    durationSec: row.durationSec,
    timeSpentSec,
    totalQuestions: row.totalQuestions,
    answered: row.answeredCount,
    marked: row.markedCount,
    visited: row.visitedCount,
    score: showScores ? round(row.score) : null,
    maxMarks: status === 'abandoned' ? null : round(row.maxMarks),
    percent: showScores ? scorePercent(row.score, row.maxMarks) : null,
    correct: showScores ? row.correctCount : null,
    incorrect: showScores ? row.incorrectCount : null,
    penalty: showScores ? round(row.penalty) : null,
    accuracy: showScores ? accuracyPercent(row.correctCount, row.answeredCount) : null,
    questionTypes: showScores && options.result ? questionTypesFromResult(options.result) : [],
    resultAvailable: showScores,
    resultPendingReason:
      status === 'submitted' && !options.released && options.pendingMessage
        ? options.pendingMessage
        : null,
  }
}

/**
 * Release config for every managed attempt referenced by `rows` (one query
 * per distinct exam id), answered per row. Rows without a managed linkage
 * are trivially released; a managed exam row deleted after the fact still
 * releases — the frozen snapshot, not the exam, holds the candidate's paper.
 */
export async function releaseStates(
  rows: ExamAttemptRow[],
  now: Date,
): Promise<Map<string, { released: boolean; message: string | null }>> {
  const examIds = Array.from(
    new Set(
      rows.map((row) => row.examDefinitionId).filter((id): id is string => id != null),
    ),
  )
  const exams = examIds.length
    ? await db.examDefinition.findMany({
        where: { id: { in: examIds } },
        select: {
          id: true,
          title: true,
          resultRelease: true,
          resultReleaseAt: true,
          resultsReleasedAt: true,
        },
      })
    : []
  const byId = new Map(exams.map((exam) => [exam.id, exam]))

  const states = new Map<string, { released: boolean; message: string | null }>()
  for (const row of rows) {
    if (row.examDefinitionId == null) {
      states.set(row.id, { released: true, message: null })
      continue
    }
    const exam = byId.get(row.examDefinitionId)
    if (!exam) {
      states.set(row.id, { released: true, message: null })
      continue
    }
    states.set(row.id, {
      released: isResultReleased(exam, now),
      message: resultPendingMessage(exam, now),
    })
  }
  return states
}

/** Load a user's attempts (newest first) within the scan limit. */
async function loadUserAttempts(userId: string): Promise<ExamAttemptRow[]> {
  return db.examAttempt.findMany({
    where: { userId },
    orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
    take: ROW_SCAN_LIMIT,
    select: DASHBOARD_ATTEMPT_SELECT,
  })
}

/** Count of ALL attempts, even beyond the scan limit. */
async function countUserAttempts(userId: string): Promise<number> {
  return db.examAttempt.count({ where: { userId } })
}

/** Registrations for exams that have not closed yet ("saved" examinations). */
async function savedRegistrations(
  userId: string,
  now: Date,
): Promise<CbtSavedRegistration[]> {
  const rows = await db.examRegistration.findMany({
    where: {
      userId,
      examDefinition: { status: { in: ['published', 'scheduled'] } },
    },
    include: { examDefinition: true },
    orderBy: { registeredAt: 'desc' },
  })
  const saved: CbtSavedRegistration[] = []
  for (const row of rows) {
    const exam = row.examDefinition
    const windowEnd = exam.availabilityEnd
    const registrationEnd = exam.registrationEnd
    const stillRelevant =
      (windowEnd == null || windowEnd.getTime() > now.getTime()) &&
      (registrationEnd == null || registrationEnd.getTime() > now.getTime())
    if (!stillRelevant) continue
    saved.push({
      code: exam.code,
      title: exam.title,
      modeLabel: exam.mode.replace(/_/g, ' '),
      family: exam.family,
      registeredAt: iso(row.registeredAt),
      availabilityStart: exam.availabilityStart ? iso(exam.availabilityStart) : null,
      availabilityEnd: windowEnd ? iso(windowEnd) : null,
      registrationEnd: registrationEnd ? iso(registrationEnd) : null,
      attemptLimit: exam.attemptLimit,
      resultRelease: exam.resultRelease,
    })
  }
  return saved
}

interface PriorStats {
  attempts: number
  bestPercent: number | null
  latestPercent: number | null
  latestSubmittedAt: string | null
}

/** Per-exam prior-attempt stats keyed by exam code (profile or MX- code). */
function priorAttemptsByCode(
  entries: CbtHistoryEntry[],
): Map<string, PriorStats> {
  interface Bucket {
    attempts: number
    percents: number[]
    latestPercent: number | null
    latestSubmittedAt: string | null
  }
  const byCode = new Map<string, Bucket>()
  // entries are newest-first: the first row seen per code is the latest.
  for (const entry of entries) {
    const bucket = byCode.get(entry.examCode) ?? {
      attempts: 0,
      percents: [],
      latestPercent: entry.status === 'submitted' ? entry.percent : null,
      latestSubmittedAt: entry.submittedAt,
    }
    bucket.attempts += 1
    if (entry.percent != null) bucket.percents.push(entry.percent)
    byCode.set(entry.examCode, bucket)
  }
  const out = new Map<string, PriorStats>()
  for (const [code, bucket] of byCode) {
    out.set(code, {
      attempts: bucket.attempts,
      bestPercent: bucket.percents.length > 0 ? Math.max(...bucket.percents) : null,
      latestPercent: bucket.latestPercent,
      latestSubmittedAt: bucket.latestSubmittedAt,
    })
  }
  return out
}

function normalizeActiveAttempt(
  attempt: ActiveAttemptSummary,
): CbtActiveAttempt {
  return {
    id: attempt.id,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    remainingSec: attempt.remainingSec,
    submittedAt: attempt.submittedAt,
    submittedReason: attempt.submittedReason,
    score: attempt.score,
    maxMarks: attempt.maxMarks,
  }
}

/**
 * Open one historical attempt for the dashboard result screen: ownership
 * check, lazy expiry finalization, release gate, then the permitted result
 * details. Reuses the same modules as the live result endpoint so history
 * and the post-exam screen can never disagree.
 */
export async function getHistoryAttempt(
  userId: string,
  attemptId: string,
  now: Date = new Date(),
): Promise<{ entry: CbtHistoryEntry; result: CbtResult | null }> {
  const initial = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!initial || initial.userId !== userId) {
    throw new CbtAttemptError(404, 'ATTEMPT_NOT_FOUND', 'That attempt was not found')
  }
  // Expired live rows finalize lazily on any read path (Prompt 7).
  if (initial.status === 'in_progress') {
    await listActiveAttempts(userId, now)
  }
  const row = (await db.examAttempt.findUnique({ where: { id: attemptId } })) ?? initial
  const gates = await releaseStates([row], now)
  const gate = gates.get(row.id) ?? { released: true, message: null }
  const result = parseStoredResult(row)
  const entry = historyEntryForRow(row, now, {
    released: gate.released,
    pendingMessage: gate.message,
    result,
  })
  return { entry, result: entry.resultAvailable ? result : null }
}

/** Full candidate dashboard payload. */
export async function getCandidateDashboard(
  identity: CbtIdentity,
  now: Date = new Date(),
): Promise<CbtCandidateDashboardResponse> {
  // 1. Lazy-finalize expired in-progress attempts so history and "resume"
  //    reflect the sweeper's decisions.
  const activeMap = await listActiveAttempts(identity.userId, now)

  // 2. Load the user's attempts once and build history entries with the
  //    per-row release gate.
  const [rows, totalAttempts] = await Promise.all([
    loadUserAttempts(identity.userId),
    countUserAttempts(identity.userId),
  ])
  const gates = await releaseStates(rows, now)
  const allEntries: CbtHistoryEntry[] = rows.map((row) => {
    const gate = gates.get(row.id) ?? { released: true, message: null }
    return historyEntryForRow(row, now, {
      released: gate.released,
      pendingMessage: gate.message,
      result: parseStoredResult(row),
    })
  })
  const history = allEntries.slice(0, DASHBOARD_HISTORY_LIMIT)

  // 3. Rollups over everything scanned, not just the visible page.
  const attemptedList: CbtAttemptedExam[] = attemptedExams(allEntries)
  const prior = priorAttemptsByCode(allEntries)

  // 4. Analytics over submitted + released attempts, newest first, capped.
  const analyticsSource: CbtDashboardAttempt[] = []
  for (let index = 0; index < allEntries.length; index += 1) {
    const entry = allEntries[index]
    if (!entry.resultAvailable) continue
    const result = parseStoredResult(rows[index])
    if (!result) continue
    analyticsSource.push({ entry, result })
  }
  const windowed = analyticsSource.slice(0, ANALYTICS_WINDOW)

  const points = trendPoints(windowed)
  const subjects = subjectPerformance(windowed)
  const topics = topicPerformance(windowed)
  const types = typePerformance(windowed)
  const timing = timeManagement(windowed)
  const recommendations = revisionRecommendations(topics)

  // 5. Available / upcoming examination cards with prior-attempt context.
  const catalogue = await getCbtCatalogue(identity, now)
  const managedByCode = new Map<string, CbtManagedExamCard>(
    (catalogue.managedExams ?? []).map((card) => [card.code, card]),
  )
  const available: CbtDashboardExamCard[] = catalogue.entries.map((entry) => ({
    profile: entry.profile,
    availability: entry.availability,
    managed: managedByCode.get(entry.profile.code) ?? null,
    activeAttempt: entry.activeAttempt,
    previousAttempts: prior.get(entry.profile.code)?.attempts ?? 0,
    bestPercent: prior.get(entry.profile.code)?.bestPercent ?? null,
    latestPercent: prior.get(entry.profile.code)?.latestPercent ?? null,
    latestSubmittedAt: prior.get(entry.profile.code)?.latestSubmittedAt ?? null,
  }))
  const upcoming: CbtDashboardExamCard[] = (catalogue.upcoming ?? []).map((entry) => ({
    profile: entry.profile,
    availability: entry.availability,
    managed: managedByCode.get(entry.profile.code) ?? null,
    activeAttempt: null,
    previousAttempts: prior.get(entry.profile.code)?.attempts ?? 0,
    bestPercent: prior.get(entry.profile.code)?.bestPercent ?? null,
    latestPercent: prior.get(entry.profile.code)?.latestPercent ?? null,
    latestSubmittedAt: prior.get(entry.profile.code)?.latestSubmittedAt ?? null,
  }))

  // 6. Resumable sessions ("saved" live examinations). One per exam code —
  //    the same resume pointer the catalogue exposes.
  const entryById = new Map(allEntries.map((entry) => [entry.attemptId, entry]))
  const resumable = Object.values(activeMap)
    .map((attempt) => ({ attempt, entry: entryById.get(attempt.id) }))
    .filter((pair): pair is { attempt: ActiveAttemptSummary; entry: CbtHistoryEntry } =>
      pair.entry != null,
    )
    .map(({ attempt, entry }) => ({
      attemptId: attempt.id,
      examCode: entry.examCode,
      examName: entry.examName,
      family: entry.family,
      startedAt: entry.startedAt,
      expiresAt: entry.expiresAt,
      remainingSec: attempt.remainingSec,
      answered: entry.answered,
      totalQuestions: entry.totalQuestions,
    }))

  // 7. Saved registrations.
  const registered = await savedRegistrations(identity.userId, now)

  // 8. Summary block.
  const submittedEntries = allEntries.filter((entry) => entry.status === 'submitted')
  const inProgressCount = allEntries.filter((entry) => entry.status === 'in_progress').length
  const abandonedCount = totalAttempts - submittedEntries.length - inProgressCount
  const percents = submittedEntries
    .map((entry) => entry.percent)
    .filter((value): value is number => value != null)
  const accuracies = submittedEntries
    .map((entry) => entry.accuracy)
    .filter((value): value is number => value != null)
  const ratioPairs = windowed
    .map((attempt) =>
      attempt.entry.timeSpentSec != null && attempt.entry.durationSec > 0
        ? attempt.entry.timeSpentSec / attempt.entry.durationSec
        : null,
    )
    .filter((value): value is number => value != null)

  return {
    candidate: identity.candidate,
    generatedAt: iso(now),
    summary: {
      totalAttempts: totalAttempts,
      submittedCount: submittedEntries.length,
      inProgressCount,
      abandonedCount: Math.max(0, abandonedCount),
      distinctExams: attemptedList.length,
      resumableCount: resumable.length,
      registeredUpcoming: registered.length,
      averagePercent:
        percents.length > 0
          ? round(percents.reduce((sum, value) => sum + value, 0) / percents.length)
          : null,
      bestPercent: percents.length > 0 ? Math.max(...percents) : null,
      latestPercent:
        submittedEntries.find((entry) => entry.percent != null)?.percent ?? null,
      averageAccuracy:
        accuracies.length > 0
          ? round(accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length)
          : null,
      latestAccuracy:
        submittedEntries.find((entry) => entry.accuracy != null)?.accuracy ?? null,
      totalTimeSpentSec: allEntries.reduce(
        (sum, entry) => sum + (entry.timeSpentSec ?? 0),
        0,
      ),
      averageTimeUsedRatio:
        ratioPairs.length > 0
          ? round(
              ratioPairs.reduce((sum, value) => sum + value, 0) / ratioPairs.length,
              2,
            )
          : null,
    },
    available,
    upcoming,
    resumable,
    registered,
    latestScores: submittedEntries.slice(0, 5),
    attemptedExams: attemptedList,
    history,
    historyTotal: totalAttempts,
    historyTruncated: totalAttempts > history.length,
    trends: { points, improvement: improvement(points) },
    subjects: {
      strongest: subjects.slice(0, 5),
      weakest: subjects
        .slice()
        .reverse()
        .slice(0, 5),
    },
    topics,
    questionTypes: types,
    timeManagement: timing,
    recommendations,
  }
}

/** History-only payload (the history browser can paginate independently). */
export async function getExaminationHistory(
  userId: string,
  now: Date = new Date(),
  limit: number = DASHBOARD_HISTORY_LIMIT,
  offset: number = 0,
): Promise<{
  history: CbtHistoryEntry[]
  total: number
  truncated: boolean
}> {
  await listActiveAttempts(userId, now)
  const [total, rows] = await Promise.all([
    db.examAttempt.count({ where: { userId } }),
    db.examAttempt.findMany({
      where: { userId },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      skip: Math.max(0, offset),
      take: Math.max(1, Math.min(limit, ROW_SCAN_LIMIT)),
      select: DASHBOARD_ATTEMPT_SELECT,
    }),
  ])
  const gates = await releaseStates(rows, now)
  const history = rows.map((row) => {
    const gate = gates.get(row.id) ?? { released: true, message: null }
    return historyEntryForRow(row, now, {
      released: gate.released,
      pendingMessage: gate.message,
      result: parseStoredResult(row),
    })
  })
  return { history, total, truncated: offset + rows.length < total }
}

export { normalizeActiveAttempt }

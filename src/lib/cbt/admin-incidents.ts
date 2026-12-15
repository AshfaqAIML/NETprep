/**
 * CBT examination-incident and result-governance services (Prompt 21).
 *
 * Operational capabilities for the administrative control centre. Three
 * non-negotiable rules run through every function here:
 *
 * 1. Nothing is silent. Every mutation (flag, unflag, recalculate, disable)
 *    writes an examination audit event naming the actor, the action and a
 *    before/after summary.
 * 2. Nothing touches history. Flagging marks a result for review; it never
 *    edits the stored result, the stored responses or the frozen paper. A
 *    recalculation re-scores the SAME frozen snapshot with the SAME stored
 *    (integrity-verified) responses — the only thing that can change is
 *    the score computed from them, and the diff is audited.
 * 3. Authorization is the routes' first gate (cbt.attempts.admin /
 *    cbt.results.recalculate / qbank.lifecycle); this module assumes an
 *    authenticated staff actor was already resolved.
 */

import type { ExamAttempt as ExamAttemptRow, Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import {
  CbtAttemptError,
  buildResult,
  examPaperFromSnapshot,
  parseResponses,
  parseSnapshot,
  resolveAttemptProfile,
} from './attempt'
import { verifyResponsesChain } from './attempt-integrity'
import { scoreExam } from '../exam/scoring'
import { recordExamAudit } from './audit'
import { queueDepth } from './jobs-core'
import { cbtLogger } from './logger'

const log = cbtLogger('cbt.admin')

// ---------------------------------------------------------------------------
// Attempt investigation (read-only)
// ---------------------------------------------------------------------------

export interface AdminAttemptListItem {
  id: string
  userId: string
  candidateName: string
  candidateId: string
  profileCode: string
  profileName: string
  profileFamily: string
  managed: boolean
  status: string
  startedAt: string
  expiresAt: string
  submittedAt: string | null
  submittedReason: string | null
  score: number | null
  maxMarks: number
  answeredCount: number
  totalQuestions: number
  resultFlaggedAt: string | null
  resultFlagReason: string | null
}

export interface AdminAttemptList {
  attempts: AdminAttemptListItem[]
  total: number
  limit: number
  offset: number
}

const ATTEMPT_LIST_LIMIT = 50

export async function listAdminAttempts(
  filters: {
    status?: 'in_progress' | 'submitted' | 'abandoned'
    family?: 'UGC_NET' | 'GATE'
    profileCode?: string
    flagged?: boolean
    search?: string
    limit?: number
    offset?: number
  } = {},
): Promise<AdminAttemptList> {
  const limit = Math.max(1, Math.min(filters.limit ?? 25, ATTEMPT_LIST_LIMIT))
  const offset = Math.max(0, filters.offset ?? 0)

  const where: Prisma.ExamAttemptWhereInput = {}
  if (filters.status) where.status = filters.status
  if (filters.family) where.profileFamily = filters.family
  if (filters.profileCode) where.profileCode = filters.profileCode
  if (filters.flagged) where.resultFlaggedAt = { not: null }
  if (filters.search) {
    where.OR = [
      { candidateName: { contains: filters.search, mode: 'insensitive' } },
      { candidateId: { contains: filters.search, mode: 'insensitive' } },
      { userId: { contains: filters.search } },
      { profileCode: { contains: filters.search, mode: 'insensitive' } },
    ]
  }

  const [total, rows] = await Promise.all([
    db.examAttempt.count({ where }),
    db.examAttempt.findMany({
      where,
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      take: limit,
      skip: offset,
      select: {
        id: true,
        userId: true,
        candidateName: true,
        candidateId: true,
        profileCode: true,
        profileName: true,
        profileFamily: true,
        examDefinitionId: true,
        status: true,
        startedAt: true,
        expiresAt: true,
        submittedAt: true,
        submittedReason: true,
        score: true,
        maxMarks: true,
        answeredCount: true,
        totalQuestions: true,
        resultFlaggedAt: true,
        resultFlagReason: true,
      },
    }),
  ])

  return {
    total,
    limit,
    offset,
    attempts: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      candidateName: row.candidateName,
      candidateId: row.candidateId,
      profileCode: row.profileCode,
      profileName: row.profileName,
      profileFamily: row.profileFamily,
      managed: row.examDefinitionId !== null,
      status: row.status,
      startedAt: row.startedAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
      submittedReason: row.submittedReason,
      score: row.status === 'submitted' ? row.score : null,
      maxMarks: row.maxMarks,
      answeredCount: row.answeredCount,
      totalQuestions: row.totalQuestions,
      resultFlaggedAt: row.resultFlaggedAt ? row.resultFlaggedAt.toISOString() : null,
      resultFlagReason: row.resultFlagReason,
    })),
  }
}

export interface AdminAttemptDetail {
  attempt: AdminAttemptListItem
  integrity: {
    chainVerified: boolean
    legacyRow: boolean
    savedCount: number
    heartbeatGaps: number
  }
  audit: Array<{
    id: string
    action: string
    actorId: string
    actorRole: string
    createdAt: string
    payloadJson: unknown
  }>
  defectReports: Array<{
    id: string
    questionId: string
    category: string
    status: string
    detail: string
    createdAt: string
  }>
}

/** Full incident view for one attempt: integrity, audit trail, complaints. */
export async function getAdminAttemptDetail(attemptId: string): Promise<AdminAttemptDetail> {
  const row = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!row) throw new CbtAttemptError(404, 'ATTEMPT_NOT_FOUND', 'Examination attempt not found')

  const responses = parseResponses(row)
  const chain = verifyResponsesChain({
    attemptId: row.id,
    responses,
    storedHash: row.responsesHash,
    integrityRaw: row.integrityJson,
  })
  const integrityState = JSON.parse(row.integrityJson ?? '{}') as {
    savedCount?: number
    heartbeatGaps?: number
  }

  const [audit, reports] = await Promise.all([
    db.examAuditEvent.findMany({
      where: { entityType: 'ExamAttempt', entityId: row.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    db.questionDefectReport.findMany({
      where: { attemptId: row.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ])

  return {
    attempt: {
      id: row.id,
      userId: row.userId,
      candidateName: row.candidateName,
      candidateId: row.candidateId,
      profileCode: row.profileCode,
      profileName: row.profileName,
      profileFamily: row.profileFamily,
      managed: row.examDefinitionId !== null,
      status: row.status,
      startedAt: row.startedAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
      submittedReason: row.submittedReason,
      score: row.status === 'submitted' ? row.score : null,
      maxMarks: row.maxMarks,
      answeredCount: row.answeredCount,
      totalQuestions: row.totalQuestions,
      resultFlaggedAt: row.resultFlaggedAt ? row.resultFlaggedAt.toISOString() : null,
      resultFlagReason: row.resultFlagReason,
    },
    integrity: {
      chainVerified: chain.ok,
      legacyRow: chain.legacy,
      savedCount: integrityState.savedCount ?? 0,
      heartbeatGaps: integrityState.heartbeatGaps ?? 0,
    },
    audit: audit.map((event) => ({
      id: event.id,
      action: event.action,
      actorId: event.actorId,
      actorRole: event.actorRole,
      createdAt: event.createdAt.toISOString(),
      payloadJson: event.payloadJson,
    })),
    defectReports: reports.map((report) => ({
      id: report.id,
      questionId: report.questionId,
      category: report.category,
      status: report.status,
      detail: report.detail,
      createdAt: report.createdAt.toISOString(),
    })),
  }
}

// ---------------------------------------------------------------------------
// Result flags (review queue)
// ---------------------------------------------------------------------------

export async function flagAttemptResult(
  attemptId: string,
  reason: string,
  actor: { userId: string; role: string },
): Promise<{ flagged: boolean }> {
  const row = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!row) throw new CbtAttemptError(404, 'ATTEMPT_NOT_FOUND', 'Examination attempt not found')
  if (row.status !== 'submitted') {
    throw new CbtAttemptError(
      409,
      'ATTEMPT_NOT_SUBMITTED',
      'Only submitted results can be flagged for review',
    )
  }
  if (row.resultFlaggedAt) return { flagged: false }

  const updated = await db.examAttempt.updateMany({
    where: { id: attemptId, status: 'submitted', resultFlaggedAt: null },
    data: { resultFlaggedAt: new Date(), resultFlagReason: reason.slice(0, 500) },
  })
  if (updated.count === 0) return { flagged: false }

  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'result.flagged',
    entityType: 'ExamAttempt',
    entityId: attemptId,
    payload: {
      reason: reason.slice(0, 500),
      scoreUnchanged: row.score,
      maxMarks: row.maxMarks,
    },
  })
  log.info('result.flagged', { attemptId, actorId: actor.userId })
  return { flagged: true }
}

export async function unflagAttemptResult(
  attemptId: string,
  actor: { userId: string; role: string },
): Promise<{ unflagged: boolean }> {
  const row = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!row) throw new CbtAttemptError(404, 'ATTEMPT_NOT_FOUND', 'Examination attempt not found')
  if (!row.resultFlaggedAt) return { unflagged: false }

  const updated = await db.examAttempt.updateMany({
    where: { id: attemptId, resultFlaggedAt: { not: null } },
    data: { resultFlaggedAt: null, resultFlagReason: null },
  })
  if (updated.count === 0) return { unflagged: false }

  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'result.unflagged',
    entityType: 'ExamAttempt',
    entityId: attemptId,
    payload: { previousReason: row.resultFlagReason },
  })
  return { unflagged: true }
}

/**
 * Flag every submitted attempt that delivered a given (defective) question.
 *
 * The scan is bounded (`limit`, default 200) and searches the frozen paper of
 * already-submitted attempts only. Flagging changes no stored result; it
 * fills the review queue with the affected attempts and writes one audit
 * event per attempt.
 */
export async function flagAttemptsForQuestion(
  questionId: string,
  reason: string,
  actor: { userId: string; role: string },
  options: { limit?: number; now?: Date } = {},
): Promise<{ scanned: number; flagged: number; alreadyFlagged: number }> {
  const now = options.now ?? new Date()
  const limit = Math.max(1, Math.min(options.limit ?? 200, 500))

  const rows = await db.examAttempt.findMany({
    where: {
      status: 'submitted',
      paperJson: { contains: questionId },
      // Skip the wide rows already flagged — the review queue has them.
      resultFlaggedAt: null,
    },
    take: limit,
    select: { id: true, score: true, maxMarks: true },
  })

  let flagged = 0
  for (const row of rows) {
    const updated = await db.examAttempt.updateMany({
      where: { id: row.id, status: 'submitted', resultFlaggedAt: null },
      data: { resultFlaggedAt: now, resultFlagReason: reason.slice(0, 500) },
    })
    if (updated.count === 0) continue
    flagged += 1
    await recordExamAudit({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'result.flagged.bulk-question',
      entityType: 'ExamAttempt',
      entityId: row.id,
      payload: {
        questionId,
        reason: reason.slice(0, 500),
        scoreUnchanged: row.score,
        maxMarks: row.maxMarks,
      },
    })
  }
  log.info('results.bulk-flagged', { questionId, scanned: rows.length, flagged, actorId: actor.userId })
  return { scanned: rows.length, flagged, alreadyFlagged: 0 }
}

// ---------------------------------------------------------------------------
// Authorized, audited result recalculation
// ---------------------------------------------------------------------------

export interface RecalculationOutcome {
  attemptId: string
  recalculated: boolean
  scoreBefore: number
  scoreAfter: number
  changed: boolean
  auditEventId: string | null
}

/**
 * Recompute a submitted attempt's result from its frozen snapshot and the
 * stored, integrity-verified responses.
 *
 * Authorization: `cbt.results.recalculate` (the route). This function is the
 * audited process: it refuses tampered chains, computes the exact same score
 * a live submission would produce, CAS-writes the result, and records a
 * before/after audit event — including when nothing changed, so an operator's
 * decision to verify is itself always on the record.
 */
export async function recalculateAttemptResult(
  attemptId: string,
  actor: { userId: string; role: string },
  now: Date = new Date(),
): Promise<RecalculationOutcome> {
  const row = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!row) throw new CbtAttemptError(404, 'ATTEMPT_NOT_FOUND', 'Examination attempt not found')
  if (row.status !== 'submitted') {
    throw new CbtAttemptError(
      409,
      'ATTEMPT_NOT_SUBMITTED',
      'Only submitted attempts can be recalculated',
    )
  }

  const responses = parseResponses(row)
  const chain = verifyResponsesChain({
    attemptId: row.id,
    responses,
    storedHash: row.responsesHash,
    integrityRaw: row.integrityJson,
  })
  if (!chain.ok && !chain.legacy) {
    await recordExamAudit({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'result.recalculate.refused',
      entityType: 'ExamAttempt',
      entityId: attemptId,
      payload: { reason: 'integrity chain does not verify' },
    })
    throw new CbtAttemptError(
      409,
      'EXAM_INTEGRITY',
      'The stored responses fail the integrity check; recalculation is refused',
    )
  }

  const snapshot = parseSnapshot(row)
  const profile = await resolveAttemptProfile(
    row.profileCode,
    row.profileVersion,
    row.examDefinitionId,
  )
  const score = scoreExam(profile, examPaperFromSnapshot(snapshot), responses, {
    now: row.submittedAt ?? now,
  })
  const result = buildResult(
    row,
    profile,
    snapshot,
    responses,
    score,
    row.submittedAt ?? now,
    (row.submittedReason as 'manual' | 'timer_expired' | null) ?? 'manual',
  )

  const updated = await db.examAttempt.updateMany({
    where: { id: attemptId, status: 'submitted' },
    data: {
      resultJson: JSON.stringify(result),
      score: score.totals.finalScore,
      maxMarks: score.totals.maxMarks,
      correctCount: score.totals.correct,
      incorrectCount: score.totals.incorrect,
      unansweredCount: score.totals.unanswered,
      penalty: score.totals.penalty,
    },
  })
  if (updated.count === 0) {
    throw new CbtAttemptError(503, 'RECALCULATE_CONFLICT', 'The attempt changed during recalculation; retry')
  }

  const changed = Math.abs(score.totals.finalScore - row.score) > 1e-9
  const audit = await db.examAuditEvent.create({
    data: {
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'result.recalculated',
      entityType: 'ExamAttempt',
      entityId: attemptId,
      payloadJson: {
        scoreBefore: row.score,
        scoreAfter: score.totals.finalScore,
        maxMarks: score.totals.maxMarks,
        changed,
        // The stored responses and the frozen paper are untouched — the diff
        // names the only governed quantity.
        storedState: 'unchanged',
      },
    },
  })
  log.info('result.recalculated', {
    attemptId,
    actorId: actor.userId,
    scoreBefore: row.score,
    scoreAfter: score.totals.finalScore,
    changed,
  })

  return {
    attemptId,
    recalculated: true,
    scoreBefore: row.score,
    scoreAfter: score.totals.finalScore,
    changed,
    auditEventId: audit.id,
  }
}

// ---------------------------------------------------------------------------
// Defective question disabling (future tests only)
// ---------------------------------------------------------------------------

export async function disableQuestionForFutureTests(
  questionId: string,
  reason: string,
  actor: { userId: string; role: string },
): Promise<{ disabled: boolean; previouslyDelivered: number }> {
  const question = await db.question.findUnique({ where: { id: questionId } })
  if (!question) {
    throw new CbtAttemptError(404, 'QUESTION_NOT_FOUND', 'Question not found')
  }
  if (question.status !== 'published') {
    // Already out of the allocation pool — idempotent success.
    return { disabled: false, previouslyDelivered: 0 }
  }

  const delivered = await db.examAttempt.count({
    where: { status: 'submitted', paperJson: { contains: questionId } },
  })

  const updated = await db.question.updateMany({
    where: { id: questionId, status: 'published' },
    data: { status: 'archived' },
  })
  if (updated.count === 0) return { disabled: false, previouslyDelivered: delivered }

  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'question.disabled',
    entityType: 'Question',
    entityId: questionId,
    payload: {
      reason: reason.slice(0, 500),
      questionCode: question.questionCode,
      // Frozen papers keep the question for every attempt already delivered.
      historicalAttemptsUntouched: delivered,
    },
  })
  log.info('question.disabled', { questionId, actorId: actor.userId, delivered })

  return { disabled: true, previouslyDelivered: delivered }
}

// ---------------------------------------------------------------------------
// System operations panel
// ---------------------------------------------------------------------------

export interface AdminSystemConfig {
  queue: { queued: number; running: number; dead: number; queuedDue: number }
  environment: {
    nodeEnv: string
    poolCacheTtlMs: number
    sessionConcurrency: number
    heartbeatIntervalMs: number
    autosaveDebounceMs: number
    jobStaleMs: number
    jobMaxAttempts: number
    workerPollMs: number
  }
  recentDeadJobs: Array<{
    id: string
    type: string
    attempts: number
    lastError: string | null
    createdAt: string
  }>
}

/** Read-only system configuration view + queue state for the ops panel. */
export async function getAdminSystemConfig(): Promise<AdminSystemConfig> {
  const queue = await queueDepth()
  const dead = await db.cbtJob.findMany({
    where: { status: 'dead' },
    orderBy: { updatedAt: 'desc' },
    take: 20,
    select: { id: true, type: true, attempts: true, lastError: true, createdAt: true },
  })
  return {
    queue,
    environment: {
      nodeEnv: process.env.NODE_ENV ?? 'development',
      poolCacheTtlMs: Number(process.env.CBT_POOL_CACHE_TTL_MS) || 30_000,
      sessionConcurrency: Number(process.env.CBT_SESSION_CONCURRENCY) || 3,
      heartbeatIntervalMs: Number(process.env.CBT_HEARTBEAT_INTERVAL_MS) || 15_000,
      autosaveDebounceMs: Number(process.env.CBT_AUTOSAVE_DEBOUNCE_MS) || 2000,
      jobStaleMs: Number(process.env.CBT_JOB_STALE_MS) || 5 * 60_000,
      jobMaxAttempts: Number(process.env.CBT_JOB_MAX_ATTEMPTS) || 5,
      workerPollMs: Number(process.env.CBT_WORKER_POLL_MS) || 5000,
    },
    recentDeadJobs: dead.map((job) => ({
      id: job.id,
      type: job.type,
      attempts: job.attempts,
      lastError: job.lastError,
      createdAt: job.createdAt.toISOString(),
    })),
  }
}

export type AdminAttemptRow = ExamAttemptRow

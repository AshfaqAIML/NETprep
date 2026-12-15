/**
 * Retryable job queue — core mechanics (Prompt 20 — background result
 * processing, retryable jobs).
 *
 * This module owns ONLY the queue table protocol so that `attempt.ts` can
 * enqueue a job without importing the handlers (which call back into
 * `attempt.ts`): there is no import cycle, and the mechanics stay
 * unit-testable against the database alone.
 *
 * Protocol (all state transitions are compare-and-set, safe with any number
 * of workers):
 *
 *   queued ──claim──▶ running ──complete──▶ succeeded
 *                        │
 *                        ├─fail(attempts < max)──▶ queued (nextRunAt = now + backoff)
 *                        └─fail(attempts = max)──▶ dead      (needs human eyes)
 *                        └─stale lock observed──▶ queued    (recovery pass)
 *
 * - `claimDueJobs` flips due `queued` rows to `running` in one
 *   UPDATE … WHERE status='queued' AND nextRunAt <= now per job; a worker
 *   that loses the race simply does not see the job.
 * - `attempts` is incremented at claim time, so one run == one attempt.
 * - A crashed worker leaves `running` rows behind; `recoverStaleJobs`
 *   re-queues rows whose lock exceeds CBT_JOB_STALE_MS (default 5 min).
 *   The crashed attempt still counted — backoff therefore slows down for
 *   jobs that keep crashing the worker.
 * - Backoff is exponential: 1s, 5s, 25s, 125s, 625s … capped at 15 min.
 *   It is deterministic in the attempt number so tests (and auditors) can
 *   reproduce the schedule exactly.
 * - Enqueue is idempotent-ish: while an identical (type, payload) job is
 *   already queued or running, a new enqueue is refused and reported as
 *   `alreadyPending`. This keeps a read-path failure storm from enqueuing
 *   thousands of duplicate repairs for the same attempt.
 */

import { db } from '@/lib/db'
import { cbtLogger } from './logger'
import { cbtMetrics } from './metrics'
import { truncForLog } from './logger'

export const CBT_JOB_TYPES = ['result_backfill', 'expiry_sweep'] as const
export type CbtJobType = (typeof CBT_JOB_TYPES)[number]

export type CbtJobStatus = 'queued' | 'running' | 'succeeded' | 'dead'

/** How long a `running` lock may age before recovery re-queues it. */
export const CBT_JOB_STALE_MS = Number(process.env.CBT_JOB_STALE_MS) > 0
  ? Number(process.env.CBT_JOB_STALE_MS)
  : 5 * 60 * 1000

export const CBT_JOB_MAX_ATTEMPTS =
  Number(process.env.CBT_JOB_MAX_ATTEMPTS) > 0
    ? Math.floor(Number(process.env.CBT_JOB_MAX_ATTEMPTS))
    : 5

const log = cbtLogger('cbt.jobs')

/** Deterministic exponential backoff schedule (1s → 15 min cap). */
export function jobBackoffMs(attempt: number): number {
  const raw = 1000 * 5 ** Math.max(0, attempt - 1)
  return Math.min(raw, 15 * 60 * 1000)
}

export interface CbtJobRow {
  id: string
  type: string
  status: CbtJobStatus
  payloadJson: string
  attempts: number
  maxAttempts: number
  nextRunAt: Date
  lastError: string | null
  lockedBy: string | null
  lockedAt: Date | null
}

function isJobType(value: string): value is CbtJobType {
  return (CBT_JOB_TYPES as readonly string[]).includes(value)
}

export interface EnqueueResult {
  /** Job id when enqueued; null when an identical job was already pending. */
  id: string | null
  alreadyPending: boolean
}

/** Queue a job. Duplicate (type + payload) pending work is refused. */
export async function enqueueCbtJob(
  type: CbtJobType,
  payload: Record<string, unknown>,
  options: { maxAttempts?: number; nextRunAt?: Date; now?: Date } = {},
): Promise<EnqueueResult> {
  const now = options.now ?? new Date()
  const payloadJson = JSON.stringify(payload)
  const maxAttempts = Math.max(1, options.maxAttempts ?? CBT_JOB_MAX_ATTEMPTS)

  const pending = await db.cbtJob.findFirst({
    where: {
      type,
      payloadJson,
      status: { in: ['queued', 'running'] },
    },
    select: { id: true },
  })
  if (pending) {
    return { id: null, alreadyPending: true }
  }

  const created = await db.cbtJob.create({
    data: {
      type,
      payloadJson,
      status: 'queued',
      maxAttempts,
      nextRunAt: options.nextRunAt ?? now,
    },
    select: { id: true },
  })
  cbtMetrics().incr(`cbt:jobs:enqueued:${type}`)
  log.info('job.enqueued', { jobId: created.id, type, maxAttempts })
  return { id: created.id, alreadyPending: false }
}

export function enqueueResultBackfill(
  attemptId: string,
): Promise<EnqueueResult> {
  return enqueueCbtJob('result_backfill', { attemptId })
}

/**
 * Atomically flip due `queued` jobs to `running` for one worker. Uses a
 * per-job UPDATE with the claim predicate in the WHERE clause, so two
 * workers racing for the same row cannot both win.
 */
export async function claimDueJobs(
  options: { limit?: number; workerId?: string; now?: Date } = {},
): Promise<CbtJobRow[]> {
  const now = options.now ?? new Date()
  const limit = Math.max(1, Math.min(options.limit ?? 10, 50))
  const workerId = options.workerId ?? 'unknown-worker'

  const due = await db.cbtJob.findMany({
    where: { status: 'queued', nextRunAt: { lte: now } },
    orderBy: [{ nextRunAt: 'asc' }, { id: 'asc' }],
    take: limit,
    select: { id: true },
  })

  const claimed: CbtJobRow[] = []
  for (const { id } of due) {
    const updated = await db.cbtJob.updateMany({
      where: { id, status: 'queued', nextRunAt: { lte: now } },
      data: {
        status: 'running',
        lockedBy: workerId,
        lockedAt: now,
        attempts: { increment: 1 },
      },
    })
    if (updated.count === 0) continue // lost the race — fine
    const row = await db.cbtJob.findUnique({ where: { id } })
    if (row) {
      claimed.push({
        id: row.id,
        type: row.type,
        status: 'running',
        payloadJson: row.payloadJson,
        attempts: row.attempts,
        maxAttempts: row.maxAttempts,
        nextRunAt: row.nextRunAt,
        lastError: row.lastError,
        lockedBy: row.lockedBy,
        lockedAt: row.lockedAt,
      })
    }
  }
  if (claimed.length > 0) cbtMetrics().incr('cbt:jobs:claimed', claimed.length)
  return claimed
}

/** Mark a claimed job done. Only the owning worker may complete it. */
export async function completeCbtJob(
  jobId: string,
  workerId: string,
  now: Date = new Date(),
): Promise<void> {
  await db.cbtJob.updateMany({
    where: { id: jobId, status: 'running', lockedBy: workerId },
    data: { status: 'succeeded', finishedAt: now, lastError: null },
  })
  cbtMetrics().incr('cbt:jobs:succeeded')
}

/**
 * Record a failed run. Retries with backoff until `maxAttempts` is reached,
 * then dead-letters the job (it stays inspectable — never deleted).
 */
export async function failCbtJob(
  job: CbtJobRow,
  error: unknown,
  now: Date = new Date(),
): Promise<{ status: 'queued' | 'dead'; nextRunAt: Date | null }> {
  const message =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  cbtMetrics().incr(`cbt:jobs:failed:${job.type}`)

  if (job.attempts >= job.maxAttempts) {
    await db.cbtJob.updateMany({
      where: { id: job.id, status: 'running', lockedBy: job.lockedBy ?? undefined },
      data: {
        status: 'dead',
        finishedAt: now,
        lastError: truncForLog(message, 1000),
      },
    })
    cbtMetrics().incr('cbt:jobs:dead')
    log.error('job.dead', {
      jobId: job.id,
      type: job.type,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      error: message,
    })
    return { status: 'dead', nextRunAt: null }
  }

  const nextRunAt = new Date(now.getTime() + jobBackoffMs(job.attempts))
  await db.cbtJob.updateMany({
    where: { id: job.id, status: 'running', lockedBy: job.lockedBy ?? undefined },
    data: {
      status: 'queued',
      nextRunAt,
      lockedBy: null,
      lockedAt: null,
      lastError: truncForLog(message, 1000),
    },
  })
  log.warn('job.retried', {
    jobId: job.id,
    type: job.type,
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
    nextRunAt: nextRunAt.toISOString(),
    error: message,
  })
  return { status: 'queued', nextRunAt }
}

/** Re-queue `running` rows whose worker vanished (stale locks). */
export async function recoverStaleJobs(
  now: Date = new Date(),
  staleMs: number = CBT_JOB_STALE_MS,
): Promise<number> {
  const cutoff = new Date(now.getTime() - staleMs)
  const result = await db.cbtJob.updateMany({
    where: { status: 'running', lockedAt: { lt: cutoff } },
    data: {
      status: 'queued',
      nextRunAt: now,
      lockedBy: null,
      lockedAt: null,
    },
  })
  if (result.count > 0) {
    cbtMetrics().incr('cbt:jobs:recovered', result.count)
    log.warn('jobs.recovered', { count: result.count })
  }
  return result.count
}

export interface QueueDepth {
  queued: number
  running: number
  dead: number
  queuedDue: number
}

/** Queue depth snapshot for the ops endpoints and the worker loop. */
export async function queueDepth(now: Date = new Date()): Promise<QueueDepth> {
  const [queued, running, dead, due] = await Promise.all([
    db.cbtJob.count({ where: { status: 'queued' } }),
    db.cbtJob.count({ where: { status: 'running' } }),
    db.cbtJob.count({ where: { status: 'dead' } }),
    db.cbtJob.count({ where: { status: 'queued', nextRunAt: { lte: now } } }),
  ])
  const depth = { queued, running, dead, queuedDue: due }
  cbtMetrics().setGauge('cbt:queue:queued', queued)
  cbtMetrics().setGauge('cbt:queue:running', running)
  cbtMetrics().setGauge('cbt:queue:dead', dead)
  return depth
}

/** Parse a payload, validating the job type registry on the way. */
export function parseCbtJob<T extends Record<string, unknown>>(
  job: Pick<CbtJobRow, 'type' | 'payloadJson'>,
): { type: CbtJobType; payload: T } {
  if (!isJobType(job.type)) {
    throw new Error(`Unknown job type: ${job.type}`)
  }
  let payload: unknown
  try {
    payload = JSON.parse(job.payloadJson)
  } catch {
    throw new Error(`Corrupt payload for ${job.type} job`)
  }
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error(`Payload of ${job.type} job is not an object`)
  }
  return { type: job.type, payload: payload as T }
}

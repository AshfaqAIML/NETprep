/**
 * Retryable background job processing (Prompt 20 — background result
 * processing, retryable jobs).
 *
 * `jobs-core.ts` owns the queue protocol; this module owns the payloads.
 * Two job types exist, both covering work whose failure used to be silent
 * or permanent:
 *
 * - `result_backfill` — a submitted attempt whose stored result is missing
 *   or corrupt is regenerated from the frozen snapshot + verified stored
 *   responses, exactly like a live submission would score it. Enqueued by
 *   the submit/result read paths the moment they observe RESULT_UNAVAILABLE.
 * - `expiry_sweep` — the expired-attempt sweeper (Prompt 7) as a queue
 *   item: the same sweep the cron endpoint runs, but retryable on failure
 *   and shareable between workers.
 *
 * Everything here is process-anywhere safe: any number of `processCbtJobs`
 * callers (the standalone worker, the /api/cbt/jobs/process route, a manual
 * run) can race — claims are compare-and-set, and a crashed worker's stale
 * lock is recovered by the next pass.
 */

import { backfillAttemptResult, sweepExpiredAttempts } from './attempt'
import {
  claimDueJobs,
  completeCbtJob,
  failCbtJob,
  parseCbtJob,
  recoverStaleJobs,
  type CbtJobRow,
} from './jobs-core'
import { cbtLogger } from './logger'
import { truncForLog } from './logger'

const log = cbtLogger('cbt.jobs')

export interface CbtJobRunSummary {
  /** Stale running locks re-queued by this pass. */
  recovered: number
  /** Jobs claimed and executed by this pass. */
  claimed: number
  /** Handlers that completed successfully. */
  succeeded: number
  /** Handlers that failed and were scheduled for retry. */
  retried: number
  /** Handlers whose attempts were exhausted (dead-lettered). */
  dead: number
}

/**
 * Run one processing pass: recover stale locks, claim due jobs, run each
 * handler to completion. `now` is injectable so tests can fast-forward the
 * backoff schedule deterministically.
 */
export async function processCbtJobs(
  options: {
    limit?: number
    workerId?: string
    now?: Date
    recoverStale?: boolean
  } = {},
): Promise<CbtJobRunSummary> {
  const now = options.now ?? new Date()
  const workerId = options.workerId ?? `worker-${process.pid}`
  const summary: CbtJobRunSummary = {
    recovered: 0,
    claimed: 0,
    succeeded: 0,
    retried: 0,
    dead: 0,
  }

  if (options.recoverStale !== false) {
    summary.recovered = await recoverStaleJobs(now)
  }

  const claimed: CbtJobRow[] = await claimDueJobs({
    limit: options.limit,
    workerId,
    now,
  })
  summary.claimed = claimed.length

  for (const job of claimed) {
    const startedAt = Date.now()
    try {
      const { type, payload } = parseCbtJob<Record<string, unknown>>(job)
      if (type === 'result_backfill') {
        const attemptId = typeof payload.attemptId === 'string' ? payload.attemptId : null
        if (!attemptId) throw new Error('result_backfill payload misses attemptId')
        // `false` means the attempt no longer needs a repair (deleted or
        // back to in_progress) — the job is done, not failed.
        await backfillAttemptResult(attemptId, now)
      } else if (type === 'expiry_sweep') {
        const limit = Number(payload.limit)
        await sweepExpiredAttempts({
          limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
        })
      } else {
        // parseCbtJob validated the type; this only guards future edits.
        throw new Error(`No handler registered for job type ${type}`)
      }
      await completeCbtJob(job.id, workerId, now)
      summary.succeeded += 1
      log.info('job.completed', {
        jobId: job.id,
        type: job.type,
        attempt: job.attempts,
        durationMs: Date.now() - startedAt,
      })
    } catch (error) {
      const outcome = await failCbtJob(job, error, now)
      if (outcome.status === 'dead') summary.dead += 1
      else summary.retried += 1
      log.debug('job.handler-failed', {
        jobId: job.id,
        type: job.type,
        error: error instanceof Error ? error.message : truncForLog(String(error)),
      })
    }
  }

  return summary
}

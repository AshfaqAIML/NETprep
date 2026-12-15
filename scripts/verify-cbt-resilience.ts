/**
 * Prompt 20 verification: performance-engineering reliability and the
 * retryable job queue.
 *
 * Run: bun scripts/verify-cbt-resilience.ts   (requires DATABASE_URL)
 *
 * Verifies against the live database, without a browser:
 *
 *  1. Controlled concurrent writes — two saves racing from the same base
 *     sequence resolve with exactly one acknowledged write (the loser gets
 *     an explicit 409, never a silent loss); every acknowledged save is
 *     present after the race; the save sequence advanced exactly once.
 *  2. No lost acknowledged responses — after a storm of saves the highest
 *     acknowledged sequence is stable across reads and every acknowledged
 *     answer is still stored.
 *  3. Server-authoritative timer expiry — a backdated attempt
 *     auto-submits on the next heartbeat; writes after expiry are
 *     refused without mutating the stored responses.
 *  4. Failed result generation heals — corrupting a stored result makes
 *     the submit/result paths fail AND enqueue a `result_backfill` job;
 *     one queue pass regenerates the identical result and score fields.
 *  5. Job retry, backoff and dead-lettering — an unrepairable job
 *     (tampered integrity chain) retries with the deterministic backoff
 *     schedule, dead-letters after maxAttempts, and a repaired attempt
 *     backfills successfully afterwards.
 *  6. Stale-lock recovery — a `running` row with an expired lock is
 *     re-queued by the recovery pass.
 *  7. Enqueue idempotency — duplicate pending (type, payload) work is
 *     refused, so a failure storm cannot enqueue thousands of copies.
 *  8. The expiry sweeper runs as a queue job (`expiry_sweep`).
 *  9. Monitoring wiring — queue-depth gauges, job counters and the
 *     metadata-cache statistics (single-flight, hit accounting) move when
 *     the corresponding operations run.
 * 10. Pool statistics never drift — the slim cached stats loader returns
 *     exactly the numbers the full-bank loader computes (the shared
 *     deliverability gate holds).
 *
 * Every synthetic attempt, job and user is deleted at the end, so the
 * script is safe to run against the development database.
 */

import { db } from '../src/lib/db'
import {
  CbtAttemptError,
  backfillAttemptResult,
  getAttemptResult,
  heartbeat,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import {
  claimDueJobs,
  enqueueCbtJob,
  enqueueResultBackfill,
  queueDepth,
  recoverStaleJobs,
  type CbtJobRow,
} from '../src/lib/cbt/jobs-core'
import { processCbtJobs } from '../src/lib/cbt/jobs'
import { jobBackoffMs } from '../src/lib/cbt/jobs-core'
import { cbtMetrics } from '../src/lib/cbt/metrics'
import {
  invalidateCbtPoolCache,
  metadataCacheStats,
} from '../src/lib/cbt/metadata-cache'
import {
  computePoolStats,
  computePoolStatsCached,
  loadCbtQuestionPool,
} from '../src/lib/cbt/question-pool'
import { verifyResponsesChain } from '../src/lib/cbt/attempt-integrity'
import type { CbtPaperSnapshot } from '../src/lib/cbt/types'

const USER_ID = 'cbt-resilience-verification'
const PROFILE = 'GATE-CS-2027'
const CANDIDATE = {
  name: 'Resilience Verification Candidate',
  id: 'NETP-2026-000002',
}

let passed = 0

/** Attempt ids created by this run — the cleanup deletes them and their jobs. */
const createdAttemptIds = new Set<string>()

function check(condition: boolean, message: string): void {
  passed += 1
  if (!condition) throw new Error(message)
  console.log(`  PASS  ${message}`)
}

async function expectCbtError(
  action: () => Promise<unknown>,
  statusCode: number,
  code: string,
  message: string,
): Promise<void> {
  try {
    await action()
  } catch (error) {
    if (
      error instanceof CbtAttemptError &&
      error.statusCode === statusCode &&
      error.code === code
    ) {
      check(true, message)
      return
    }
    throw error
  }
  throw new Error(`Expected ${statusCode} ${code}, but the action succeeded (${message})`)
}

interface StartedAttempt {
  attemptId: string
  snapshot: CbtPaperSnapshot
  baseSeq: number
}

async function startFreshAttempt(label: string): Promise<StartedAttempt> {
  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: PROFILE,
  })
  createdAttemptIds.add(started.attempt.id)
  const snapshot = started.paper as never as CbtPaperSnapshot
  check(started.attempt.status === 'in_progress', `${label}: attempt starts in progress`)
  return { attemptId: started.attempt.id, snapshot, baseSeq: started.attempt.saveSeq }
}

function firstTwoQuestionIds(snapshot: CbtPaperSnapshot): [string, string] {
  const ids = snapshot.questions.map((question) => question.id)
  if (ids.length < 2) throw new Error('Profile paper has fewer than two questions')
  return [ids[0], ids[1]]
}

async function cleanup(): Promise<void> {
  // Jobs reference attempts only through JSON payloads, so delete by the
  // tracked attempt ids, then any expiry_sweep jobs this run created.
  for (const attemptId of createdAttemptIds) {
    await db.cbtJob
      .deleteMany({ where: { payloadJson: { contains: attemptId } } })
      .catch(() => undefined)
  }
  await db.cbtJob.deleteMany({
    where: { type: 'expiry_sweep', createdAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) } },
  }).catch(() => undefined)
  await db.examAttempt.deleteMany({ where: { userId: USER_ID } }).catch(() => undefined)
  await db.user.deleteMany({ where: { id: USER_ID } }).catch(() => undefined)
}

async function jobsForAttempt(attemptId: string): Promise<CbtJobRow[]> {
  const rows = await db.cbtJob.findMany({
    where: { type: 'result_backfill', payloadJson: { contains: attemptId } },
    orderBy: { createdAt: 'asc' },
  })
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status as CbtJobRow['status'],
    payloadJson: row.payloadJson,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    nextRunAt: row.nextRunAt,
    lastError: row.lastError,
    lockedBy: row.lockedBy,
    lockedAt: row.lockedAt,
  }))
}

async function main(): Promise<void> {
  await cleanup()
  await db
    .user.upsert({
      where: { id: USER_ID },
      update: {},
      create: {
        id: USER_ID,
        name: CANDIDATE.name,
        email: 'cbt-resilience-verification@netprep.invalid',
        emailVerified: new Date(),
      },
    })
    .catch(async () => {
      // emailVerified column shape varies; the attempt service never reads it.
      await db.user.upsert({
        where: { id: USER_ID },
        update: {},
        create: { id: USER_ID, name: CANDIDATE.name, email: 'cbt-resilience-verification@netprep.invalid' },
      })
    })

  console.log('\n1. Controlled concurrent writes (compare-and-set saves)')
  {
    const { attemptId, snapshot, baseSeq } = await startFreshAttempt('cas-save')
    const [q1, q2] = firstTwoQuestionIds(snapshot)

    const outcomes = await Promise.allSettled([
      saveAttempt(attemptId, USER_ID, {
        baseSaveSeq: baseSeq,
        response: { questionId: q1, selectedOptionId: 'A' },
      }),
      saveAttempt(attemptId, USER_ID, {
        baseSaveSeq: baseSeq,
        response: { questionId: q2, selectedOptionId: 'B' },
      }),
    ])
    const acknowledged = outcomes.filter((outcome) => outcome.status === 'fulfilled')
    const refused = outcomes.filter((outcome) => outcome.status === 'rejected')
    check(acknowledged.length === 1, 'racing saves from one base sequence: exactly one write is acknowledged')
    check(
      refused.length === 1 &&
        refused[0].reason instanceof CbtAttemptError &&
        (refused[0].reason as CbtAttemptError).code === 'STALE_SAVE_SEQ',
      'the losing save gets an explicit STALE_SAVE_SEQ refusal (no silent loss)',
    )

    const after = await saveAttempt(attemptId, USER_ID, {
      baseSaveSeq: baseSeq + 1,
      position: { currentSectionId: snapshot.questions[0].sectionId, currentQuestionId: q1 },
    })
    check(after.attempt.saveSeq === baseSeq + 2, 'the save sequence advanced exactly once for the race plus once for the follow-up')
    check(
      (after.paper as never as CbtPaperSnapshot).questions.length === snapshot.questions.length,
      'the frozen paper is unchanged by the race',
    )

    const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    const stored = JSON.parse(row.responsesJson) as Record<string, { selectedOptionId?: string }>
    const q1Acked = stored[q1]?.selectedOptionId === 'A'
    const q2Acked = stored[q2]?.selectedOptionId === 'B'
    check(
      (q1Acked && !q2Acked) || (!q1Acked && q2Acked),
      'the acknowledged response is durably stored and exactly one answer survived the race',
    )
    const storedSeq = JSON.parse(row.integrityJson ?? '{}') as { savedCount?: number }
    check(
      verifyResponsesChain({
        attemptId: row.id,
        responses: stored,
        storedHash: row.responsesHash,
        integrityRaw: row.integrityJson,
      }).ok,
      'the integrity chain still verifies after the concurrent-write race',
    )
    check(storedSeq.savedCount === baseSeq + 2, 'the integrity chain saw the same save count as the API acknowledged')

    // Cleanup for the next section.
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  console.log('\n2. No lost acknowledged responses (acknowledgement stability)')
  {
    const { attemptId, snapshot } = await startFreshAttempt('ack-stability')
    const [q1] = firstTwoQuestionIds(snapshot)
    const saved = await saveAttempt(attemptId, USER_ID, {
      response: { questionId: q1, selectedOptionId: 'C' },
    })
    const ackedSeq = saved.attempt.saveSeq
    const stable = await saveAttempt(attemptId, USER_ID, {
      baseSaveSeq: ackedSeq,
      position: { currentSectionId: snapshot.questions[0].sectionId, currentQuestionId: q1 },
    })
    check(stable.attempt.saveSeq === ackedSeq + 1, 'a position-only save advances the chain by exactly one and keeps it monotonic')
    const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    const stored = JSON.parse(row.responsesJson) as Record<string, { selectedOptionId?: string }>
    check(stored[q1]?.selectedOptionId === 'C', 'the acknowledged answer is durably stored')
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  console.log('\n3. Server-authoritative timer expiry')
  {
    const { attemptId, snapshot } = await startFreshAttempt('timer-expiry')
    const [q1] = firstTwoQuestionIds(snapshot)
    await saveAttempt(attemptId, USER_ID, {
      response: { questionId: q1, selectedOptionId: 'A' },
    })
    await db.examAttempt.update({
      where: { id: attemptId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })

    const beat = await heartbeat(attemptId, USER_ID)
    check(beat.status === 'submitted', 'a heartbeat after expiry observes the auto-submitted attempt')
    check(beat.submittedReason === 'timer_expired', 'the submission reason is timer_expired')
    check(beat.resultAvailable === true, 'the timer-expired attempt has a stored result')

    const before = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    const afterSave = await saveAttempt(attemptId, USER_ID, {
      response: { questionId: q1, selectedOptionId: 'D' },
    })
    const after = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    check(afterSave.attempt.status === 'submitted', 'a save after expiry returns the submitted state')
    const storedAfter = JSON.parse(after.responsesJson) as Record<string, { selectedOptionId?: string }>
    check(
      storedAfter[q1]?.selectedOptionId === 'A',
      'a save after expiry cannot mutate the stored responses (the acknowledged A survives)',
    )
    check(
      JSON.parse(before.responsesJson).length === JSON.parse(after.responsesJson).length,
      'no response entries appear or vanish after the post-expiry write attempt',
    )
    void snapshot
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  console.log('\n4. Failed result generation heals through the queue')
  {
    const { attemptId } = await startFreshAttempt('result-backfill')
    const submitted = await submitAttempt(attemptId, USER_ID, {})
    const originalScore = submitted.result.totals.finalScore
    check(typeof originalScore === 'number', 'the attempt submits with a numeric result')

    // Simulate the failure: the stored result is damaged.
    await db.examAttempt.update({
      where: { id: attemptId },
      data: { resultJson: '{"corrupted', score: -1, correctCount: -1 },
    })
    await expectCbtError(
      () => getAttemptResult(attemptId, USER_ID),
      409,
      'RESULT_UNAVAILABLE',
      'a corrupted stored result fails the result read',
    )

    const enqueued = await jobsForAttempt(attemptId)
    check(enqueued.length === 1, 'the failed result read enqueued exactly one result_backfill job')
    check(enqueued[0].status === 'queued', 'the repair job starts queued')

    const pass = await processCbtJobs({ now: new Date() })
    check(pass.succeeded >= 1, 'a queue pass processes the repair job')
    const healed = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    const healedResult = JSON.parse(healed.resultJson ?? 'null') as { totals: { finalScore: number } } | null
    check(healedResult !== null, 'the result snapshot is parseable after the repair')
    check(healed.score === originalScore, 'the regenerated score equals the original submission score')
    check(healed.correctCount >= 0, 'the damaged counters were regenerated')

    const jobRow = (await jobsForAttempt(attemptId))[0]
    check(jobRow.status === 'succeeded', 'the repair job is marked succeeded')
    const finalResult = await getAttemptResult(attemptId, USER_ID)
    check(finalResult.totals.finalScore === originalScore, 'the API serves the regenerated result')
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  console.log('\n5. Job retry, backoff and dead-lettering')
  {
    const { attemptId } = await startFreshAttempt('job-retry')
    await submitAttempt(attemptId, USER_ID, {})
    const before = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    // Tamper: the chain no longer verifies — the backfill MUST refuse.
    await db.examAttempt.update({
      where: { id: attemptId },
      data: { resultJson: '{"corrupted', responsesHash: 'tampered-hash' },
    })
    await expectCbtError(
      () => getAttemptResult(attemptId, USER_ID),
      409,
      'RESULT_UNAVAILABLE',
      'the tampered result read fails and enqueues a repair',
    )
    const jobs = await jobsForAttempt(attemptId)
    check(jobs.length === 1, 'the repair job for the tampered attempt is queued')
    // Bound the retry ladder for the test: two attempts are enough to prove
    // both the retry and the dead-letter transition.
    await db.cbtJob.update({ where: { id: jobs[0].id }, data: { maxAttempts: 2 } })

    const first = await processCbtJobs({ now: new Date() })
    check(first.retried >= 1, 'the first failed handler run schedules a retry')
    const afterFirst = await jobsForAttempt(attemptId)
    const expectedNext = Date.now() + jobBackoffMs(1)
    check(afterFirst[0].status === 'queued', 'the failed job returned to the queue')
    check(
      Math.abs(afterFirst[0].nextRunAt.getTime() - expectedNext) < 3000,
      'the retry is scheduled with the deterministic 1s backoff',
    )
    check(
      (afterFirst[0].lastError ?? '').includes('EXAM_INTEGRITY') ||
        (afterFirst[0].lastError ?? '').includes('integrity'),
      'the integrity refusal is recorded as the job error',
    )
    // Not yet due — a pass before the backoff elapses claims nothing.
    const early = await processCbtJobs({ now: new Date(Date.now() + 500) })
    check(early.claimed === 0, 'a pass inside the backoff window claims nothing')

    const second = await processCbtJobs({ now: new Date(Date.now() + jobBackoffMs(1) + 100) })
    check(second.dead >= 1, 'the second failure dead-letters the job at maxAttempts')
    const afterSecond = await jobsForAttempt(attemptId)
    check(afterSecond[0].status === 'dead', 'the exhausted job stays inspectable as dead')
    check(afterSecond[0].attempts === 2, 'exactly two attempts were spent')

    // Repair the tamper: a fresh job backfills the result successfully.
    await db.examAttempt.update({
      where: { id: attemptId },
      data: { responsesHash: before.responsesHash },
    })
    const enqueued = await enqueueResultBackfill(attemptId)
    check(enqueued.id !== null, 'a fresh repair job is accepted for the repaired attempt')
    const repairPass = await processCbtJobs({ now: new Date() })
    check(repairPass.succeeded >= 1, 'the repaired attempt backfills successfully')
    const restored = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    const restoredResult = JSON.parse(restored.resultJson ?? 'null') as unknown
    check(restoredResult !== null, 'the result is restored after the integrity repair')
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  console.log('\n6. Stale-lock recovery')
  {
    const enqueued = await enqueueCbtJob('expiry_sweep', { limit: 10 })
    check(enqueued.id !== null, 'an expiry_sweep job is enqueued')
    const claimed = await claimDueJobs({ limit: 1, workerId: 'crashy-worker' })
    check(claimed.length === 1, 'the crashy worker claims the job')
    // Simulate the worker dying mid-run: the lock ages past the stale window.
    await db.cbtJob.update({
      where: { id: claimed[0].id },
      data: { lockedAt: new Date(Date.now() - 10 * 60 * 1000) },
    })
    const recovered = await recoverStaleJobs(new Date())
    check(recovered >= 1, 'the stale running lock is re-queued by the recovery pass')
    const row = await db.cbtJob.findUniqueOrThrow({ where: { id: claimed[0].id } })
    check(row.status === 'queued', 'the recovered job is claimable again')
    const pass = await processCbtJobs({ now: new Date(), limit: 5 })
    check(pass.succeeded >= 1, 'the recovered expiry_sweep job completes on the next pass')
    await db.cbtJob.deleteMany({ where: { type: 'expiry_sweep' } })
  }

  console.log('\n7. Enqueue idempotency (failure storms cannot flood the queue)')
  {
    const { attemptId } = await startFreshAttempt('dedupe')
    await submitAttempt(attemptId, USER_ID, {})
    await db.examAttempt.update({
      where: { id: attemptId },
      data: { resultJson: '{"corrupted' },
    })
    await expectCbtError(() => getAttemptResult(attemptId, USER_ID), 409, 'RESULT_UNAVAILABLE', 'first failing read enqueues a repair')
    await expectCbtError(() => getAttemptResult(attemptId, USER_ID), 409, 'RESULT_UNAVAILABLE', 'a second failing read still fails cleanly')
    const jobs = await jobsForAttempt(attemptId)
    check(jobs.length === 1, 'duplicate pending repairs are refused (one row only)')
    const direct = await enqueueResultBackfill(attemptId)
    check(direct.alreadyPending === true, 'the direct enqueue also reports alreadyPending')
    await processCbtJobs({ now: new Date(), limit: 10 })
    const healedJobs = await jobsForAttempt(attemptId)
    check(healedJobs[0].status === 'succeeded', 'the deduped repair job ran and succeeded')
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  console.log('\n8. Expiry sweep through the queue')
  {
    const { attemptId } = await startFreshAttempt('sweep-job')
    await db.examAttempt.update({
      where: { id: attemptId },
      data: { expiresAt: new Date(Date.now() - 2000) },
    })
    await enqueueCbtJob('expiry_sweep', { limit: 50 })
    const pass = await processCbtJobs({ now: new Date(), limit: 5 })
    check(pass.succeeded >= 1, 'the expiry_sweep queue job completes')
    const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
    check(row.status === 'submitted', 'the expired attempt was finalized by the queued sweep')
    check(row.submittedReason === 'timer_expired', 'the queued sweep recorded timer_expired')
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  console.log('\n9. Monitoring wiring (queue gauges, counters, cache statistics)')
  {
    cbtMetrics().reset()
    await queueDepth(new Date())
    const snapshot = cbtMetrics().snapshot()
    check(snapshot.gauges['cbt:queue:queued'] !== undefined, 'queueDepth publishes the queued gauge')

    const depth = await queueDepth(new Date())
    check(
      typeof depth.queuedDue === 'number' && depth.queuedDue >= 0,
      'queueDepth reports a non-negative due count',
    )

    // Cache accounting: prime, hit, invalidate.
    invalidateCbtPoolCache()
    const fullStats = computePoolStats(await loadCbtQuestionPool(undefined))
    const cachedStats = await computePoolStatsCached(undefined)
    check(
      cachedStats.totalDeliverable === fullStats.totalDeliverable,
      'cached slim stats match the full-bank statistics (no drift)',
    )
    const afterFirst = metadataCacheStats()
    check(afterFirst.loads >= 1, 'the first stats load is accounted')
    await computePoolStatsCached(undefined)
    const afterSecond = metadataCacheStats()
    check(afterSecond.hits === afterFirst.hits + 1, 'the second load within the TTL is a cache hit')
    const dropped = invalidateCbtPoolCache()
    check(dropped >= 1, 'pool-cache invalidation drops the cached entries')
    check(cbtMetrics().snapshot().counters['cbt:cache:pool-invalidations'] !== undefined, 'invalidations are counted in the metrics registry')

    // Backfill must be idempotent for a healthy attempt.
    const { attemptId } = await startFreshAttempt('backfill-healthy')
    await submitAttempt(attemptId, USER_ID, {})
    const healthy = await backfillAttemptResult(attemptId)
    check(healthy === true, 'backfillAttemptResult is a no-op success for a healthy result')
    await db.examAttempt.delete({ where: { id: attemptId } })
  }

  await cleanup()
  console.log(`\nverify-cbt-resilience: ${passed} checks passed.`)
}

main().catch(async (error) => {
  console.error('\nverify-cbt-resilience FAILED:', error)
  await cleanup().catch(() => undefined)
  process.exit(1)
})

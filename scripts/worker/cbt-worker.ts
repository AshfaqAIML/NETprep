/**
 * Standalone CBT job worker (Prompt 20 — persistent service).
 *
 * Run:  bun scripts/worker/cbt-worker.ts [--once] [--poll-ms 5000]
 *
 * Vercel's serverless functions cannot host in-process loops; this worker
 * is the "persistent service or scheduled worker" the Prompt 20 deployment
 * analysis calls for. It runs the exact same `processCbtJobs` pass the
 * protected /api/cbt/jobs/process route exposes, so the platform can
 * choose per deployment environment:
 *
 *   - serverless / low traffic  → Vercel Cron hitting /api/cbt/jobs/process
 *   - dedicated host / exams    → this worker next to the app (or several,
 *                                  the queue claims are race-safe)
 *
 * Behavioural contract:
 * - one pass = recover stale locks, claim due jobs (bounded), run handlers,
 *   re-queue failures with backoff;
 * - poll interval is configurable so a burst of `due` jobs is not stuck
 *   behind a long sleep (default 5 s);
 * - SIGTERM/SIGINT finish the current pass then exit 0 (container-friendly
 *   graceful shutdown);
 * - any pass-level error is logged as a structured line and the loop
 *   continues — the queue itself is durable state, so a crashed pass loses
 *   nothing (stale-lock recovery re-claims the interrupted job).
 */

const args = process.argv.slice(2)
const ONCE = args.includes('--once')
const POLL_MS_INDEX = args.indexOf('--poll-ms')
const POLL_MS =
  POLL_MS_INDEX >= 0 && Number.isFinite(Number(args[POLL_MS_INDEX + 1]))
    ? Number(args[POLL_MS_INDEX + 1])
    : Number(process.env.CBT_WORKER_POLL_MS) > 0
      ? Number(process.env.CBT_WORKER_POLL_MS)
      : 5000

const WORKER_ID = process.env.CBT_WORKER_ID ?? `cbt-worker-${process.pid}`

async function main() {
  // Imports are inside main() so the Prisma client is constructed AFTER any
  // env tuning the launch environment performs (single process, one pool).
  const { processCbtJobs } = await import('../../src/lib/cbt/jobs')
  const { queueDepth } = await import('../../src/lib/cbt/jobs-core')
  const { cbtLogger } = await import('../../src/lib/cbt/logger')

  const log = cbtLogger('cbt.worker')
  log.info('worker.started', { workerId: WORKER_ID, pollMs: POLL_MS, once: ONCE })

  let running = true
  const shutdown = (signal: string) => {
    if (!running) return
    running = false
    log.info('worker.shutdown', { workerId: WORKER_ID, signal })
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))

  while (running) {
    const passStartedAt = Date.now()
    try {
      const summary = await processCbtJobs({
        limit: 25,
        workerId: WORKER_ID,
      })
      const queue = await queueDepth()
      if (
        summary.claimed > 0 ||
        summary.recovered > 0 ||
        queue.queuedDue > 0
      ) {
        log.info('worker.pass', {
          workerId: WORKER_ID,
          ...summary,
          due: queue.queuedDue,
          durationMs: Date.now() - passStartedAt,
        })
      } else {
        log.debug('worker.idle', { workerId: WORKER_ID, durationMs: Date.now() - passStartedAt })
      }

      if (ONCE) break
      // Back off early when nothing is due; snap back instantly when the
      // queue still has work (bounded retries keep this loop tight).
      await new Promise((resolve) => setTimeout(resolve, queue.queuedDue > 0 ? 250 : POLL_MS))
    } catch (error) {
      if (!running) break
      log.error('worker.pass-failed', {
        workerId: WORKER_ID,
        error: error instanceof Error ? error.message : String(error),
      })
      if (ONCE) throw error
      await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    }
  }

  log.info('worker.stopped', { workerId: WORKER_ID })
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: 'error',
      module: 'cbt.worker',
      event: 'worker.fatal',
      error: error instanceof Error ? error.message : String(error),
    }),
  )
  process.exit(1)
})

/**
 * CBT load-test scenario runner (Prompt 20).
 *
 * Run (one scenario per invocation — see scripts in the worklog):
 *
 *   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/netprep_test \
 *   bun scripts/loadtest/run-loadtest.ts --candidates 100 --steady-sec 90
 *
 * Candidate behaviour model (documented in the performance report):
 *   - every candidate logs in through the real NextAuth credentials flow;
 *   - one attempt is started per candidate (paper allocation phase);
 *   - steady state: a heartbeat every 15 s (the real runner's cadence), an
 *     answer save every `--save-sec` (default 15), a navigation re-read of
 *     the frozen paper every `--nav-sec` (default 4 × save-sec) — the real
 *     interface navigates client-side, so the re-read models reconnections
 *     and refreshes, not per-question navigation;
 *   - all attempts submit at the end in paced waves.
 *
 * Client-side p50/p95/p99 latency is the honest, end-to-end number used
 * against the Prompt 20 targets; the server's own per-route metrics
 * (/api/cbt/ops/metrics) are captured around the steady phase to attribute
 * where the time goes. PostgreSQL is observed through pg_stat_* snapshots.
 * The harness DB on :5433 is the only database touched.
 */

import { PrismaClient } from '@prisma/client'
import {
  LatencyStats,
  ScenarioRecorder,
  authedRequest,
  candidateEmail,
  dbSnapshot,
  hostFacts,
  loadBase,
  loginCandidate,
  seedCandidates,
  startStandaloneServer,
  writeReport,
  type Candidate,
} from './lib'

const HEARTBEAT_SEC = 15
const PROFILE = 'GATE-CS-2027'
const DEFAULT_PORT = 3100

interface CliOptions {
  candidates: number
  port: number
  steadySec: number
  saveSec: number
  navSec: number
  startConcurrency: number
  submitWave: number
  keepAttempts: boolean
  tag: string
}

function parseArgs(): CliOptions {
  const args = process.argv.slice(2)
  const read = (name: string, fallback: number): number => {
    const index = args.indexOf(`--${name}`)
    if (index < 0) return fallback
    const value = Number(args[index + 1])
    return Number.isFinite(value) && value > 0 ? value : fallback
  }
  const candidates = read('candidates', 100)
  return {
    candidates,
    port: read('port', DEFAULT_PORT),
    steadySec: read('steady-sec', candidates <= 500 ? 90 : 60),
    saveSec: read('save-sec', candidates <= 500 ? 15 : candidates <= 1000 ? 20 : 30),
    navSec: read('nav-sec', candidates <= 500 ? 60 : candidates <= 1000 ? 80 : 120),
    startConcurrency: read('start-concurrency', Math.min(200, candidates)),
    submitWave: read('submit-wave', Math.min(100, candidates)),
    keepAttempts: args.includes('--keep-attempts'),
    tag: args.find((arg) => arg.startsWith('--tag='))?.slice(6) ?? `${candidates}`,
  }
}

async function mapPooled<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let cursor = 0
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor]
      cursor += 1
      await worker(item)
    }
  })
  await Promise.all(runners)
}

function questionPlan(candidates: Candidate[], starts: Map<number, { attemptId: string; questionIds: string[] }>) {
  // per candidate: cycling question ids for the save loop
  return candidates.map((candidate) => {
    const start = starts.get(candidate.index)
    return { candidate, ...start }
  })
}

async function fetchServerMetrics(base: string): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetch(`${base}/api/cbt/ops/metrics`, {
      headers: { authorization: 'Bearer load-test-ops-secret' },
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return null
    return (await response.json()) as Record<string, unknown>
  } catch {
    return null
  }
}

async function main(): Promise<void> {
  const options = parseArgs()
  const databaseUrl =
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test'
  const base = loadBase(options.port)

  const db = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  })

  console.log(`[scenario ${options.tag}] candidates=${options.candidates} steady=${options.steadySec}s save=${options.saveSec}s nav=${options.navSec}s`)
  const server = await startStandaloneServer({ port: options.port, databaseUrl })
  console.log('[scenario] server healthy — seeding and logging in candidates')

  const dbBefore = await dbSnapshot(db)
  const candidates = await seedCandidates(db, options.candidates)

  // --- login (setup cost, recorded separately from the SLO endpoints) ---
  const loginStats = new LatencyStats()
  const loginStarted = Date.now()
  await mapPooled(candidates, 100, async (candidate) => {
    const startedAt = Date.now()
    const { cookie } = await loginCandidate(base, candidate.email, candidate.password)
    candidate.sessionCookie = cookie
    loginStats.record(Date.now() - startedAt)
  })
  const loginWallSec = (Date.now() - loginStarted) / 1000
  const missingSessions = candidates.filter((candidate) => !candidate.sessionCookie).length

  const recorder = new ScenarioRecorder()

  // --- start phase: paper allocation ---
  console.log('[scenario] starting attempts (paper allocation)')
  const starts = new Map<number, { attemptId: string; questionIds: string[] }>()
  const startWallStart = Date.now()
  await mapPooled(candidates, options.startConcurrency, async (candidate) => {
    const result = await authedRequest(base, candidate.sessionCookie!, 'POST', '/api/exams/attempts', {
      body: { profileCode: PROFILE },
      timeoutMs: 30_000,
    })
    recorder.record('phase.start', result)
    if (result.ok && result.body) {
      const body = result.body as {
        attempt?: { id?: string }
        paper?: { questions?: Array<{ id: string; options?: Array<{ id?: string }> }> }
      }
      const attemptId = body.attempt?.id
      const questionIds = (body.paper?.questions ?? []).map((question) => question.id)
      if (attemptId && questionIds.length > 0) {
        starts.set(candidate.index, { attemptId, questionIds })
      }
    }
  })
  const startWallSec = (Date.now() - startWallStart) / 1000
  console.log(`[scenario] ${starts.size}/${options.candidates} attempts started in ${startWallSec.toFixed(1)}s`)
  const dbAfterStart = await dbSnapshot(db)
  const serverMetricsBeforeSteady = await fetchServerMetrics(base)

  // --- steady state ---
  const plans = questionPlan(candidates, starts).filter((plan) => plan.attemptId)
  console.log(`[scenario] steady state: ${plans.length} candidates for ${options.steadySec}s`)
  const steadyDeadline = Date.now() + options.steadySec * 1000

  await Promise.all(
    plans.map(async (plan) => {
      const cookie = plan.candidate.sessionCookie!
      let saveCursor = 0
      let lastAckedSeq: number | null = null

      // Save loop — one answer per save period. The first beat is jittered
      // across the period so 5 000 candidates do not fire in lockstep (a
      // synchronized herd is a synthetic artifact, not candidate behaviour).
      const saveLoop = async () => {
        let first = true
        for (;;) {
          const jitter = first
            ? Math.round(Math.random() * options.saveSec * 1000)
            : 0
          await new Promise((resolve) =>
            setTimeout(resolve, first ? jitter : options.saveSec * 1000),
          )
          first = false
          if (Date.now() >= steadyDeadline) return
          const questionId = plan.questionIds[saveCursor % plan.questionIds.length]
          saveCursor += 1
          const result = await authedRequest(
            base,
            cookie,
            'PATCH',
            `/api/exams/attempts/${plan.attemptId}`,
            {
              body: {
                ...(lastAckedSeq !== null ? { baseSaveSeq: lastAckedSeq } : {}),
                response: { questionId, selectedOptionId: 'A', visited: true },
              },
              timeoutMs: 15_000,
            },
          )
          recorder.record('steady.save', result)
          if (result.ok && result.body) {
            const state = (result.body as { attempt?: { saveSeq?: number } }).attempt
            if (state?.saveSeq !== undefined) lastAckedSeq = state.saveSeq
          } else if (result.status === 409) {
            // resync the save sequence after a conflict, like the real client
            const resync = await authedRequest(base, cookie, 'GET', `/api/exams/attempts/${plan.attemptId}`)
            if (resync.ok && resync.body) {
              const state = (resync.body as { attempt?: { saveSeq?: number } }).attempt
              if (state?.saveSeq !== undefined) lastAckedSeq = state.saveSeq
            }
          }
        }
      }

      // Navigation loop — re-reads of the frozen paper (reconnect/refresh).
      const navLoop = async () => {
        for (;;) {
          await new Promise((resolve) => setTimeout(resolve, Math.round(Math.random() * options.navSec * 1000)))
          for (;;) {
            if (Date.now() >= steadyDeadline) return
            const result = await authedRequest(base, cookie, 'GET', `/api/exams/attempts/${plan.attemptId}`)
            recorder.record('steady.navigate', result)
            await new Promise((resolve) => setTimeout(resolve, options.navSec * 1000))
          }
        }
      }

      // Heartbeat loop — the real runner's 15 s cadence.
      const heartbeatLoop = async () => {
        for (;;) {
          await new Promise((resolve) => setTimeout(resolve, Math.round(Math.random() * HEARTBEAT_SEC * 1000)))
          for (;;) {
            if (Date.now() >= steadyDeadline) return
            const result = await authedRequest(
              base,
              cookie,
              'POST',
              `/api/exams/attempts/${plan.attemptId}/heartbeat`,
            )
            recorder.record('steady.heartbeat', result)
            await new Promise((resolve) => setTimeout(resolve, HEARTBEAT_SEC * 1000))
          }
        }
      }

      await Promise.all([saveLoop(), navLoop(), heartbeatLoop()])
    }),
  )
  const dbAfterSteady = await dbSnapshot(db)
  const serverMetricsAfterSteady = await fetchServerMetrics(base)
  console.log('[scenario] steady state complete — submitting')

  // --- submit phase ---
  const submitWallStart = Date.now()
  await mapPooled(plans, options.submitWave, async (plan) => {
    const result = await authedRequest(
      base,
      plan.candidate.sessionCookie!,
      'POST',
      `/api/exams/attempts/${plan.attemptId}/submit`,
      { body: {}, timeoutMs: 30_000 },
    )
    recorder.record('phase.submit', result)
  })
  const submitWallSec = (Date.now() - submitWallStart) / 1000
  console.log(`[scenario] submitted in ${submitWallSec.toFixed(1)}s`)

  const summary = recorder.summary()
  const countFor = (label: string): number => {
    const entry = summary[label] as { count?: number } | undefined
    return entry?.count ?? 0
  }
  const steadyRequests =
    countFor('steady.save') + countFor('steady.navigate') + countFor('steady.heartbeat')

  const report = {
    scenario: {
      tag: options.tag,
      candidates: options.candidates,
      profile: PROFILE,
      steadySec: options.steadySec,
      saveSec: options.saveSec,
      navSec: options.navSec,
      heartbeatSec: HEARTBEAT_SEC,
      startedAttempts: starts.size,
      missingSessions,
    },
    host: hostFacts(),
    setup: {
      login: loginStats.summary(),
      loginWallSec,
      startWallSec,
      startThroughputPerSec: starts.size / Math.max(0.001, startWallSec),
      submitWallSec,
      steadyRequests,
      steadyRps: Number((steadyRequests / options.steadySec).toFixed(1)),
    },
    endpoints: summary,
    serverMetrics: {
      beforeSteady: serverMetricsBeforeSteady,
      afterSteady: serverMetricsAfterSteady,
    },
    database: {
      before: dbBefore,
      afterStart: dbAfterStart,
      afterSteady: dbAfterSteady,
      xactCommitDelta:
        dbAfterSteady.xactCommit - dbAfterStart.xactCommit,
      sizeAfterSteadyBytes: dbAfterSteady.databaseSizeBytes,
    },
    capturedAt: new Date().toISOString(),
  }

  const reportPath = writeReport(`loadtest-${options.tag}`, report)
  console.log(`[scenario] report written: ${reportPath}`)

  // --- cleanup: attempts out, candidate accounts stay for reuse ---
  const attemptIds = [...starts.values()].map((start) => start.attemptId)
  if (attemptIds.length > 0 && !options.keepAttempts) {
    await db.examAttempt.deleteMany({ where: { id: { in: attemptIds } } })
    console.log(`[scenario] cleaned ${attemptIds.length} load-test attempts`)
  }

  server.stop()
  await db.$disconnect()
  console.log('[scenario] done')
}

main().catch((error) => {
  console.error('[scenario] FAILED:', error)
  process.exit(1)
})

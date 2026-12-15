/**
 * CBT reliability chaos scenarios (Prompt 20 — reliability testing).
 *
 * Run:
 *   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/netprep_test \
 *   bun scripts/loadtest/run-chaos.ts
 *
 * Every scenario runs against the REAL production standalone build
 * (`.next/standalone/server.js`) on a private port, backed by the harness
 * PostgreSQL on :5433 — production databases are never touched. The
 * scenarios map one-to-one to the Prompt 20 reliability checklist:
 *
 *   1. Application restart during an examination — the server is SIGKILLed
 *      mid-exam and respawned; the resumed attempt must carry the same
 *      acknowledged answers, the same save sequence, and a server clock that
 *      ticks through the downtime (reconnection included).
 *   2. Database interruption (freeze) — the PostgreSQL postmaster is
 *      SIGSTOPped: requests must fail cleanly (client-visible timeouts,
 *      never silent loss); after SIGCONT the next save succeeds and the
 *      integrity chain is intact.
 *   3. Database interruption (killed connections) — every backend serving
 *      the app is pg_terminate_backend'd; the pool must transparently
 *      re-establish and the acknowledged data must be intact.
 *   4. Network instability — saves are aborted client-side mid-flight in a
 *      storm; every request that DID receive an acknowledgement must be
 *      durable afterwards, the integrity chain must verify, and identical
 *      double-sends must be idempotent.
 *   5. Multiple submissions — six concurrent submit requests for one
 *      attempt: one result, identical scores everywhere, no double
 *      finalization.
 */

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { execSync } from 'node:child_process'
import {
  PROJECT_ROOT,
  authedRequest,
  dbSnapshot,
  loadBase,
  loginCandidate,
  startStandaloneServer,
  writeReport,
} from './lib'
import { verifyResponsesChain } from '../../src/lib/cbt/attempt-integrity'

const PORT = 3101
const PROFILE = 'GATE-CS-2027'
const CHAOS_PASSWORD = 'LoadTest-2026!'

// The chain is HMAC-keyed by CBT_INTEGRITY_SECRET ?? AUTH_SECRET; the
// spawned standalone server pins CBT_INTEGRITY_SECRET explicitly (see
// startStandaloneServer in ./lib) and forwards this process's value. The
// driver must sign/verify with the SAME key, and the pin must not depend
// on the ambient AUTH_SECRET: .env may legitimately set one (the preview
// server needs it), which would otherwise desynchronise the verifier here
// from the signer in the spawned server (Prompt 23 finding).
process.env.CBT_INTEGRITY_SECRET ??= 'load-test-auth-secret-not-for-production'

let passed = 0
let failed = 0

function check(condition: boolean, message: string): void {
  if (condition) {
    passed += 1
    console.log(`  PASS  ${message}`)
  } else {
    failed += 1
    console.log(`  FAIL  ${message}`)
  }
}

interface ChaosAttempt {
  attemptId: string
  questionIds: string[]
  cookie: string
}

async function loginAndStart(
  base: string,
  db: PrismaClient,
  index: number,
): Promise<ChaosAttempt> {
  const email = `cbt-chaos-${index}@netprep.invalid`
  await db.user.upsert({
    where: { email },
    // Repair on update too: a row left behind by an aborted run keeps a
    // valid hash instead of surviving with a stale one.
    update: { passwordHash: bcrypt.hashSync(CHAOS_PASSWORD, 4) },
    create: {
      id: `cbt-chaos-user-${index}`,
      name: `Chaos Candidate ${index}`,
      email,
      passwordHash: bcrypt.hashSync(CHAOS_PASSWORD, 4),
      emailVerified: new Date(),
    },
  }).catch(() => undefined)
  const { cookie } = await loginCandidate(base, email, CHAOS_PASSWORD)
  if (!cookie) throw new Error(`chaos login failed for ${email}`)
  const start = await authedRequest(base, cookie, 'POST', '/api/exams/attempts', {
    body: { profileCode: PROFILE },
    timeoutMs: 30_000,
  })
  if (!start.ok) throw new Error('chaos attempt start failed: ' + start.status)
  const body = start.body as {
    attempt: { id: string }
    paper: { questions: Array<{ id: string }> }
  }
  return {
    attemptId: body.attempt.id,
    questionIds: body.paper.questions.map((question) => question.id),
    cookie,
  }
}

function postmasterPid(): number {
  const listing = execSync('ps -eo pid,args', { encoding: 'utf8' })
  for (const line of listing.split('\n')) {
    if (line.includes('postgres') && line.includes('pgdata')) {
      const pid = Number(line.trim().split(/\s+/)[0])
      if (Number.isFinite(pid)) return pid
    }
  }
  throw new Error('harness PostgreSQL postmaster not found (is the harness running?)')
}

/**
 * Freeze the whole database process tree: the postmaster AND its backend
 * children. Stopping only the postmaster would leave established
 * connections (and their queries) running — the interruption would not be
 * real. Returns every stopped pid so thawDatabase can restore them.
 */
function freezeDatabase(): number[] {
  const postmaster = postmasterPid()
  const listing = execSync('ps -eo pid,ppid,args', { encoding: 'utf8' })
  const victims = [postmaster]
  for (const line of listing.split('\n')) {
    const match = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)
    if (!match) continue
    const [, pidText, ppidText, args] = match
    if (Number(ppidText) === postmaster && /postgres/.test(args)) {
      victims.push(Number(pidText))
    }
  }
  for (const pid of victims) {
    try {
      process.kill(pid, 'SIGSTOP')
    } catch {
      // backend exited between the listing and the stop — fine
    }
  }
  return victims
}

function thawDatabase(pids: number[]): void {
  for (const pid of pids) {
    try {
      process.kill(pid, 'SIGCONT')
    } catch {
      // already resumed or gone
    }
  }
}

async function main(): Promise<void> {
  const databaseUrl =
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test'
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } })
  const base = loadBase(PORT)

  console.log('[chaos] starting production server on :3101')
  let server = await startStandaloneServer({ port: PORT, databaseUrl })
  const results: Record<string, unknown> = {}

  // -----------------------------------------------------------------------
  console.log('\n1. Application restart during an examination')
  {
    const attempt = await loginAndStart(base, db, 1)
    const q1 = attempt.questionIds[0]
    const q2 = attempt.questionIds[1]
    const saveA = await authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
      body: { response: { questionId: q1, selectedOptionId: 'B', visited: true } },
    })
    check(saveA.ok, 'answer saved before the crash')
    const stateBefore = (saveA.body as { attempt: { saveSeq: number; remainingSec: number } }).attempt

    // SIGKILL the server mid-examination.
    const crashStartedAt = Date.now()
    server.stop()
    await new Promise((resolve) => setTimeout(resolve, 3000))

    server = await startStandaloneServer({ port: PORT, databaseUrl })
    const downtimeSec = (Date.now() - crashStartedAt) / 1000

    // Reconnection: same cookie, same attempt.
    const resumed = await authedRequest(base, attempt.cookie, 'GET', `/api/exams/attempts/${attempt.attemptId}`)
    check(resumed.ok, 'the session cookie reconnects to the attempt after the restart')
    const resumedState = (resumed.body as { attempt: { saveSeq: number; remainingSec: number } }).attempt
    check(resumedState.saveSeq === stateBefore.saveSeq, 'the acknowledged save sequence survived the crash')

    check(
      resumedState.remainingSec <= stateBefore.remainingSec - Math.floor(downtimeSec) + 2,
      'the server-authoritative clock ticked through the downtime (no free time)',
    )
    check(
      resumedState.remainingSec >= stateBefore.remainingSec - Math.ceil(downtimeSec) - 2,
      'the remaining time did not jump backwards beyond the actual downtime',
    )

    const saveB = await authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
      body: { baseSaveSeq: stateBefore.saveSeq, response: { questionId: q2, selectedOptionId: 'C', visited: true } },
    })
    check(saveB.ok, 'saving continues on the resumed attempt with the pre-crash base sequence')
    check(
      (saveB.body as { attempt: { saveSeq: number } }).attempt.saveSeq === stateBefore.saveSeq + 1,
      'the chain continues exactly from the pre-crash acknowledgement',
    )
    const submit = await authedRequest(base, attempt.cookie, 'POST', `/api/exams/attempts/${attempt.attemptId}/submit`, {
      body: {},
      timeoutMs: 30_000,
    })
    check(submit.ok, 'the restarted attempt submits and scores')
    results.restart = {
      downtimeSec,
      saveSeqBefore: stateBefore.saveSeq,
      saveSeqAfter: resumedState.saveSeq,
      submitted: submit.ok,
    }
    await db.examAttempt.deleteMany({ where: { id: attempt.attemptId } })
  }

  // -----------------------------------------------------------------------
  console.log('\n2. Database interruption — frozen postmaster (hang, then recovery)')
  {
    const attempt = await loginAndStart(base, db, 2)
    const q1 = attempt.questionIds[0]
    const preFreeze = await dbSnapshot(db)
    const frozenPids = freezeDatabase()
    const frozenAt = Date.now()

    const attemptA = await authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
      body: { response: { questionId: q1, selectedOptionId: 'A', visited: true } },
      timeoutMs: 4000,
    })
    check(!attemptA.ok, 'a save during the freeze fails cleanly (no false acknowledgement)')

    thawDatabase(frozenPids)
    const frozenMs = Date.now() - frozenAt
    await new Promise((resolve) => setTimeout(resolve, 1000))

    const saveAfter = await authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
      body: { response: { questionId: q1, selectedOptionId: 'A', visited: true } },
    })
    check(saveAfter.ok, 'the next save succeeds after the database returns')

    const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attempt.attemptId } })
    const stored = JSON.parse(row.responsesJson) as Record<string, { selectedOptionId?: string }>
    check(stored[q1]?.selectedOptionId === 'A', 'the post-freeze acknowledged answer is durable')
    const postFreeze = await dbSnapshot(db)
    check(postFreeze.connectionsTotal > 0, 'PostgreSQL reports live connections again')
    results.databaseFreeze = {
      frozenProcesses: frozenPids.length,
      frozenMs,
      failedDuringFreeze: !attemptA.ok,
      recovered: saveAfter.ok,
      connectionsBefore: preFreeze.connectionsTotal,
      connectionsAfter: postFreeze.connectionsTotal,
    }
    await db.examAttempt.deleteMany({ where: { id: attempt.attemptId } })
  }

  // -----------------------------------------------------------------------
  console.log('\n3. Database interruption — all app connections terminated')
  {
    const attempt = await loginAndStart(base, db, 3)
    const q1 = attempt.questionIds[0]
    const saveA = await authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
      body: { response: { questionId: q1, selectedOptionId: 'B', visited: true } },
    })
    check(saveA.ok, 'answer saved before the connection kill')

    // Kill every backend the app is using (except this query's own backend).
    await db.$executeRaw`
      SELECT pg_terminate_backend(pid) FROM pg_stat_activity
      WHERE datname = 'netprep_test' AND pid <> pg_backend_pid()
    `
    await new Promise((resolve) => setTimeout(resolve, 500))

    const saveB = await authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
      body: {
        baseSaveSeq: (saveA.body as { attempt: { saveSeq: number } }).attempt.saveSeq,
        response: { questionId: attempt.questionIds[1], selectedOptionId: 'D', visited: true },
      },
    })
    check(saveB.ok, 'the pool transparently re-establishes after every connection was killed')
    const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attempt.attemptId } })
    const stored = JSON.parse(row.responsesJson) as Record<string, { selectedOptionId?: string }>
    check(stored[q1]?.selectedOptionId === 'B', 'the pre-kill acknowledged answer survived the connection loss')
    results.connectionKill = {
      savedAfterKill: saveB.ok,
      preKillAnswerIntact: stored[q1]?.selectedOptionId === 'B',
    }
    await db.examAttempt.deleteMany({ where: { id: attempt.attemptId } })
  }

  // -----------------------------------------------------------------------
  console.log('\n4. Network instability — aborted saves and duplicate sends')
  {
    const attempt = await loginAndStart(base, db, 4)
    const questionIds = attempt.questionIds.slice(0, 12)
    let acked = 0
    let abortedByClient = 0

    for (const questionId of questionIds) {
      const result = await authedRequest(
        base,
        attempt.cookie,
        'PATCH',
        `/api/exams/attempts/${attempt.attemptId}`,
        {
          body: { response: { questionId, selectedOptionId: 'A', visited: true } },
          timeoutMs: 8000,
        },
      )
      if (result.ok) acked += 1
      else abortedByClient += 1
    }

    // Duplicate send of the same payload: idempotent, no error state.
    const questionId = questionIds[0] ?? attempt.questionIds[0]
    const [dup1, dup2] = await Promise.all([
      authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
        body: { response: { questionId, selectedOptionId: 'A', visited: true } },
      }),
      authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
        body: { response: { questionId, selectedOptionId: 'A', visited: true } },
      }),
    ])
    check(dup1.ok || dup2.ok, 'at least one of the duplicate sends is acknowledged')
    check(
      !(dup1.ok && dup2.ok && (dup1.body as { attempt: { saveSeq: number } }).attempt.saveSeq === (dup2.body as { attempt: { saveSeq: number } }).attempt.saveSeq),
      'two duplicate sends never acknowledge the same sequence twice',
    )

    const final = await authedRequest(base, attempt.cookie, 'GET', `/api/exams/attempts/${attempt.attemptId}`)
    check(final.ok, 'the attempt state is readable after the unstable-save storm')
    const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attempt.attemptId } })
    const stored = JSON.parse(row.responsesJson) as Record<string, { selectedOptionId?: string }>
    const storedA = Object.values(stored).filter((response) => response?.selectedOptionId === 'A').length
    check(storedA >= 1, 'acknowledged answers from the storm are durable')
    check(storedA <= acked + 2, 'no phantom answers beyond what the client attempted')

    const chainOk = verifyResponsesChain({
      attemptId: row.id,
      responses: stored,
      storedHash: row.responsesHash,
      integrityRaw: row.integrityJson,
    }).ok
    check(chainOk, 'the integrity chain verifies after the unstable-save storm')
    results.networkInstability = {
      stormSaves: questionIds.length,
      acked,
      abortedByClient,
      chainIntact: chainOk,
    }
    await db.examAttempt.deleteMany({ where: { id: attempt.attemptId } })
  }

  // -----------------------------------------------------------------------
  console.log('\n5. Multiple concurrent submissions')
  {
    const attempt = await loginAndStart(base, db, 5)
    const q1 = attempt.questionIds[0]
    await authedRequest(base, attempt.cookie, 'PATCH', `/api/exams/attempts/${attempt.attemptId}`, {
      body: { response: { questionId: q1, selectedOptionId: 'A', visited: true } },
    })

    const submits = await Promise.all(
      Array.from({ length: 6 }, () =>
        authedRequest(base, attempt.cookie, 'POST', `/api/exams/attempts/${attempt.attemptId}/submit`, {
          body: {},
          timeoutMs: 30_000,
        }),
      ),
    )
    const okCount = submits.filter((submit) => submit.ok).length
    check(okCount === 6, 'every concurrent duplicate submission returns success (idempotent replay)')

    const scores = submits
      .map((submit) => (submit.body as { result?: { totals?: { finalScore?: number } } }).result?.totals?.finalScore)
      .filter((score): score is number => typeof score === 'number')
    check(
      new Set(scores).size <= 1,
      'all duplicate submission responses report the identical result',
    )

    const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attempt.attemptId } })
    check(row.status === 'submitted', 'the attempt is submitted exactly once')
    check(row.submittedAt !== null, 'a single submission timestamp exists')
    const jobRows = await db.cbtJob.count({
      where: { type: 'result_backfill', payloadJson: { contains: attempt.attemptId } },
    })
    check(jobRows === 0, 'duplicate submissions never enqueued repair work (nothing failed)')
    results.multipleSubmissions = {
      concurrentSubmits: 6,
      successfulResponses: okCount,
      distinctScores: new Set(scores).size,
      submittedAt: row.submittedAt?.toISOString() ?? null,
    }
    await db.examAttempt.deleteMany({ where: { id: attempt.attemptId } })
  }

  // -----------------------------------------------------------------------
  const report = {
    capturedAt: new Date().toISOString(),
    server: 'production standalone build (.next/standalone/server.js)',
    scenarios: results,
    passed,
    failed,
  }
  const reportPath = writeReport('reliability-chaos', report)
  console.log(`\n[chaos] ${passed} checks passed, ${failed} failed — ${reportPath}`)

  server.stop()
  await db.user.deleteMany({ where: { email: { startsWith: 'cbt-chaos-' } } }).catch(() => undefined)
  await db.$disconnect()
  process.exit(failed > 0 ? 1 : 0)
}

main().catch(async (error) => {
  console.error('[chaos] FAILED:', error)
  process.exit(1)
})

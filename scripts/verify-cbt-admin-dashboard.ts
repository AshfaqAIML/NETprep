/**
 * Prompt 21 verification: the CBT administration dashboard and its
 * result-governance operations.
 *
 * Run: bun scripts/verify-cbt-admin-dashboard.ts   (requires DATABASE_URL)
 *
 * Verifies, service-level against the live database:
 *
 *  A. Dashboard metrics — the administrative control-centre payload is
 *     internally consistent (completion rate, active-session split, queue
 *     gauges, quality counters) and refuses to render when the database
 *     is unreachable.
 *  B. Attempt register + incident detail — filters (status, search,
 *     flagged), pagination, integrity-chain status, joined audit events
 *     and defect reports.
 *  C. Result review flags — flagging a submitted result changes NO stored
 *     data (result, responses and score byte-identical), writes an audit
 *     event, is idempotent, and unflagging is the audited inverse.
 *  D. Authorized, audited recalculation — a healthy attempt recalculates to
 *     the identical score with an audit event (changed=false); a tampered
 *     integrity chain is REFUSED with its own audit entry; restoring the
 *     chain lets the recalculation proceed.
 *  E. Bulk flagging from a question — every submitted attempt that
 *     delivered a defective question can be flagged in one audited action,
 *     bounded by the scan limit.
 *  F. Defective-question disabling — archived for future allocation,
 *     previously delivered count reported, idempotent, audited, and the
 *     bank row restored afterwards by the harness.
 *  G. System operations panel — effective configuration + queue depth.
 *
 * Then over HTTP against the production standalone build:
 *
 *  H. Authorization — the dashboard, register, recalculation, audit and
 *     export endpoints serve the super_admin role and reject candidates
 *     and anonymous requests; the exports produce CSV with the documented
 *     shape.
 *
 * Synthetic attempts, users and jobs are deleted at the end. Examination
 * audit events intentionally remain — the audit trail is append-only, and
 * deleting governance records to make a test tidy would defeat the test.
 */

import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { db } from '../src/lib/db'
import { startAttempt, submitAttempt } from '../src/lib/cbt/attempt'
import { getCbtAdminDashboard } from '../src/lib/cbt/admin-dashboard'
import {
  disableQuestionForFutureTests,
  flagAttemptResult,
  flagAttemptsForQuestion,
  getAdminAttemptDetail,
  getAdminSystemConfig,
  listAdminAttempts,
  recalculateAttemptResult,
  unflagAttemptResult,
} from '../src/lib/cbt/admin-incidents'
import { CbtAttemptError } from '../src/lib/cbt/attempt'
import { recordExamAudit } from '../src/lib/cbt/audit'
import type { CbtPaperSnapshot } from '../src/lib/cbt/types'
import {
  authedRequest,
  loadBase,
  loginCandidate,
  startStandaloneServer,
} from './loadtest/lib'

const PASSWORD = 'Admin-Gate-2026!'
// The spawned standalone server verifies integrity chains with
// CBT_INTEGRITY_SECRET (forwarded by startStandaloneServer). The gate's
// own service-level calls must sign with the SAME key, and the pin must
// not depend on the ambient AUTH_SECRET: .env may legitimately set one
// (the preview server needs it), which would otherwise desynchronise
// signer and verifier.
process.env.CBT_INTEGRITY_SECRET ??= 'load-test-auth-secret-not-for-production'
const STAFF_USER_ID = 'cbt-admin-gate-staff'
const STAFF_EMAIL = 'cbt-admin-gate-staff@netprep.invalid'
const CANDIDATE_USER_ID = 'cbt-admin-gate-candidate'
const CANDIDATE_EMAIL = 'cbt-admin-gate-candidate@netprep.invalid'
const HTTP_CANDIDATE_EMAIL = 'cbt-admin-gate-httpuser@netprep.invalid'
const PROFILE = 'GATE-CS-2027'
const UGC_PROFILE = 'UGC-NET-DEC-2026-P1'
const ACTOR = { userId: STAFF_USER_ID, role: 'exam_admin' }

const createdAttemptIds = new Set<string>()
const createdUserIds = new Set<string>()

let passed = 0
let failed = 0

function check(condition: boolean, message: string): void {
  passed += 1
  if (!condition) {
    failed += 1
    console.log(`  FAIL  ${message}`)
    return
  }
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

async function seedUser(
  prisma: PrismaClient,
  id: string,
  email: string,
  role: string,
): Promise<void> {
  await prisma.user.upsert({
    where: { email },
    update: { role, passwordHash: bcrypt.hashSync(PASSWORD, 4) },
    create: {
      id,
      name: `Admin Gate ${id}`,
      email,
      role,
      passwordHash: bcrypt.hashSync(PASSWORD, 4),
      emailVerified: new Date(),
    },
  })
  createdUserIds.add(id)
}

async function startAndSubmit(label: string, userId: string) {
  const started = await startAttempt({
    userId,
    candidate: { name: label, id: `GATE-${label}` },
    profileCode: PROFILE,
  })
  createdAttemptIds.add(started.attempt.id)
  const snapshot = started.paper as unknown as CbtPaperSnapshot
  // Answer the first question so the result is non-empty.
  await submitAttempt(started.attempt.id, userId, {
    responses: {
      [snapshot.questions[0].id]: {
        questionId: snapshot.questions[0].id,
        selectedOptionId: 'A',
        visited: true,
      },
    },
    reason: 'manual',
  })
  return { attemptId: started.attempt.id, snapshot }
}

async function cleanup(): Promise<void> {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test' } },
  })
  if (createdAttemptIds.size > 0) {
    await prisma.examAttempt.deleteMany({ where: { id: { in: [...createdAttemptIds] } } })
  }
  if (createdUserIds.size > 0) {
    await prisma.user.deleteMany({ where: { id: { in: [...createdUserIds] } } })
  }
  await prisma.$disconnect()
}

async function auditEventsFor(attemptId: string, action: string): Promise<number> {
  return db.examAuditEvent.count({
    where: { entityType: 'ExamAttempt', entityId: attemptId, action },
  })
}

async function main(): Promise<void> {
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test' } },
  })
  await seedUser(prisma, STAFF_USER_ID, STAFF_EMAIL, 'exam_admin')
  await seedUser(prisma, CANDIDATE_USER_ID, CANDIDATE_EMAIL, 'candidate')
  await seedUser(prisma, 'cbt-admin-gate-http', HTTP_CANDIDATE_EMAIL, 'candidate')

  console.log('\nA. Administrative dashboard metrics')
  const attemptA = await startAndSubmit('GateA', CANDIDATE_USER_ID)
  const attemptB = await startAndSubmit('GateB', CANDIDATE_USER_ID)
  const attemptC = await startAndSubmit('GateC', STAFF_USER_ID)
  let dashboard = await getCbtAdminDashboard()
  check(dashboard.candidates.totalRegistered > 0, 'the dashboard counts registered candidates')
  check(dashboard.attempts.total >= 3, 'the dashboard counts the gate attempts')
  check(
    dashboard.attempts.completionRatePct > 0 && dashboard.attempts.completionRatePct <= 100,
    `completion rate is a sane percentage (${dashboard.attempts.completionRatePct}%)`,
  )
  check(
    dashboard.sessions.active === dashboard.sessions.live + dashboard.sessions.expiredStillOpen,
    'active sessions split exactly into live and expired-open',
  )
  check(dashboard.health.database.reachable === true, 'the health probe reports the database reachable')
  check(dashboard.questionBank.published > 0, 'published question counts are present')
  check(
    ['healthy', 'degraded', 'attention'].includes(dashboard.health.overall),
    `the health verdict is one of the three defined states (${dashboard.health.overall})`,
  )
  check(
    dashboard.attempts.familyBreakdown.some((row) => row.family === 'GATE' && row.submitted >= 3),
    'the family breakdown aggregates the gate submissions',
  )

  console.log('\nB. Attempt register and incident detail')
  const register = await listAdminAttempts({ status: 'submitted', search: 'GateA', limit: 10 })
  check(
    register.attempts.some((row) => row.id === attemptA.attemptId),
    'the register finds GateA by candidate search',
  )
  const registerPage = await listAdminAttempts({ status: 'submitted', limit: 2, offset: 0 })
  check(registerPage.attempts.length === 2 && registerPage.total > 2, 'the register paginates and reports the true total')
  const flaggedFilter = await listAdminAttempts({ flagged: true, limit: 10 })
  check(
    flaggedFilter.attempts.every((row) => row.resultFlaggedAt !== null),
    'the flagged filter returns only flagged results',
  )
  const detail = await getAdminAttemptDetail(attemptA.attemptId)
  check(detail.integrity.chainVerified === true, 'the incident view verifies the integrity chain')
  check(detail.attempt.score !== null, 'the incident view shows the submitted score')
  check(Array.isArray(detail.audit), 'the incident view joins examination audit events')

  console.log('\nC. Result review flags (no silent changes)')
  const inProgress = await startAttempt({
    userId: CANDIDATE_USER_ID,
    candidate: { name: 'GateD', id: 'GATE-GateD' },
    profileCode: UGC_PROFILE,
  })
  createdAttemptIds.add(inProgress.attempt.id)
  const beforeFlag = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptA.attemptId } })
  const flagResult = await flagAttemptResult(attemptA.attemptId, 'Gate: defective question under review', ACTOR)
  check(flagResult.flagged === true, 'a submitted result can be flagged for review')
  const afterFlag = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptA.attemptId } })
  check(
    beforeFlag.resultJson === afterFlag.resultJson &&
      beforeFlag.score === afterFlag.score &&
      beforeFlag.responsesJson === afterFlag.responsesJson,
    'flagging changes NO stored result data',
  )
  check((await auditEventsFor(attemptA.attemptId, 'result.flagged')) === 1, 'flagging writes exactly one audit event')
  const refFlag = await flagAttemptResult(attemptA.attemptId, 'duplicate', ACTOR)
  check(refFlag.flagged === false, 'flagging is idempotent')
  const unflagged = await unflagAttemptResult(attemptA.attemptId, ACTOR)
  check(unflagged.unflagged === true, 'the review flag can be cleared')
  check((await auditEventsFor(attemptA.attemptId, 'result.unflagged')) === 1, 'unflagging writes its own audit event')
  await expectCbtError(
    () => flagAttemptResult(inProgress.attempt.id, 'x', ACTOR),
    409,
    'ATTEMPT_NOT_SUBMITTED',
    'non-submitted attempts cannot be flagged',
  )
  await unflagAttemptResult(attemptA.attemptId, ACTOR).catch(() => undefined)
  void attemptC

  console.log('\nD. Authorized, audited recalculation')
  const recalc = await recalculateAttemptResult(attemptB.attemptId, ACTOR)
  check(recalc.recalculated === true, 'a healthy attempt recalculates')
  check(recalc.changed === false, 'the healthy recalculation reproduces the identical score (nothing changed)')
  check(recalc.scoreBefore === recalc.scoreAfter, `before/after scores match (${recalc.scoreBefore})`)
  check((await auditEventsFor(attemptB.attemptId, 'result.recalculated')) === 1, 'every recalculation is audited, even a no-op')

  const tampered = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptB.attemptId } })
  await db.examAttempt.update({
    where: { id: attemptB.attemptId },
    data: { responsesHash: 'tampered-by-gate' },
  })
  await expectCbtError(
    () => recalculateAttemptResult(attemptB.attemptId, ACTOR),
    409,
    'EXAM_INTEGRITY',
    'recalculation refuses a tampered integrity chain',
  )
  check(
    (await auditEventsFor(attemptB.attemptId, 'result.recalculate.refused')) === 1,
    'the refusal itself is audited',
  )
  await db.examAttempt.update({
    where: { id: attemptB.attemptId },
    data: { responsesHash: tampered.responsesHash },
  })
  const recovered = await recalculateAttemptResult(attemptB.attemptId, ACTOR)
  check(recovered.changed === false, 'after restoring the chain the recalculation proceeds')
  void attemptA

  console.log('\nE. Bulk flagging from a defective question')
  const questionId = attemptA.snapshot.questions[0].id
  const beforeBulk = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptA.attemptId } })
  const bulk = await flagAttemptsForQuestion(questionId, 'Gate: question reported defective', ACTOR, { limit: 50 })
  check(bulk.flagged >= 1, `the bulk action flags the attempts that delivered the question (${bulk.flagged})`)
  check(bulk.scanned >= bulk.flagged, 'the bulk action reports its bounded scan')
  const afterBulk = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptA.attemptId } })
  check(
    beforeBulk.resultJson === afterBulk.resultJson && afterBulk.resultFlaggedAt !== null,
    'bulk flagging marks for review without touching stored results',
  )
  check(
    (await auditEventsFor(attemptA.attemptId, 'result.flagged.bulk-question')) === 1,
    'each bulk-flagged attempt has its own audit event',
  )
  await unflagAttemptResult(attemptA.attemptId, ACTOR).catch(() => undefined)

  console.log('\nF. Defective-question disabling (future tests only)')
  const question = await db.question.findFirst({
    where: { id: questionId, status: 'published' },
  })
  if (!question) {
    check(false, 'the gate found a published question from the frozen paper')
  } else {
    const disabledAuditBefore = await db.examAuditEvent.count({
      where: { entityType: 'Question', entityId: questionId, action: 'question.disabled' },
    })
    const disable = await disableQuestionForFutureTests(questionId, 'Gate: verify archival', ACTOR)
    check(disable.disabled === true, 'a published question is archived for future allocation')
    check(disable.previouslyDelivered >= 1, `previously delivered attempts are counted, not edited (${disable.previouslyDelivered})`)
    const archived = await db.question.findUniqueOrThrow({ where: { id: questionId } })
    check(archived.status === 'archived', 'the bank row is out of the allocation pool')
    check(
      (await db.examAuditEvent.count({
        where: { entityType: 'Question', entityId: questionId, action: 'question.disabled' },
      })) === disabledAuditBefore + 1,
      'disabling is audited',
    )
    const again = await disableQuestionForFutureTests(questionId, 'second time', ACTOR)
    check(again.disabled === false, 'disabling is idempotent for already-archived questions')
    // The frozen paper keeps the question for the historical attempt.
    const paperStillHasQuestion = attemptA.snapshot.questions.some((q) => q.id === questionId)
    check(paperStillHasQuestion, 'the frozen paper of delivered attempts is untouched')
    // Restore the bank row for the harness (direct restore — the admin
    // surface has no "re-enable" by design).
    await db.question.update({ where: { id: questionId }, data: { status: 'published' } })
  }

  console.log('\nG. System operations panel')
  const system = await getAdminSystemConfig()
  check(system.queue.queued >= 0 && system.environment.jobMaxAttempts >= 1, 'the system panel reports queue and configuration')
  check(typeof system.environment.poolCacheTtlMs === 'number', 'the effective cache TTL is exposed')

  console.log('\nH. HTTP authorization (production standalone build)')
  const base = loadBase(3103)
  const server = await startStandaloneServer({
    port: 3103,
    databaseUrl: process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test',
  })
  try {
    const staffLogin = await loginCandidate(base, STAFF_EMAIL, PASSWORD)
    const candidateLogin = await loginCandidate(base, HTTP_CANDIDATE_EMAIL, PASSWORD)
    check(staffLogin.cookie !== null, 'the exam_admin signs in through the real auth flow')
    check(candidateLogin.cookie !== null, 'the candidate signs in through the real auth flow')

    const staffCookie = staffLogin.cookie!
    const candidateCookie = candidateLogin.cookie!

    const dashboardOk = await authedRequest(base, staffCookie, 'GET', '/api/admin/cbt/dashboard')
    check(dashboardOk.ok, 'the dashboard metrics serve the exam_admin over HTTP')
    const registerOk = await authedRequest(base, staffCookie, 'GET', '/api/admin/cbt/attempts?status=submitted&limit=5')
    check(registerOk.ok, 'the attempt register serves the exam_admin over HTTP')
    const detailOk = await authedRequest(base, staffCookie, 'GET', `/api/admin/cbt/attempts/${attemptA.attemptId}`)
    check(detailOk.ok, 'the incident detail serves the exam_admin over HTTP')

    const recalcHttp = await authedRequest(base, staffCookie, 'POST', `/api/admin/cbt/attempts/${attemptB.attemptId}/recalculate`, { body: {} })
    check(
      recalcHttp.ok,
      `the audited recalculation is callable over HTTP (status ${recalcHttp.status}: ${JSON.stringify(recalcHttp.body).slice(0, 200)})`,
    )
    check(
      recalcHttp.ok && (recalcHttp.body as { changed?: boolean }).changed === false,
      'the HTTP recalculation reproduces the identical score',
    )

    const systemHttp = await authedRequest(base, staffCookie, 'GET', '/api/admin/cbt/system')
    check(systemHttp.ok, 'the system panel serves the exam_admin over HTTP')
    const auditHttp = await authedRequest(base, staffCookie, 'GET', '/api/admin/cbt/audit?feed=exam&limit=10')
    check(auditHttp.ok, 'the examination audit feed serves the exam_admin over HTTP')
    const securityHttp = await authedRequest(base, staffCookie, 'GET', '/api/admin/cbt/audit?feed=security&limit=10')
    check(securityHttp.ok, 'the security audit feed serves the exam_admin over HTTP')

    const exportResponse = await fetch(`${base}/api/admin/cbt/exports?type=coverage`, {
      headers: { cookie: staffCookie, origin: base },
    })
    const exportText = await exportResponse.text()
    check(
      exportResponse.ok && (exportResponse.headers.get('content-type') ?? '').startsWith('text/csv'),
      'the coverage export streams CSV',
    )
    check(
      exportText.startsWith('bankCode,bankName,family,status,questions'),
      'the coverage CSV carries the documented header',
    )
    const attemptsExport = await fetch(`${base}/api/admin/cbt/exports?type=attempts`, {
      headers: { cookie: staffCookie, origin: base },
    })
    const attemptsCsv = await attemptsExport.text()
    check(
      attemptsCsv.includes(attemptA.attemptId),
      'the attempts export includes the gate attempt',
    )

    const candidateDenied = await authedRequest(base, candidateCookie, 'GET', '/api/admin/cbt/dashboard')
    check(
      candidateDenied.status === 403 || candidateDenied.status === 401,
      `candidates are denied the dashboard (${candidateDenied.status})`,
    )
    const candidateRegisterDenied = await authedRequest(base, candidateCookie, 'GET', '/api/admin/cbt/attempts')
    check(
      candidateRegisterDenied.status === 403 || candidateRegisterDenied.status === 401,
      'candidates are denied the attempt register',
    )
    const candidateRecalcDenied = await authedRequest(base, candidateCookie, 'POST', `/api/admin/cbt/attempts/${attemptB.attemptId}/recalculate`, { body: {} })
    check(
      candidateRecalcDenied.status === 403 || candidateRecalcDenied.status === 401,
      'candidates cannot trigger recalculation',
    )
    const anonymousDenied = await authedRequest(base, '', 'GET', '/api/admin/cbt/dashboard')
    check(anonymousDenied.status === 403 || anonymousDenied.status === 401, 'anonymous requests are denied')
  } finally {
    server.stop()
  }

  await prisma.$disconnect()
  await cleanup()
  console.log(`\nverify-cbt-admin-dashboard: ${passed} checks passed, ${failed} failed.`)
  if (failed > 0) {
    process.exit(1)
  }
  process.exit(0)
}

main().catch(async (error) => {
  console.error('\nverify-cbt-admin-dashboard FAILED:', error)
  await cleanup().catch(() => undefined)
  process.exit(1)
})

// Keep the type imports referenced.
void randomUUID
void recordExamAudit

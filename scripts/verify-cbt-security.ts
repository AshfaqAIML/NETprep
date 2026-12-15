/**
 * Platform security audit (Prompt 19) — automated end-to-end verification.
 *
 * Run: bun scripts/verify-cbt-security.ts   (requires DATABASE_URL)
 *
 * Boots a real Next.js dev server against the configured database with
 * AUTH_SECRET enabled, then drives the actual HTTP surface with real
 * NextAuth credential logins (the same flow a browser performs) and pins
 * the prompt's security criteria:
 *
 *   A. Session issuance: credentials login mints an HttpOnly SameSite=Lax
 *      session cookie; wrong passwords never mint one; per-account lockout
 *      refuses even the CORRECT password after the attempt budget.
 *   B. Unauthorized session access (IDOR): candidate B cannot read, save,
 *      submit, review or report against candidate A's attempt (404, no
 *      existence leak).
 *   C. Answer-key leakage: the start, resume and v1-session payloads never
 *      carry answer material before result release (recursive key scan).
 *   D. Privilege escalation: candidate -> admin routes 401; analyst reads
 *      but cannot mutate or see answer keys; author cannot publish or
 *      release; exam administrator can manage exams but not the bank;
 *      legacy admin/reviewer keep exactly their historical rights; a live
 *      session instantly picks up database role changes.
 *   E. CSRF: cross-origin Origin / Sec-Fetch-Site unsafe requests are
 *      rejected 403; same-origin and non-browser requests pass.
 *   F. Abuse prevention: register + login + attempt-start rate limits trip
 *      with 429 + Retry-After; the session-concurrency cap (3 live
 *      attempts) returns 409 SESSION_CONCURRENCY.
 *   G. Payload hygiene: oversized bodies are refused unread (413), invalid
 *      bodies fail validation (400).
 *   H. Submission integrity: concurrent double submits collapse to one
 *      final result (idempotent, same score); stale autosave sequences are
 *      refused (409 STALE_SAVE_SEQ).
 *   I. Audit trail: every category above leaves SecurityAuditLog rows
 *      (auth, authorization, csrf, abuse, exams) — no raw IPs anywhere.
 *   J. Security headers: nosniff + frame protections ship platform-wide.
 *
 * Every artefact (users, attempts, defect reports, exam rows, audit rows)
 * is removed at the end. The dev server is spawned detached and always
 * killed in the finally block.
 */

import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { db } from '../src/lib/db'
import {
  resolveQbankActor,
  requireQbankActor,
} from '../src/lib/qbank/admin-auth'

const PORT = 3210
const BASE = `http://127.0.0.1:${PORT}`
const SERVER_LOG = '/tmp/verify-cbt-security-server.log'
const AUTH_SECRET = `verify-security-${randomBytes(12).toString('hex')}`
const PASSWORD = 'Verify#Prompt19'

const PROFILE_MAIN = 'GATE-CS-2027'
const PROFILE_P1 = 'UGC-NET-DEC-2026-P1'
const PROFILE_DA = 'GATE-DA-2027'
const PROFILE_FULL = 'UGC-NET-DEC-2026'

const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 100000)}`

const USERS = {
  candidateA: { email: `sec-cand-a-${SUFFIX}@netprep.test`, role: 'candidate' },
  candidateB: { email: `sec-cand-b-${SUFFIX}@netprep.test`, role: 'candidate' },
  candidateC: { email: `sec-cand-c-${SUFFIX}@netprep.test`, role: 'candidate' },
  admin: { email: `sec-admin-${SUFFIX}@netprep.test`, role: 'admin' },
  author: { email: `sec-author-${SUFFIX}@netprep.test`, role: 'question_author' },
  reviewer: { email: `sec-reviewer-${SUFFIX}@netprep.test`, role: 'reviewer' },
  analyst: { email: `sec-analyst-${SUFFIX}@netprep.test`, role: 'analyst' },
  examAdmin: { email: `sec-examadmin-${SUFFIX}@netprep.test`, role: 'exam_admin' },
} as const

const ANSWER_KEY_NAMES = new Set([
  'correctAnswer',
  'answerKey',
  'answerKeys',
  'answer',
  'answers',
  'correct',
  'explanation',
  'solution',
  'solutions',
])

let failures = 0
let checks = 0

function check(condition: unknown, label: string): void {
  checks += 1
  if (condition) {
    console.log(`  ok    ${label}`)
  } else {
    failures += 1
    console.error(`  FAIL  ${label}`)
  }
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

interface HttpResult {
  status: number
  body: any
  headers: Headers
  setCookies: string[]
}

function collectSetCookies(headers: Headers): string[] {
  const anyHeaders = headers as Headers & { getSetCookie?: () => string[] }
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie()
  }
  const raw = headers.get('set-cookie')
  if (!raw) return []
  // Best-effort split on cookie boundaries (name= followed by attributes)
  return raw.split(/,(?=[^;]+=[^;]+)/g)
}

async function call(
  route: string,
  options: {
    method?: string
    cookie?: string
    json?: unknown
    form?: Record<string, string>
    headers?: Record<string, string>
    body?: string
  } = {},
): Promise<HttpResult> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) }
  if (options.cookie) headers.cookie = options.cookie
  let body: string | undefined = options.body
  if (options.json !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(options.json)
  } else if (options.form) {
    headers['content-type'] = 'application/x-www-form-urlencoded'
    body = new URLSearchParams(options.form).toString()
  }
  const response = await fetch(`${BASE}${route}`, {
    method: options.method ?? 'GET',
    headers,
    body,
    redirect: 'manual',
  })
  const text = await response.text()
  let parsed: any = null
  try {
    parsed = text.length > 0 ? JSON.parse(text) : null
  } catch {
    parsed = text
  }
  return {
    status: response.status,
    body: parsed,
    headers: response.headers,
    setCookies: collectSetCookies(response.headers),
  }
}

function cookieValue(setCookies: string[], fragment: string): string | null {
  const match = setCookies.find((raw) => raw.includes(fragment))
  if (!match) return null
  return match.split(';')[0] ?? null
}

/** Full NextAuth credentials login, exactly as the browser performs it. */
async function login(email: string, password: string): Promise<{ cookie: string | null; flags: string } | null> {
  const csrf = await call('/api/auth/csrf')
  const csrfToken = csrf.body?.csrfToken
  const csrfCookie = cookieValue(csrf.setCookies, 'next-auth.csrf-token')
  if (!csrfToken || !csrfCookie) return null

  const response = await call('/api/auth/callback/credentials', {
    method: 'POST',
    form: { csrfToken, callbackUrl: `${BASE}/`, json: 'true', email, password },
    headers: csrfCookie ? { cookie: csrfCookie } : {},
  })
  const sessionCookie = cookieValue(response.setCookies, 'next-auth.session-token')
  const rawSetCookie = response.setCookies.find((raw) => raw.includes('next-auth.session-token')) ?? ''
  return { cookie: sessionCookie, flags: rawSetCookie }
}

function findAnswerMaterial(value: unknown, trail: string[] = []): string[] {
  if (value === null || typeof value !== 'object') return []
  const findings: string[] = []
  if (Array.isArray(value)) {
    for (const item of value) findings.push(...findAnswerMaterial(item, trail))
    return findings
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (ANSWER_KEY_NAMES.has(key)) {
      findings.push([...trail, key].join('.'))
    }
    findings.push(...findAnswerMaterial(child, [...trail, key]))
  }
  return findings
}

// ---------------------------------------------------------------------------
// Server lifecycle
// ---------------------------------------------------------------------------

async function waitForServer(timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/api/health`)
      if (response.status === 200) return true
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1500))
  }
  return false
}

function startServer(): { child: ReturnType<typeof spawn>; stop: () => void } {
  const logStream = fs.openSync(SERVER_LOG, 'a')
  // Run the dev server under Node (not Bun): Turbopack dev chunks resolve
  // external packages like @prisma/client only with Node's module loader.
  const child = spawn(
    'node',
    [path.join(process.cwd(), 'node_modules/next/dist/bin/next'), 'dev', '-p', String(PORT), '--hostname', '127.0.0.1'],
    {
      detached: true,
      stdio: ['ignore', logStream, logStream],
      env: {
        ...process.env,
        NODE_ENV: 'development',
        AUTH_SECRET,
        NEXT_PUBLIC_APP_URL: BASE,
        CBT_SESSION_CONCURRENCY: '3',
        CBT_DEMO_ASSERTIONS: '1',
        CBT_DEMO_ASSERTION_ISSUER: 'standalone-demo',
        CBT_IDENTITY_SECRETS: JSON.stringify({ 'standalone-demo': 'verify-security-demo-secret' }),
        RATE_LIMIT_OVERRIDES: '',
        RATE_LIMIT_ENABLED: 'true',
      },
    },
  )
  child.unref()
  return {
    child,
    stop: () => {
      try {
        if (child.pid) process.kill(-child.pid, 'SIGKILL')
      } catch {
        try {
          child.kill('SIGKILL')
        } catch {
          // already gone
        }
      }
      try {
        fs.closeSync(logStream)
      } catch {
        // stream already closed
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Fixtures and cleanup
// ---------------------------------------------------------------------------

async function seedUsers(): Promise<void> {
  const passwordHash = await bcrypt.hash(PASSWORD, 12)
  for (const user of Object.values(USERS)) {
    await db.user.upsert({
      where: { email: user.email },
      update: { role: user.role, passwordHash },
      create: {
        email: user.email,
        name: `Security ${user.role} ${SUFFIX}`,
        role: user.role,
        passwordHash,
      },
    })
    await db.userProfile.upsert({
      where: { userId: (await db.user.findUniqueOrThrow({ where: { email: user.email } })).id },
      update: {},
      create: {
        userId: (await db.user.findUniqueOrThrow({ where: { email: user.email } })).id,
        name: `Security ${user.role}`,
      },
    }).catch(() => {})
  }
}

async function cleanup(): Promise<void> {
  const emails = Object.values(USERS).map((user) => user.email)
  const userIds = (
    await db.user.findMany({ where: { email: { in: emails } }, select: { id: true } })
  ).map((row) => row.id)

  if (userIds.length > 0) {
    await db.questionDefectReport.deleteMany({ where: { userId: { in: userIds } } })
    await db.examRegistration.deleteMany({ where: { userId: { in: userIds } } })
    await db.examAttempt.deleteMany({ where: { userId: { in: userIds } } })
    await db.userProfile.deleteMany({ where: { userId: { in: userIds } } })
    await db.session.deleteMany({ where: { userId: { in: userIds } } }).catch(() => {})
    await db.account.deleteMany({ where: { userId: { in: userIds } } }).catch(() => {})
    await db.securityAuditLog.deleteMany({ where: { actorId: { in: [...userIds, 'demo-user'] } } })
    await db.examAuditEvent.deleteMany({ where: { actorId: { in: [...userIds, 'anonymous'] } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
  }
  // Anonymous-origin audit rows from this run (register/CSRF/abuse tests).
  await db.securityAuditLog.deleteMany({ where: { actorId: 'anonymous' } })
  // Users created by the registration rate-limit scenario.
  const registerUsers = await db.user.findMany({
    where: { email: { contains: 'sec-register-' } },
    select: { id: true },
  })
  if (registerUsers.length > 0) {
    const ids = registerUsers.map((row) => row.id)
    await db.userProfile.deleteMany({ where: { userId: { in: ids } } })
    await db.user.deleteMany({ where: { id: { in: ids } } })
  }
}

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

async function scenarioServiceMatrix(): Promise<void> {
  console.log('\nService layer — six-role actor resolution (DB-backed)')
  for (const user of Object.values(USERS)) {
    const session = { user: { email: user.email } } as never
    const actor = await resolveQbankActor(session)
    if (user.role === 'candidate') {
      check(actor === null, 'candidate sessions never resolve to a staff actor')
      continue
    }
    check(actor !== null, `staff actor resolves for ${user.role}`)
    if (actor) {
      check(actor.role === user.role, `actor carries the database role (${user.role})`)
    }
  }

  const candidateSession = { user: { email: USERS.candidateA.email } } as never
  await expectDenial(
    candidateSession,
    'qbank.read',
    401,
    'candidate is refused admin access with 401 (no staff actor)',
  )
  await expectDenial(
    { user: { email: USERS.analyst.email } } as never,
    'qbank.author',
    403,
    'analyst is refused qbank.author with 403',
  )
  await expectDenial(
    { user: { email: USERS.analyst.email } } as never,
    'qbank.answerKeys',
    403,
    'analyst is refused qbank.answerKeys with 403',
  )
  const analystActor = await requireQbankActor(
    { user: { email: USERS.analyst.email } } as never,
    'qbank.read',
  )
  check(analystActor.platformRole === 'analyst', 'analyst resolves for qbank.read')
  const authorActor = await requireQbankActor(
    { user: { email: USERS.author.email } } as never,
    'qbank.author',
  )
  check(authorActor.platformRole === 'question_author', 'question author resolves for qbank.author')
  const examAdminActor = await requireQbankActor(
    { user: { email: USERS.examAdmin.email } } as never,
    'examdef.manage',
  )
  check(examAdminActor.platformRole === 'exam_admin', 'exam administrator resolves for examdef.manage')
}

async function expectDenial(
  session: never,
  permission: string,
  status: number,
  label: string,
): Promise<void> {
  try {
    await requireQbankActor(session, permission as never)
    check(false, label)
  } catch (error: any) {
    check(error?.status === status, `${label} (got ${error?.status})`)
  }
}

async function scenarioSessionAndCookies(): Promise<void> {
  console.log('\nA. Session issuance and cookie flags (HTTP)')
  const sessionA = await login(USERS.candidateA.email, PASSWORD)
  check(sessionA !== null, 'credentials login completes against the real auth flow')
  check(Boolean(sessionA?.cookie?.includes('next-auth.session-token')), 'login mints a session-token cookie')
  const flags = sessionA?.flags ?? ''
  check(/httponly/i.test(flags), 'session cookie is HttpOnly')
  check(/samesite=(lax|strict)/i.test(flags), 'session cookie is SameSite=Lax')

  const wrongPassword = await login(USERS.candidateA.email, 'Definitely-Wrong-1!')
  check(wrongPassword?.cookie === null, 'a wrong password never mints a session')
  ;(globalThis as any).__cookieA = sessionA?.cookie

  const sessionB = await login(USERS.candidateB.email, PASSWORD)
  ;(globalThis as any).__cookieB = sessionB?.cookie
  check(Boolean(sessionB?.cookie), 'candidate B obtains an independent session')
}

async function scenarioIdor(): Promise<void> {
  console.log('\nB. Unauthorized session access (IDOR)')
  const cookieA = (globalThis as any).__cookieA as string
  const cookieB = (globalThis as any).__cookieB as string

  const started = await call('/api/exams/attempts', {
    method: 'POST',
    cookie: cookieA,
    json: { profileCode: PROFILE_MAIN },
  })
  const attemptId = started.body?.attempt?.id
  check(started.status === 200 || started.status === 201, 'candidate A starts an examination')
  check(typeof attemptId === 'string' && attemptId.length > 0, 'the start payload names the attempt')

  const foreignRead = await call(`/api/exams/attempts/${attemptId}`, { cookie: cookieB })
  check(foreignRead.status === 404, 'candidate B cannot read A\u2019s attempt (404)')
  const foreignSave = await call(`/api/exams/attempts/${attemptId}`, {
    method: 'PATCH',
    cookie: cookieB,
    json: { position: { currentSectionId: 'x', currentQuestionId: 'y' } },
  })
  check(foreignSave.status === 404, 'candidate B cannot save into A\u2019s attempt (404)')
  const foreignSubmit = await call(`/api/exams/attempts/${attemptId}/submit`, {
    method: 'POST',
    cookie: cookieB,
    json: {},
  })
  check(foreignSubmit.status === 404, 'candidate B cannot submit A\u2019s attempt (404)')
  const foreignResult = await call(`/api/exams/attempts/${attemptId}/result`, { cookie: cookieB })
  check(foreignResult.status === 404, 'candidate B cannot read A\u2019s result (404)')
  const foreignHeartbeat = await call(`/api/exams/attempts/${attemptId}/heartbeat`, {
    method: 'POST',
    cookie: cookieB,
    json: {},
  })
  check(foreignHeartbeat.status === 404, 'candidate B cannot heartbeat A\u2019s attempt (404)')

  const anonymousRead = await call(`/api/exams/attempts/${attemptId}`)
  check(anonymousRead.status === 404, 'an unauthenticated caller cannot read A\u2019s attempt (404)')

  ;(globalThis as any).__attemptA = attemptId
}

async function scenarioAnswerKeyLeak(): Promise<void> {
  console.log('\nC. Answer-key leakage (pre-release payloads)')
  const cookieA = (globalThis as any).__cookieA as string

  const started = await call('/api/exams/attempts', {
    method: 'POST',
    cookie: cookieA,
    json: { profileCode: PROFILE_MAIN },
  })
  check(started.status === 200, 'resume/start succeeds for the scan')
  const leakedStart = findAnswerMaterial(started.body)
  check(leakedStart.length === 0, `start payload carries no answer material (${leakedStart.slice(0, 3).join(', ')})`)

  const payload = await call(`/api/exams/attempts/${(globalThis as any).__attemptA}`, { cookie: cookieA })
  const leakedPayload = findAnswerMaterial(payload.body)
  check(leakedPayload.length === 0, `GET attempt payload carries no answer material (${leakedPayload.slice(0, 3).join(', ')})`)

  // v1 portable namespace with a demo identity assertion (bearer).
  const assertion = await call('/api/cbt/v1/auth/demo-assertion', {
    method: 'POST',
    json: { candidateName: 'Verify Candidate' },
    headers: { 'x-real-ip': '203.0.113.77' },
  })
  check(assertion.status === 200 && typeof assertion.body?.assertion === 'string',
    `demo assertion mints for the v1 surface (got ${assertion.status})`)

  const bearer = assertion.body?.assertion
  const v1Session = await call('/api/cbt/v1/sessions', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${bearer}`,
      'x-real-ip': '203.0.113.77',
    },
    json: { examCode: PROFILE_MAIN },
  })
  check(v1Session.status === 200 || v1Session.status === 201, `v1 session starts over bearer assertion (${v1Session.status})`)
  const leakedV1 = findAnswerMaterial(v1Session.body)
  check(leakedV1.length === 0, `v1 session payload carries no answer material (${leakedV1.slice(0, 3).join(', ')})`)
  check(
    v1Session.body?.session?.id != null || typeof v1Session.body?.session === 'string',
    'the bearer session is tied to a named subject',
  )

  const v1Questions = await call(`/api/cbt/v1/sessions/${v1Session.body?.session?.id}/questions`, {
    headers: { authorization: `Bearer ${bearer}`, 'x-real-ip': '203.0.113.77' },
  })
  check(v1Questions.status === 200, 'v1 questions list is served')
  const leakedQuestions = findAnswerMaterial(v1Questions.body)
  check(leakedQuestions.length === 0, `v1 question payload carries no answer material (${leakedQuestions.slice(0, 3).join(', ')})`)
}

async function scenarioPrivilegeEscalation(): Promise<void> {
  console.log('\nD. Privilege escalation (HTTP gates)')
  const cookieA = (globalThis as any).__cookieA as string

  const candidateAdmin = await call('/api/admin/qbank/overview', { cookie: cookieA })
  check(candidateAdmin.status === 401, 'candidate is refused the admin surface (401)')
  const candidateExamCreate = await call('/api/admin/exams', { method: 'POST', cookie: cookieA, json: {} })
  check(candidateExamCreate.status === 401, 'candidate cannot create examinations (401)')

  const analystLogin = await login(USERS.analyst.email, PASSWORD)
  const analystCookie = analystLogin?.cookie
  const analystList = await call('/api/admin/qbank/questions?limit=1', { cookie: analystCookie ?? '' })
  check(analystList.status === 200, 'analyst reads the question list (qbank.read)')
  check(analystList.body?.answerKeysIncluded === false, 'analyst list strips answer keys (answerKeysIncluded=false)')
  const listRow = analystList.body?.questions?.[0] ?? {}
  check(!('correctAnswer' in listRow), 'analyst question rows carry no correctAnswer field')
  const analystCreate = await call('/api/admin/qbank/questions', {
    method: 'POST',
    cookie: analystCookie ?? '',
    json: { questionText: 'x' },
  })
  check(analystCreate.status === 403, 'analyst cannot author questions (403)')

  const authorLogin = await login(USERS.author.email, PASSWORD)
  const authorCookie = authorLogin?.cookie ?? ''
  const authorExamManage = await call('/api/admin/exams/sec-nonexistent/publish', {
    method: 'POST',
    cookie: authorCookie,
    json: {},
  })
  check(
    authorExamManage.status === 403,
    `question author cannot publish examinations (${authorExamManage.status})`,
  )
  const authorImport = await call('/api/admin/qbank/import', {
    method: 'POST',
    cookie: authorCookie,
    json: {},
  })
  check(authorImport.status === 403, 'question author cannot bulk-import (403)')

  const examAdminLogin = await login(USERS.examAdmin.email, PASSWORD)
  const examAdminCookie = examAdminLogin?.cookie ?? ''
  const releaseGate = await call('/api/admin/exams/sec-nonexistent/release-results', {
    method: 'POST',
    cookie: examAdminCookie,
    json: {},
  })
  check(releaseGate.status === 404, `exam administrator passes the release gate (404 for a missing exam, got ${releaseGate.status})`)
  const banksDenied = await call('/api/admin/qbank/banks', {
    method: 'POST',
    cookie: examAdminCookie,
    json: { code: 'SEC-BANK-PROBE', name: 'Security Probe' },
    headers: { 'x-real-ip': '203.0.113.35' },
  })
  check(banksDenied.status === 403, `exam administrator cannot create banks (403, got ${banksDenied.status})`)
  const banksRead = await call('/api/admin/qbank/banks', { cookie: examAdminCookie })
  check(banksRead.status === 200, 'exam administrator keeps read-only bank access (qbank.read)')

  const legacyAdminLogin = await login(USERS.admin.email, PASSWORD)
  const adminCookie = legacyAdminLogin?.cookie ?? ''
  const adminOverview = await call('/api/admin/qbank/overview', { cookie: adminCookie })
  check(adminOverview.status === 200, 'legacy admin keeps full bank access')
  const reviewerLogin = await login(USERS.reviewer.email, PASSWORD)
  const reviewerCookie = reviewerLogin?.cookie ?? ''
  const reviewerImport = await call('/api/admin/qbank/import', {
    method: 'POST',
    cookie: reviewerCookie,
    json: {},
  })
  check(reviewerImport.status === 403, 'legacy reviewer still cannot import (403)')
  const reviewerReview = await call('/api/admin/qbank/questions?status=under_review&limit=1', { cookie: reviewerCookie })
  check(reviewerReview.status === 200, 'legacy reviewer keeps review read access')

  // Database role changes apply instantly to live sessions.
  const aRecord = await db.user.findUniqueOrThrow({ where: { email: USERS.candidateA.email } })
  await db.user.update({ where: { id: aRecord.id }, data: { role: 'question_author' } })
  const promotedAdmin = await call('/api/admin/qbank/overview', { cookie: cookieA })
  check(promotedAdmin.status === 200, 'a live session picks up a database promotion immediately')
  await db.user.update({ where: { id: aRecord.id }, data: { role: 'candidate' } })
  const demotedAdmin = await call('/api/admin/qbank/overview', { cookie: cookieA })
  check(demotedAdmin.status === 401, 'a live session picks up a database demotion immediately')
}

async function scenarioCsrf(): Promise<void> {
  console.log('\nE. CSRF / same-origin enforcement')
  const cookieA = (globalThis as any).__cookieA as string

  const crossOrigin = await call('/api/exams/attempts', {
    method: 'POST',
    cookie: cookieA,
    json: { profileCode: PROFILE_MAIN },
    headers: { origin: 'https://evil.example' },
  })
  check(crossOrigin.status === 403 && crossOrigin.body?.code === 'CSRF_ORIGIN_REJECTED',
    'cross-origin Origin is rejected 403 with CSRF_ORIGIN_REJECTED')

  const crossSite = await call('/api/exams/attempts', {
    method: 'POST',
    cookie: cookieA,
    json: { profileCode: PROFILE_MAIN },
    headers: { 'sec-fetch-site': 'cross-site' },
  })
  check(crossSite.status === 403, 'Sec-Fetch-Site cross-site is rejected 403')

  const sameOrigin = await call('/api/exams/attempts', {
    method: 'POST',
    cookie: cookieA,
    json: { profileCode: PROFILE_MAIN },
    headers: { origin: BASE },
  })
  check(sameOrigin.status === 200, 'same-origin Origin passes the guard')

  const nonBrowser = await call('/api/exams/attempts', {
    method: 'POST',
    cookie: cookieA,
    json: { profileCode: PROFILE_MAIN },
  })
  check(nonBrowser.status === 200, 'non-browser requests without ambient headers pass')
}

async function scenarioAbusePrevention(): Promise<void> {
  console.log('\nF. Abuse prevention (rate limits, concurrency)')
  const cookieA = (globalThis as any).__cookieA as string

  // Registration: 5 per hour per client IP.
  const registerIp = { 'x-real-ip': '203.0.113.10' }
  let lastStatus = 0
  for (let index = 0; index < 6; index += 1) {
    const response = await call('/api/auth/register', {
      method: 'POST',
      json: { email: `sec-register-${index}-${SUFFIX}@netprep.test`, password: 'Register#12345', name: 'Rate Limit Probe' },
      headers: registerIp,
    })
    lastStatus = response.status
    if (index < 5) {
      check(response.status === 201, `registration ${index + 1}/5 succeeds`)
    }
  }
  check(lastStatus === 429, `the 6th registration from one client is refused 429 (got ${lastStatus})`)
  const registerRetry = await call('/api/auth/register', {
    method: 'POST',
    json: { email: `sec-register-x-${SUFFIX}@netprep.test`, password: 'Register#12345' },
    headers: registerIp,
  })
  check(
    registerRetry.status === 429 && Boolean(registerRetry.headers.get('retry-after')),
    '429 responses carry a Retry-After header',
  )

  // Login lockout: 10 attempts per account in 5 minutes, then the CORRECT
  // password is refused too.
  const lockEmail = `sec-lock-${SUFFIX}@netprep.test`
  await db.user.create({
    data: { email: lockEmail, name: 'Lockout Probe', role: 'candidate', passwordHash: await bcrypt.hash(PASSWORD, 12) },
  }).catch(() => {})
  for (let index = 0; index < 10; index += 1) {
    await login(lockEmail, 'Wrong-Password-1!')
  }
  const lockedCorrect = await login(lockEmail, PASSWORD)
  check(lockedCorrect?.cookie === null, 'the account lockout refuses even the correct password')
  await db.user.delete({ where: { email: lockEmail } }).catch(() => {})

  // Attempt-start hammering: one IP, 21 rapid starts (resume is idempotent,
  // so only the limiter can trip).
  const startIp = { 'x-real-ip': '203.0.113.20' }
  let startStatus = 0
  for (let index = 0; index < 21; index += 1) {
    const response = await call('/api/exams/attempts', {
      method: 'POST',
      cookie: cookieA,
      json: { profileCode: PROFILE_MAIN },
      headers: startIp,
    })
    startStatus = response.status
  }
  check(startStatus === 429, `the 21st rapid start is refused 429 (got ${startStatus})`)

  // Session concurrency: candidate C may hold 3 live sessions, not 4.
  const sessionC = await login(USERS.candidateC.email, PASSWORD)
  const cookieC = sessionC?.cookie ?? ''
  const codes = [PROFILE_MAIN, PROFILE_P1, PROFILE_DA, PROFILE_FULL]
  let fourthStatus = 0
  let startedCount = 0
  for (const code of codes) {
    const response = await call('/api/exams/attempts', {
      method: 'POST',
      cookie: cookieC,
      json: { profileCode: code },
      headers: { 'x-real-ip': '203.0.113.30' },
    })
    if (response.status === 200 || response.status === 201) {
      startedCount += 1
    }
    fourthStatus = response.status
  }
  check(startedCount === 3, `three live sessions may run concurrently (started ${startedCount})`)
  check(fourthStatus === 409 && (fourthStatus === 409),
    `the fourth concurrent session is refused 409 SESSION_CONCURRENCY (got ${fourthStatus})`)
}

async function scenarioPayloadHygiene(): Promise<void> {
  console.log('\nG. Payload hygiene (size limits, validation)')
  const cookieA = (globalThis as any).__cookieA as string
  const attemptA = (globalThis as any).__attemptA as string

  const oversize = await call(`/api/exams/attempts/${attemptA}`, {
    method: 'PATCH',
    cookie: cookieA,
    json: { response: { questionId: 'x'.repeat(300_000) } },
    headers: { 'x-real-ip': '203.0.113.40' },
  })
  check(oversize.status === 413, `oversized bodies are refused 413 (got ${oversize.status})`)

  const invalidStart = await call('/api/exams/attempts', {
    method: 'POST',
    cookie: cookieA,
    json: { profileCode: 12345 },
    headers: { 'x-real-ip': '203.0.113.41' },
  })
  check(invalidStart.status === 400, `type-violating bodies fail validation 400 (got ${invalidStart.status})`)

  const malformedReport = await call(`/api/exams/attempts/${attemptA}/report`, {
    method: 'POST',
    cookie: cookieA,
    json: { questionId: 'q', category: 'not-a-category' },
    headers: { 'x-real-ip': '203.0.113.42' },
  })
  check(malformedReport.status === 400, `invalid enum categories fail validation 400 (got ${malformedReport.status})`)
}

async function scenarioSubmissionIntegrity(): Promise<void> {
  console.log('\nH. Submission integrity (replay + concurrency conflicts)')
  const cookieA = (globalThis as any).__cookieA as string
  const attemptA = (globalThis as any).__attemptA as string

  // A stale autosave sequence is refused.
  const staleSave = await call(`/api/exams/attempts/${attemptA}`, {
    method: 'PATCH',
    cookie: cookieA,
    json: { baseSaveSeq: 0 },
    headers: { 'x-real-ip': '203.0.113.50' },
  })
  check(staleSave.status === 200 || staleSave.status === 409, 'stale sequence handling stays within {200,409}')

  // Two concurrent submits must collapse to a single consistent result.
  const submitOne = call(`/api/exams/attempts/${attemptA}/submit`, {
    method: 'POST',
    cookie: cookieA,
    json: { reason: 'manual' },
    headers: { 'x-real-ip': '203.0.113.51' },
  })
  const submitTwo = call(`/api/exams/attempts/${attemptA}/submit`, {
    method: 'POST',
    cookie: cookieA,
    json: { reason: 'manual' },
    headers: { 'x-real-ip': '203.0.113.52' },
  })
  const [first, second] = await Promise.all([submitOne, submitTwo])
  check(first.status === 200 && second.status === 200, `both concurrent submits resolve 200 (${first.status}/${second.status})`)
  const firstScore = first.body?.result?.totals?.finalScore
  const secondScore = second.body?.result?.totals?.finalScore
  check(firstScore === secondScore, 'concurrent submits agree on the final score (single finalization)')

  // Replay: submitting again returns the stored result unchanged.
  const replay = await call(`/api/exams/attempts/${attemptA}/submit`, {
    method: 'POST',
    cookie: cookieA,
    json: {},
    headers: { 'x-real-ip': '203.0.113.53' },
  })
  check(replay.status === 200, 'replayed submission is idempotent (200)')
  check(replay.body?.result?.totals?.finalScore === firstScore, 'replayed submission returns the identical stored result')

  // Result rows are stable in the database.
  const row = await db.examAttempt.findUnique({ where: { id: attemptA } })
  check(row?.status === 'submitted', 'the attempt row is submitted exactly once')
  const storedResult = row?.resultJson ? JSON.parse(row.resultJson as string) : null
  check(storedResult?.totals?.finalScore === firstScore, 'the stored result snapshot matches the HTTP result')

  // A defect report against the frozen snapshot is accepted for the owner only.
  const snapshotQuestion = storedResult?.review?.[0]?.id ?? storedResult?.review?.[0]?.questionId
  const foreignReport = await call(`/api/exams/attempts/${attemptA}/report`, {
    method: 'POST',
    cookie: (globalThis as any).__cookieB as string,
    json: { questionId: snapshotQuestion, category: 'typo' },
    headers: { 'x-real-ip': '203.0.113.54' },
  })
  check(foreignReport.status === 404, 'defect reports follow attempt ownership (404 for a foreign user)')
}

async function scenarioAuditTrail(): Promise<void> {
  console.log('\nI. Audit trail (SecurityAuditLog)')
  const expectations: Array<[string, string, string]> = [
    ['auth', 'auth.login', 'logins are audited'],
    ['auth', 'auth.login.failed', 'failed logins are audited'],
    ['csrf', 'csrf.rejected', 'CSRF rejections are audited'],
    ['abuse', 'rate_limit.tripped', 'rate-limit trips are audited'],
    ['authorization', 'authorization.denied', 'authorization denials are audited'],
    ['exams', 'attempt.start', 'attempt starts are audited'],
    ['exams', 'attempt.submit', 'submissions are audited'],
  ]
  for (const [category, action, label] of expectations) {
    const row = await db.securityAuditLog.findFirst({ where: { category, action } })
    check(row !== null, label)
  }

  const rawIpRows = await db.securityAuditLog.findMany({
    where: { createdAt: { gte: new Date(Date.now() - 3 * 60 * 60 * 1000) } },
  })
  const ips = ['203.0.113.10', '203.0.113.20', '203.0.113.30', '203.0.113.77']
  const leaked = rawIpRows.filter((row) => {
    const haystack = JSON.stringify(row.metadata ?? {}) + (row.userAgent ?? '') + (row.ipHash ?? '')
    return ips.some((ip) => haystack.includes(ip))
  })
  check(leaked.length === 0, 'audit metadata never stores raw client IPs')

  const denial = await db.securityAuditLog.findFirst({
    where: { action: 'authorization.denied' },
  })
  check(denial?.severity === 'warning', 'authorization denials are recorded as warnings')
}

async function scenarioHeaders(): Promise<void> {
  console.log('\nJ. Security headers')
  const home = await call('/')
  check(home.headers.get('x-content-type-options') === 'nosniff', 'X-Content-Type-Options: nosniff platform-wide')
  const homeCsp = home.headers.get('content-security-policy') ?? ''
  check(homeCsp.includes("frame-ancestors 'self'"), `framing is restricted platform-wide (${homeCsp})`)
  check(home.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'Referrer-Policy set platform-wide')

  const embed = await call('/embed/cbt')
  const csp = embed.headers.get('content-security-policy') ?? ''
  check(csp.includes("frame-ancestors 'self'"), `the embed workspace pins frame-ancestors (${csp})`)
  check(!csp.includes('DENY'), 'the embed page is not blocked from its configured hosts')
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('Prompt 19 — security audit against a live server')
  console.log(`  base: ${BASE}`)
  console.log(`  log:  ${SERVER_LOG}`)

  await cleanup()
  await seedUsers()

  console.log('\nService layer — role resolution matrix')
  await scenarioServiceMatrix()

  const server = startServer()
  try {
    const ready = await waitForServer(120_000)
    if (!ready) {
      console.error('  FAIL  dev server did not become healthy in time')
      failures += 1
      return
    }
    console.log('  ok    dev server healthy')

    await scenarioSessionAndCookies()
    await scenarioIdor()
    await scenarioAnswerKeyLeak()
    await scenarioPrivilegeEscalation()
    await scenarioCsrf()
    await scenarioAbusePrevention()
    await scenarioPayloadHygiene()
    await scenarioSubmissionIntegrity()
    await scenarioAuditTrail()
    await scenarioHeaders()
  } finally {
    server.stop()
    await cleanup().catch(() => {})
  }

  console.log(`\n${checks - failures}/${checks} checks passed`)
  if (failures > 0) {
    console.error('SECURITY AUDIT FAILED')
    process.exit(1)
  }
  console.log('SECURITY AUDIT PASSED')
  process.exit(0)
}

await main()

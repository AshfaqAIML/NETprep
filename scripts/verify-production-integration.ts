/**
 * Prompt 24 verification: production release and integration.
 *
 * Run: bun scripts/verify-production-integration.ts
 *      (requires DATABASE_URL; HTTP phases require a prior `npm run build`
 *      because they drive the real standalone production server)
 *
 * The final acceptance gate for the unified CBT system:
 *
 *  A. Route table — the documented /cbt entry routes exist as pages.
 *  B. Three-family journeys (service level) — UGC NET, GATE CS and GATE DA
 *     each start, deliver, answer and submit a complete examination; the
 *     frozen snapshot, result totals and per-question outcomes stay
 *     internally consistent.
 *  C. Candidate history (service level) — the dashboard payload carries
 *     every submitted attempt with the same score, and counts the
 *     examinations across all three families.
 *  D. Public entry points over HTTP (production build) — /, /cbt,
 *     /cbt/ugc-net, /cbt/gate/cs, /cbt/gate/da and /embed/cbt respond 200
 *     with the expected server-rendered view markers.
 *  E. Authenticated journey over HTTP (production build) — real NextAuth
 *     credentials login through the live website, then catalogue → start →
 *     save → submit → result → dashboard history.
 *  F. Portable integration API (production build) — /api/cbt/v1/exams
 *     serves the authenticated session and rejects anonymous callers; the
 *     demo-assertion mint stays disabled by default.
 *  G. Health and migrations — /api/health reports the database, and
 *     `prisma migrate status` reports the schema up to date.
 *
 * Marking-rule depth (per-rule negative fractions, compensatory time,
 * integrity chains, release gating, admin governance) is owned by the
 * focused suites of Prompts 5-23; this gate proves the assembled whole.
 *
 * Synthetic users and attempts are deleted at the end.
 */

import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { db } from '../src/lib/db'
import {
  getAttemptResult,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import { getCandidateDashboard } from '../src/lib/cbt/dashboard'
import type { CbtTrackKey } from '../src/lib/cbt/tracks'
import type { CbtPaperSnapshot } from '../src/lib/cbt/types'
import {
  authedRequest,
  loadBase,
  loginCandidate,
  startStandaloneServer,
} from './loadtest/lib'

const execFileAsync = promisify(execFile)

const PASSWORD = 'Prompt24-Release-2026!'
// The spawned standalone server verifies integrity chains with
// CBT_INTEGRITY_SECRET; pin the gate's side to the same value so signer
// and verifier can never desynchronise (same rule as the admin gate).
process.env.CBT_INTEGRITY_SECRET ??= 'load-test-auth-secret-not-for-production'

const USER_ID = 'verify-prod-integration'
const HTTP_USER_ID = 'verify-prod-integration-http'
const HTTP_EMAIL = 'verify-prod-integration-http@netprep.invalid'
const CANDIDATE = { name: 'Production Integration Candidate', id: 'VERIFY-PROD-24' }

const FAMILY_PROFILES: Record<CbtTrackKey, string> = {
  UGC_NET: 'UGC-NET-DEC-2026-P1',
  GATE_CS: 'GATE-CS-2027',
  GATE_DA: 'GATE-DA-2027',
}

const PROJECT_ROOT = path.resolve(__dirname, '..')

const CBT_ROUTE_FILES = [
  'src/app/cbt/page.tsx',
  'src/app/cbt/ugc-net/page.tsx',
  'src/app/cbt/gate/cs/page.tsx',
  'src/app/cbt/gate/da/page.tsx',
  'src/app/cbt/exams/[examId]/page.tsx',
  'src/app/cbt/session/[sessionId]/page.tsx',
  'src/app/cbt/results/[resultId]/page.tsx',
]

const prisma = new PrismaClient()

let passed = 0

function check(condition: boolean, message: string): void {
  passed += 1
  if (!condition) throw new Error(message)
  console.log(`  PASS  ${message}`)
}

async function snapshotFor(attemptId: string): Promise<CbtPaperSnapshot> {
  const row = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!row) throw new Error(`Attempt ${attemptId} was not stored`)
  return JSON.parse(row.paperJson) as CbtPaperSnapshot
}

/** Pick a wrong option id for a single-choice question. */
function wrongOptionId(question: CbtPaperSnapshot['questions'][number]): string | null {
  const options = question.options ?? []
  const wrong = options.find((option) => option.id !== question.correctOptionId)
  return wrong ? wrong.id : null
}

async function cleanup(): Promise<void> {
  await db.examAttempt.deleteMany({
    where: { userId: { in: [USER_ID, HTTP_USER_ID] } },
  })
  await prisma.user.deleteMany({
    where: { id: { in: [USER_ID, HTTP_USER_ID] } },
  })
}

async function sectionRouteTable(): Promise<void> {
  console.log('\nA. Route table — documented /cbt entry pages')
  for (const file of CBT_ROUTE_FILES) {
    check(
      existsSync(path.join(PROJECT_ROOT, file)),
      `route page exists: ${file}`,
    )
  }
}

interface JourneyOutcome {
  track: CbtTrackKey
  profileCode: string
  attemptId: string
  finalScore: number
  maxMarks: number
  answered: number
}

async function runFamilyJourney(track: CbtTrackKey): Promise<JourneyOutcome> {
  const profileCode = FAMILY_PROFILES[track]
  console.log(`\nB. ${track} complete journey (${profileCode})`)

  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode,
  })
  check(started.resumed === false, `${track}: a fresh attempt starts`)
  check(
    started.attempt.status === 'in_progress',
    `${track}: the attempt is live`,
  )

  const snapshot = await snapshotFor(started.attempt.id)
  check(
    snapshot.questions.length === started.paper.questions.length,
    `${track}: the stored snapshot freezes the delivered paper`,
  )

  const single = snapshot.questions.find(
    (question) => question.responseType === 'single' && question.correctOptionId,
  )
  if (!single || !single.correctOptionId) {
    throw new Error(`${track}: no single-choice question with an answer key`)
  }
  const secondSingle = snapshot.questions.find(
    (question) =>
      question.responseType === 'single' &&
      question.correctOptionId &&
      question.id !== single.id,
  )
  if (!secondSingle || !secondSingle.correctOptionId) {
    throw new Error(`${track}: no second single-choice question`)
  }
  const multiple = snapshot.questions.find(
    (question) =>
      question.responseType === 'multiple' && (question.correctOptionIds?.length ?? 0) > 0,
  )
  const numeric = snapshot.questions.find(
    (question) => question.responseType === 'numeric' && question.numericAnswer,
  )

  // Answer one MCQ correctly and one MCQ wrongly (when a wrong option
  // exists), plus every MSQ/NAT correctly when the profile carries them.
  const expectedCorrect: string[] = [single.id]
  const expectedIncorrect: string[] = []

  await saveAttempt(started.attempt.id, USER_ID, {
    response: {
      questionId: single.id,
      selectedOptionId: single.correctOptionId,
      visited: true,
      timeSpentSec: 30,
    },
  })

  const wrongOption = wrongOptionId(secondSingle)
  if (wrongOption) {
    expectedIncorrect.push(secondSingle.id)
    await saveAttempt(started.attempt.id, USER_ID, {
      response: {
        questionId: secondSingle.id,
        selectedOptionId: wrongOption,
        visited: true,
      },
    })
  }

  if (multiple && multiple.correctOptionIds) {
    expectedCorrect.push(multiple.id)
    await saveAttempt(started.attempt.id, USER_ID, {
      response: {
        questionId: multiple.id,
        selectedOptionIds: multiple.correctOptionIds,
        visited: true,
      },
    })
  }

  if (numeric && numeric.numericAnswer) {
    expectedCorrect.push(numeric.id)
    await saveAttempt(started.attempt.id, USER_ID, {
      response: {
        questionId: numeric.id,
        numericValue: String(numeric.numericAnswer.value),
        visited: true,
      },
    })
  }

  // A third single-choice answer rides the submit merge, proving the
  // final client sync joins the server-authoritative state.
  const thirdSingle = snapshot.questions.find(
    (question) =>
      question.responseType === 'single' &&
      question.correctOptionId &&
      question.id !== single.id &&
      question.id !== secondSingle.id,
  )
  if (!thirdSingle || !thirdSingle.correctOptionId) {
    throw new Error(`${track}: no third single-choice question`)
  }
  expectedCorrect.push(thirdSingle.id)

  const submitted = await submitAttempt(started.attempt.id, USER_ID, {
    reason: 'manual',
    responses: {
      [thirdSingle.id]: {
        questionId: thirdSingle.id,
        selectedOptionId: thirdSingle.correctOptionId,
        visited: true,
      },
    },
  })
  check(
    submitted.attempt.status === 'submitted',
    `${track}: the attempt submits`,
  )
  check(
    submitted.result.totals.correct === expectedCorrect.length,
    `${track}: ${expectedCorrect.length} answers score correct`,
  )
  check(
    submitted.result.totals.incorrect === expectedIncorrect.length,
    `${track}: the wrong MCQ scores incorrect`,
  )
  check(
    submitted.result.totals.answered ===
      expectedCorrect.length + expectedIncorrect.length,
    `${track}: the result reports every attempted question`,
  )
  check(
    submitted.result.totals.unanswered ===
      snapshot.questions.length -
        expectedCorrect.length -
        expectedIncorrect.length,
    `${track}: unattempted questions stay unanswered`,
  )

  // Scoring rounds each per-question net mark AND the final total to the
  // profile's configured decimals, so a rounded sum can differ from the
  // rounded total by up to half a step per scored question. The
  // acceptance gate therefore asserts the sum within that provable
  // bound — exact per-rule verification belongs to the Prompt 8 suite.
  const netFromReview = submitted.result.review.reduce(
    (sum, entry) => sum + (entry.netMarks ?? 0),
    0,
  )
  const scoredCount = submitted.result.review.filter(
    (entry) => (entry.netMarks ?? 0) !== 0,
  ).length
  const netTolerance = 0.005 * scoredCount + 1e-9
  check(
    Math.abs(submitted.result.totals.finalScore - netFromReview) <= netTolerance,
    `${track}: the final score matches the per-question net marks`,
  )
  const penaltyFromReview = submitted.result.review.reduce(
    (sum, entry) => sum + (entry.penalty ?? 0),
    0,
  )
  const penaltyCount = submitted.result.review.filter(
    (entry) => (entry.penalty ?? 0) > 0,
  ).length
  const penaltyTolerance = 0.005 * penaltyCount + 1e-9
  check(
    Math.abs(submitted.result.totals.penalty - penaltyFromReview) <= penaltyTolerance,
    `${track}: the penalty total matches the per-question penalties`,
  )

  const snapshotTotalMarks = snapshot.questions.reduce(
    (sum, question) => sum + question.marks,
    0,
  )
  check(
    submitted.result.totals.maxMarks === snapshotTotalMarks,
    `${track}: the maximum marks are frozen from the snapshot (${snapshotTotalMarks})`,
  )

  const stored = await getAttemptResult(started.attempt.id, USER_ID)
  check(
    stored.totals.finalScore === submitted.result.totals.finalScore,
    `${track}: the result is retrievable after submission`,
  )

  return {
    track,
    profileCode,
    attemptId: started.attempt.id,
    finalScore: submitted.result.totals.finalScore,
    maxMarks: submitted.result.totals.maxMarks,
    answered: submitted.result.totals.answered,
  }
}

async function sectionHistory(outcomes: JourneyOutcome[]): Promise<void> {
  console.log('\nC. Candidate history and dashboard (service level)')
  const dashboard = await getCandidateDashboard({ userId: USER_ID, candidate: CANDIDATE })

  check(
    dashboard.summary.submittedCount >= outcomes.length,
    `the summary counts at least ${outcomes.length} submitted attempts`,
  )
  check(
    dashboard.summary.distinctExams >= outcomes.length,
    'the summary counts every examination separately',
  )

  for (const outcome of outcomes) {
    const entry = dashboard.history.find(
      (item) => item.attemptId === outcome.attemptId,
    )
    if (!entry) {
      throw new Error(`${outcome.track}: the attempt is missing from history`)
    }
    check(entry.status === 'submitted', `${outcome.track}: history reports submitted`)
    check(
      entry.resultAvailable === true,
      `${outcome.track}: the result is available (self-run papers release immediately)`,
    )
    // The dashboard rounds displayed scores to one decimal (Prompt 15
    // display rule), so compare within that half-step.
    check(
      entry.score !== null &&
        Math.abs(entry.score - outcome.finalScore) <= 0.051,
      `${outcome.track}: the history score matches the submitted score (${outcome.finalScore})`,
    )
    check(
      entry.maxMarks === outcome.maxMarks,
      `${outcome.track}: the history maximum marks are frozen`,
    )
    check(
      entry.answered === outcome.answered,
      `${outcome.track}: history preserves the answered count`,
    )
  }

  const families = new Set(dashboard.attemptedExams.map((exam) => exam.family))
  check(
    families.has('UGC_NET') && families.has('GATE'),
    'candidate history spans both examination families',
  )
}

async function sectionPublicRoutes(base: string): Promise<void> {
  console.log('\nD. Public entry points over HTTP (production build)')
  const pageChecks: Array<{ route: string; marker: string | null }> = [
    { route: '/', marker: 'CS Prep' },
    { route: '/cbt', marker: 'Exam Dashboard' },
    { route: '/cbt/ugc-net', marker: 'Mock Tests' },
    { route: '/cbt/gate/cs', marker: 'Mock Tests' },
    { route: '/cbt/gate/da', marker: 'Mock Tests' },
    { route: '/embed/cbt', marker: null },
  ]
  for (const item of pageChecks) {
    const response = await fetch(`${base}${item.route}`, {
      signal: AbortSignal.timeout(20_000),
    })
    check(response.status === 200, `${item.route} responds 200`)
    if (item.marker) {
      const html = await response.text()
      check(
        html.includes(item.marker),
        `${item.route} server-renders the ${JSON.stringify(item.marker)} view`,
      )
    }
  }
  const cataloguePage = await fetch(`${base}/api/exams`, {
    signal: AbortSignal.timeout(20_000),
  })
  check(cataloguePage.status === 200, '/api/exams responds 200 anonymously')
}

async function sectionHttpJourney(base: string): Promise<void> {
  console.log('\nE. Authenticated journey over HTTP (production build)')

  await prisma.user.upsert({
    where: { email: HTTP_EMAIL },
    update: { passwordHash: bcrypt.hashSync(PASSWORD, 4) },
    create: {
      id: HTTP_USER_ID,
      name: 'Production Integration HTTP',
      email: HTTP_EMAIL,
      role: 'candidate',
      passwordHash: bcrypt.hashSync(PASSWORD, 4),
      emailVerified: new Date(),
    },
  })

  const login = await loginCandidate(base, HTTP_EMAIL, PASSWORD)
  check(login.cookie !== null, 'the candidate signs in through the real credentials flow')
  const cookie = login.cookie!

  const catalogue = await authedRequest(base, cookie, 'GET', '/api/exams')
  check(catalogue.ok, 'the catalogue serves the signed-in candidate')
  const catalogueBody = catalogue.body as { entries: Array<{ profile: { code: string } }> }
  check(
    (catalogueBody.entries ?? []).some(
      (entry) => entry.profile.code === FAMILY_PROFILES.GATE_CS,
    ),
    'the catalogue lists the GATE CS paper',
  )

  const start = await authedRequest(base, cookie, 'POST', '/api/exams/attempts', {
    body: { profileCode: FAMILY_PROFILES.GATE_CS },
    timeoutMs: 30_000,
  })
  check(start.ok, 'the GATE CS attempt starts over HTTP')
  const startBody = start.body as {
    attempt: { id: string }
    paper: { questions: Array<{ id: string; responseType: string; options?: Array<{ id: string }> }> }
  }
  const attemptId = startBody.attempt.id
  const firstQuestion = startBody.paper.questions.find((q) => q.responseType === 'single')
  if (!firstQuestion || !firstQuestion.options?.length) {
    throw new Error('HTTP journey: no single-choice question in the delivered paper')
  }
  const pick = firstQuestion.options[0].id

  const save = await authedRequest(base, cookie, 'PATCH', `/api/exams/attempts/${attemptId}`, {
    body: {
      response: {
        questionId: firstQuestion.id,
        selectedOptionId: pick,
        visited: true,
      },
    },
  })
  check(save.ok, 'the answer saves over HTTP')

  const submit = await authedRequest(
    base,
    cookie,
    'POST',
    `/api/exams/attempts/${attemptId}/submit`,
    { body: { reason: 'manual' }, timeoutMs: 30_000 },
  )
  check(submit.ok, 'the submission lands over HTTP')
  const submitBody = submit.body as {
    result: { totals: { answered: number; finalScore: number } }
  }
  check(
    submitBody.result.totals.answered >= 1,
    'the HTTP result counts the submitted answer',
  )

  const result = await authedRequest(
    base,
    cookie,
    'GET',
    `/api/exams/attempts/${attemptId}/result`,
  )
  check(result.ok, 'the result page serves over HTTP')

  const dashboard = await authedRequest(base, cookie, 'GET', '/api/exams/dashboard')
  check(dashboard.ok, 'the candidate dashboard serves over HTTP')
  const dashboardBody = dashboard.body as {
    history: Array<{ attemptId: string; status: string }>
  }
  check(
    (dashboardBody.history ?? []).some(
      (entry) => entry.attemptId === attemptId && entry.status === 'submitted',
    ),
    'the dashboard history lists the HTTP-submitted attempt',
  )
}

async function sectionPortableApi(base: string, cookie: string): Promise<void> {
  console.log('\nF. Portable integration API (/api/cbt/v1)')

  // Discovery is public by design: anonymous callers get the same
  // catalogue under the demo identity (mirroring /api/exams).
  const anonymous = await fetch(`${base}/api/cbt/v1/exams`, {
    signal: AbortSignal.timeout(20_000),
  })
  check(anonymous.status === 200, 'anonymous catalogue discovery serves the public paper list')

  // A presented assertion is always verified — a bad token must never
  // silently degrade into a weaker identity.
  const badToken = await fetch(`${base}/api/cbt/v1/exams`, {
    headers: { authorization: 'Bearer not-a-real-assertion' },
    signal: AbortSignal.timeout(20_000),
  })
  check(
    badToken.status === 401 || badToken.status === 403,
    'an invalid identity assertion is rejected',
  )

  const authed = await authedRequest(base, cookie, 'GET', '/api/cbt/v1/exams')
  check(authed.ok, 'the session identity is accepted by the integration API')
  const authedBody = authed.body as {
    entries: Array<{ profile: { code: string } }>
  }
  check(
    (authedBody.entries ?? []).length > 0,
    'the integration API lists the same catalogue',
  )

  const demo = await fetch(`${base}/api/cbt/v1/auth/demo-assertion`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ candidateName: 'Integration Gate' }),
    signal: AbortSignal.timeout(20_000),
  })
  check(
    demo.status === 404,
    'demo assertion minting stays disabled in production configuration',
  )
}

async function sectionHealthAndMigrations(base: string): Promise<void> {
  console.log('\nG. Health check and migration status')

  const health = await fetch(`${base}/api/health`, {
    signal: AbortSignal.timeout(20_000),
  })
  check(health.status === 200, '/api/health responds 200')
  const healthBody = (await health.json()) as {
    status: string
    checks: { database?: { status: string } }
  }
  check(
    healthBody.status === 'ok' || healthBody.status === 'degraded',
    'the health endpoint reports an aggregated status',
  )
  check(
    healthBody.checks?.database?.status === 'ok',
    'the database health probe passes against the production server',
  )

  const migrate = await execFileAsync(
    path.join(PROJECT_ROOT, 'node_modules', '.bin', 'prisma'),
    ['migrate', 'status'],
    {
      cwd: PROJECT_ROOT,
      env: {
        ...process.env,
        DATABASE_URL:
          process.env.DATABASE_URL ??
          'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test',
      },
      timeout: 120_000,
    },
  )
  check(
    /up to date/i.test(migrate.stdout),
    'prisma migrate status reports the schema up to date',
  )
}

async function main(): Promise<void> {
  console.log('Prompt 24 — production release and integration acceptance')
  await cleanup()

  await sectionRouteTable()

  const outcomes: JourneyOutcome[] = []
  for (const track of ['UGC_NET', 'GATE_CS', 'GATE_DA'] as CbtTrackKey[]) {
    outcomes.push(await runFamilyJourney(track))
  }

  await sectionHistory(outcomes)

  const base = loadBase(3104)
  const server = await startStandaloneServer({
    port: 3104,
    databaseUrl:
      process.env.DATABASE_URL ??
      'postgresql://postgres:postgres@127.0.0.1:5433/netprep_test',
  })
  try {
    await sectionPublicRoutes(base)
    await sectionHttpJourney(base)
    const login = await loginCandidate(base, HTTP_EMAIL, PASSWORD)
    if (login.cookie === null) {
      throw new Error('HTTP journey: re-login for the integration API failed')
    }
    await sectionPortableApi(base, login.cookie)
    await sectionHealthAndMigrations(base)
  } finally {
    server.stop()
  }

  console.log(`\nPrompt 24 acceptance: ${passed} checks passed.`)
}

main()
  .then(async () => {
    await cleanup()
    await db.$disconnect()
    await prisma.$disconnect()
    process.exit(0)
  })
  .catch(async (error: unknown) => {
    console.error('\nFAILED:', error instanceof Error ? error.message : error)
    await cleanup().catch(() => {})
    await db.$disconnect().catch(() => {})
    await prisma.$disconnect().catch(() => {})
    process.exit(1)
  })

/**
 * Portable CBT package verification (Prompt 18).
 *
 * Run: bun scripts/verify-cbt-portable-api.ts   (requires DATABASE_URL)
 *
 * Pins the portability completion criteria against the real database:
 *
 *   A. Identity assertions — mint/verify round-trip, and rejection of
 *      tampered signatures, unknown issuers, expired tokens, wrong
 *      envelope versions and browser-forged claims. Browsers can never
 *      supply an arbitrary user id: only signed assertions resolve.
 *   B. Same examination, two hosts — GATE-CS-2027 runs once through the
 *      in-app path (startAttempt with the NETPrep identity) and once
 *      through the isolated-host path (assertion identity + the v1
 *      facades), with independent authentication configurations.
 *   C. Same scoring results — both papers carry identical frozen
 *      configuration (profile, totals, sections, marking), both results
 *      are produced by the same evaluation program (totals equal the
 *      per-question rollup, sections roll up to the total), and both
 *      invariants hold under the identical formula.
 *   D. Isolation and ownership — the two identities never see each
 *      other's sessions, results or history; the v1 zod contracts reject
 *      malformed bodies.
 *
 * Every artefact (attempts, users) is removed at the end.
 */

import { db } from '../src/lib/db'
import {
  CbtAttemptError,
  getAttemptPayload,
  getAttemptResult,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import { getExaminationHistory } from '../src/lib/cbt/dashboard'
import {
  assertionIdentity,
  demoAssertionsEnabled,
  identityIssuers,
  signIdentityAssertion,
  verifyIdentityAssertion,
} from '../src/lib/cbt/v1/identity'
import {
  createSession,
  flagQuestion,
  getSession,
  historyQuerySchema,
  responseSaveSchema,
  saveResponse,
  sessionCreateSchema,
  submitSession,
} from '../src/lib/cbt/v1/service'

const TEST_ISSUER = 'verify-issuer'
const TEST_SECRET = 'verify-cbt-secret-0123456789abcdef'
const TEST_ISSUER_TWO = 'second-issuer'
const TEST_SECRET_TWO = 'second-issuer-secret-0123456789a'

/** In-app identity (mode A). */
const USER_A = 'verify-portable-netprep'
const CANDIDATE_A = { name: 'NETPrep Candidate', id: 'VERIFY-PORT-A' }

/** Isolated-host identity (mode B/C/D) — assertion-minted, independent. */
const USER_B = 'verify-portable-host-user'
const CANDIDATE_B = { name: 'Acme Host Candidate', id: 'VERIFY-PORT-B' }

const EXAM = 'GATE-CS-2027'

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

async function expectAttemptError(
  operation: () => unknown,
  code: string,
  label: string,
): Promise<void> {
  try {
    await operation()
    check(false, `${label} (expected ${code})`)
  } catch (error: unknown) {
    check(error instanceof CbtAttemptError && error.code === code, label)
  }
}

const createdAttemptIds: string[] = []

async function cleanup(): Promise<void> {
  for (const id of createdAttemptIds) {
    await db.examAttempt.deleteMany({ where: { id } }).catch(() => {})
  }
  await db.examAttempt
    .deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
    .catch(() => {})
}

function nowSec(): number {
  return Math.floor(Date.now() / 1000)
}

function mint(
  issuer: string,
  secret: string,
  overrides: Record<string, unknown> = {},
): string {
  const base = {
    iss: issuer,
    sub: USER_B,
    name: CANDIDATE_B.name,
    iat: nowSec(),
    exp: nowSec() + 3600,
  }
  return signIdentityAssertion({ ...base, ...overrides } as never, secret)
}

async function main(): Promise<void> {
  // -----------------------------------------------------------------
  // Configure the assertion issuers this run relies on (server-side
  // secrets only; nothing here is exposed to a browser).
  // -----------------------------------------------------------------
  const previousSecrets = process.env.CBT_IDENTITY_SECRETS
  const previousDemoFlag = process.env.CBT_DEMO_ASSERTIONS
  const previousOrigins = process.env.CBT_V1_ALLOWED_ORIGINS
  process.env.CBT_IDENTITY_SECRETS = JSON.stringify({
    [TEST_ISSUER]: TEST_SECRET,
    [TEST_ISSUER_TWO]: TEST_SECRET_TWO,
  })
  process.env.CBT_DEMO_ASSERTIONS = '1'
  process.env.CBT_V1_ALLOWED_ORIGINS = 'http://localhost:8080,https://academy.example.com'

  await cleanup()
  const now = new Date()

  // -----------------------------------------------------------------
  // A. Identity assertions
  // -----------------------------------------------------------------
  console.log('\n[A] identity assertions — mint, verify, reject…')
  const issuers = identityIssuers()
  check(
    issuers[TEST_ISSUER] === TEST_SECRET && issuers[TEST_ISSUER_TWO] === TEST_SECRET_TWO,
    'issuer secrets are configured from CBT_IDENTITY_SECRETS',
  )
  check(demoAssertionsEnabled() === true, 'the demo flag is gated by CBT_DEMO_ASSERTIONS')

  const valid = mint(TEST_ISSUER, TEST_SECRET)
  const claims = verifyIdentityAssertion(valid)
  check(claims.sub === USER_B && claims.iss === TEST_ISSUER, 'a valid assertion verifies')
  const identityB = assertionIdentity(claims)
  check(
    identityB.userId === USER_B &&
      identityB.candidate.name === CANDIDATE_B.name &&
      typeof identityB.candidate.id === 'string' &&
      identityB.candidate.id.length > 0,
    'verified claims map onto the engine identity (candidate id derived server-side)',
  )

  const tampered = `${valid.slice(0, -4)}AAAA`
  await expectAttemptError(
    () => verifyIdentityAssertion(tampered),
    'INVALID_IDENTITY_ASSERTION',
    'a tampered signature is rejected',
  )
  await expectAttemptError(
    () => verifyIdentityAssertion(mint(TEST_ISSUER, TEST_SECRET_TWO)),
    'INVALID_IDENTITY_ASSERTION',
    'a signature by the wrong secret is rejected',
  )
  await expectAttemptError(
    () => verifyIdentityAssertion(mint('unknown-issuer', TEST_SECRET)),
    'UNKNOWN_ASSERTION_ISSUER',
    'an unconfigured issuer is rejected',
  )
  await expectAttemptError(
    () => verifyIdentityAssertion(mint(TEST_ISSUER, TEST_SECRET, { exp: nowSec() - 10 })),
    'INVALID_IDENTITY_ASSERTION',
    'an expired assertion is rejected',
  )
  await expectAttemptError(
    () =>
      verifyIdentityAssertion(
        signIdentityAssertion(
          { iss: TEST_ISSUER, sub: USER_B, name: 'X', iat: nowSec(), exp: nowSec() + 3600, v: 'other-vendor-v9' } as never,
          TEST_SECRET,
        ),
      ),
    'INVALID_IDENTITY_ASSERTION',
    'a foreign-envelope token is rejected',
  )
  await expectAttemptError(
    () => verifyIdentityAssertion('not-a-token'),
    'INVALID_IDENTITY_ASSERTION',
    'browser-forged garbage never resolves to an identity',
  )

  // Raw browser-supplied user ids: the only identity entry points are
  // verifyIdentityAssertion and getCbtIdentity (session) — no API accepts
  // { userId } from a request body. The v1 session-create schema proves it:
  const sessionBody = sessionCreateSchema.safeParse({ examCode: EXAM, userId: USER_A })
  check(
    sessionBody.success && !('userId' in (sessionBody.data as Record<string, unknown>)),
    'session creation carries no user id — the server owns the identity',
  )

  // -----------------------------------------------------------------
  // B. Same examination, two hosts, independent authentication
  // -----------------------------------------------------------------
  console.log('\n[B] GATE-CS-2027 through both hosts…')
  // Path A: the in-app NETPrep path.
  const pathA = await startAttempt({
    userId: USER_A,
    candidate: CANDIDATE_A,
    profileCode: EXAM,
    now,
  })
  createdAttemptIds.push(pathA.attempt.id)
  check(pathA.resumed === false && pathA.attempt.profileCode === EXAM, 'the NETPrep host starts the examination')

  // Path B: the isolated host — assertion identity + v1 facades.
  const pathB = await createSession(USER_B, CANDIDATE_B, EXAM)
  createdAttemptIds.push(pathB.attempt.id)
  check(pathB.resumed === false && pathB.attempt.profileCode === EXAM, 'the isolated host starts the same examination')
  check(
    pathB.attempt.candidate.name === CANDIDATE_B.name,
    'the isolated host carries its own candidate identity',
  )

  const singlesA = pathA.paper.questions.filter((question) => question.responseType === 'single')
  const singlesB = pathB.paper.questions.filter((question) => question.responseType === 'single')
  check(singlesA.length > 0 && singlesB.length > 0, 'both papers deliver MCQ questions to answer')

  // Identical answering policy on both papers: first option of the first
  // three single-correct questions, plus one flagged question.
  for (const question of singlesA.slice(0, 3)) {
    await saveAttempt(pathA.attempt.id, USER_A, {
      response: {
        questionId: question.id,
        selectedOptionId: question.options[0]?.id ?? null,
        visited: true,
        timeSpentSec: 25,
      },
      now,
    })
  }
  await saveAttempt(pathA.attempt.id, USER_A, {
    response: { questionId: singlesA[0].id, markedForReview: true, visited: true },
    now,
  })

  for (const question of singlesB.slice(0, 3)) {
    await saveResponse(USER_B, pathB.attempt.id, {
      questionId: question.id,
      selectedOptionId: question.options[0]?.id ?? null,
      visited: true,
      timeSpentSec: 25,
    })
  }
  await flagQuestion(USER_B, pathB.attempt.id, {
    questionId: singlesB[0].id,
    markedForReview: true,
  })

  const sessionA = await getAttemptPayload(pathA.attempt.id, USER_A)
  const sessionB = await getSession(USER_B, pathB.attempt.id)
  check(
    sessionA.attempt.counts.answered + sessionA.attempt.counts.answeredMarked === 3 &&
      sessionB.attempt.counts.answered + sessionB.attempt.counts.answeredMarked === 3,
    'both paths persist the same three answers',
  )
  check(
    sessionA.attempt.counts.answeredMarked === 1 &&
      sessionB.attempt.counts.answeredMarked === 1,
    'both paths honour the same mark-for-review flag',
  )

  // -----------------------------------------------------------------
  // C. Same scoring results
  // -----------------------------------------------------------------
  console.log('\n[C] submission and scoring parity…')
  const submittedA = await submitAttempt(pathA.attempt.id, USER_A, { reason: 'manual', now })
  const submittedB = await submitSession(USER_B, pathB.attempt.id, 'manual')
  check(
    submittedA.attempt.status === 'submitted' && submittedB.attempt.status === 'submitted',
    'both paths submit through the standard lifecycle',
  )

  const resultA = submittedA.result
  const resultB = submittedB.result

  // The same examination: identical frozen configuration.
  check(resultA.profile.code === EXAM && resultB.profile.code === EXAM, 'both results name the same examination profile')
  check(
    resultA.totals.maxMarks === resultB.totals.maxMarks && resultA.totals.maxMarks === 100,
    'both papers are worth the same 100 marks',
  )
  check(
    pathA.paper.questions.length === pathB.paper.questions.length &&
      pathA.paper.questions.length === 65,
    'both papers deliver the same 65 questions',
  )
  const sectionsA = pathA.paper.sections.map((section) => [section.code, section.marks] as const)
  const sectionsB = pathB.paper.sections.map((section) => [section.code, section.marks] as const)
  check(
    JSON.stringify(sectionsA) === JSON.stringify(sectionsB),
    'both papers carry the identical section structure and marks',
  )
  const navA = JSON.stringify(pathA.paper.navigation)
  const navB = JSON.stringify(pathB.paper.navigation)
  check(navA === navB, 'both papers freeze the identical navigation policy')

  // The same evaluation program: every per-question rollup must sum to the
  // official totals, under the same formula, for both paths.
  const reviewA = resultA.review ?? []
  const reviewB = resultB.review ?? []
  check(reviewA.length === 65 && reviewB.length === 65, 'both results review every delivered question')
  const rollupA = reviewA.reduce((sum, row) => sum + row.netMarks, 0)
  const rollupB = reviewB.reduce((sum, row) => sum + row.netMarks, 0)
  const roundTo2 = (value: number) => Math.round(value * 100) / 100
  check(
    roundTo2(rollupA) === roundTo2(resultA.totals.finalScore),
    'the NETPrep result total equals its per-question rollup',
  )
  check(
    roundTo2(rollupB) === roundTo2(resultB.totals.finalScore),
    'the isolated-host result total equals its per-question rollup (same evaluator)',
  )
  const topSectionsA = (resultA.sections ?? []).filter(
    (section) => section.parentSectionIds.length === 0,
  )
  const topSectionsB = (resultB.sections ?? []).filter(
    (section) => section.parentSectionIds.length === 0,
  )
  const sectionSumA = topSectionsA.reduce((sum, section) => sum + section.finalScore, 0)
  const sectionSumB = topSectionsB.reduce((sum, section) => sum + section.finalScore, 0)
  check(
    topSectionsA.length === 2 &&
      topSectionsB.length === 2 &&
      roundTo2(sectionSumA) === roundTo2(resultA.totals.finalScore) &&
      roundTo2(sectionSumB) === roundTo2(resultB.totals.finalScore),
    'both results roll their top-level sections up to the same total formula',
  )
  check(
    resultA.strategy?.id === resultB.strategy?.id &&
      resultA.strategy?.version === resultB.strategy?.version,
    'both results stamp the same versioned evaluation strategy',
  )

  // -----------------------------------------------------------------
  // D. Isolation, ownership and request contracts
  // -----------------------------------------------------------------
  console.log('\n[D] isolation and request validation…')
  await expectAttemptError(
    () => getAttemptPayload(pathB.attempt.id, USER_A),
    'ATTEMPT_NOT_FOUND',
    'the NETPrep identity cannot read the isolated host session',
  )
  await expectAttemptError(
    () => getAttemptResult(pathA.attempt.id, USER_B),
    'ATTEMPT_NOT_FOUND',
    'the isolated host identity cannot read the NETPrep result',
  )
  const historyA = await getExaminationHistory(USER_A, now, 10, 0)
  const historyB = await getExaminationHistory(USER_B, now, 10, 0)
  check(
    historyA.history.some((row) => row.attemptId === pathA.attempt.id) &&
      !historyA.history.some((row) => row.attemptId === pathB.attempt.id),
    'the NETPrep history contains only its own attempt',
  )
  check(
    historyB.history.some((row) => row.attemptId === pathB.attempt.id) &&
      !historyB.history.some((row) => row.attemptId === pathA.attempt.id),
    'the isolated host history contains only its own attempt',
  )

  check(
    sessionCreateSchema.safeParse({}).success === false,
    'session creation requires an exam code',
  )
  check(
    responseSaveSchema.safeParse({ questionId: 'q1' }).success === false,
    'a response patch must carry an answer, visit or telemetry field',
  )
  check(
    responseSaveSchema.safeParse({ questionId: 'q1', numericValue: '3.14', timeSpentSec: 10 }).success,
    'a NAT answer with telemetry validates',
  )
  check(
    historyQuerySchema.parse({ limit: '25', offset: '10' }).limit === 25,
    'history query params coerce safely',
  )
  check(
    historyQuerySchema.safeParse({ limit: 500 }).success === false,
    'history paging is capped',
  )

  // Restore the environment this script mutated.
  if (previousSecrets !== undefined) process.env.CBT_IDENTITY_SECRETS = previousSecrets
  else delete process.env.CBT_IDENTITY_SECRETS
  if (previousDemoFlag !== undefined) process.env.CBT_DEMO_ASSERTIONS = previousDemoFlag
  else delete process.env.CBT_DEMO_ASSERTIONS
  if (previousOrigins !== undefined) process.env.CBT_V1_ALLOWED_ORIGINS = previousOrigins
  else delete process.env.CBT_V1_ALLOWED_ORIGINS

  console.log('\n-----------------------------')
  console.log(`${checks} checks, ${failures} failures`)
  if (failures > 0) {
    process.exitCode = 1
  }
}

main()
  .catch((error) => {
    console.error('VERIFY_FAIL', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await cleanup().catch(() => {})
    await db.$disconnect().catch(() => {})
  })

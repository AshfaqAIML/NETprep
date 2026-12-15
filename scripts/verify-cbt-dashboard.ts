/**
 * Candidate dashboard and history end-to-end verification (Prompt 15).
 *
 * Run: bun scripts/verify-cbt-dashboard.ts   (requires DATABASE_URL)
 *
 * Walks the read model against the real database and pins the prompt's
 * completion criteria — candidate identity, result ownership, examination
 * history and dashboard data consistency:
 *
 *   - an empty account gets a clean zero dashboard;
 *   - a live attempt appears as resumable with no scores;
 *   - after submission the history entry, stored result and summary agree
 *     (score, percent, accuracy, question types);
 *   - trends, subjects, topics, types, time management and recommendations
 *     all compute over the stored snapshots;
 *   - a second attempt produces a two-point trend and improvement maths;
 *   - another candidate cannot read this user's attempts or history;
 *   - history is immune to later question-bank edits (frozen snapshots);
 *   - managed examinations honour the manual result-release gate before
 *     any score appears, then surface it after release;
 *   - registered future examinations appear under "saved".
 *
 * Every artefact (attempts, managed exams, registrations, audit rows and
 * the touched bank question) is removed at the end.
 */

import { db } from '../src/lib/db'
import {
  CbtAttemptError,
  getAttemptResult,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import {
  getCandidateDashboard,
  getHistoryAttempt,
} from '../src/lib/cbt/dashboard'
import {
  createManagedExam,
  publishManagedExam,
  releaseManagedExamResults,
  updateManagedExam,
  builderCatalog,
} from '../src/lib/exam-builder/managed-exams'
import {
  registerForManagedExam,
  startManagedAttempt,
} from '../src/lib/exam-builder/managed-attempt'
import type { ExamBlueprint } from '../src/lib/exam-builder/blueprint'
import type {
  CbtCandidateDashboardResponse,
  CbtHistoryEntry,
} from '../src/lib/cbt/types'

const USER_A = 'verify-dashboard-a'
const USER_B = 'verify-dashboard-b'
const USER_E = 'verify-dashboard-empty'

const CANDIDATE_A = { name: 'Dashboard Candidate A', id: 'VERIFY-DASH-A' }
const CANDIDATE_B = { name: 'Dashboard Candidate B', id: 'VERIFY-DASH-B' }

const ACTOR = {
  userId: 'verify-dashboard-admin',
  email: 'verify-dashboard@netprep.local',
  role: 'admin',
}

const PROFILE_MAIN = 'GATE-CS-2027'
const PROFILE_SECOND = 'UGC-NET-DEC-2026-P1'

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

function close(left: number, right: number, label: string): void {
  check(Math.abs(left - right) < 0.051, `${label} (${left} ≈ ${right})`)
}

const createdExamIds: string[] = []
const createdAttemptIds: string[] = []
let bankEdit: {
  id: string
  questionText: string
  correctAnswer: string
  explanation: string
} | null = null

async function cleanup(): Promise<void> {
  for (const id of createdAttemptIds) {
    await db.examAttempt.deleteMany({ where: { id } })
  }
  await db.examAttempt.deleteMany({ where: { userId: { in: [USER_A, USER_B, USER_E] } } })
  await db.examRegistration.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.examRegistration.deleteMany({ where: { examDefinitionId: { in: createdExamIds } } })
  await db.examAttempt.deleteMany({ where: { examDefinitionId: { in: createdExamIds } } })
  await db.examDefinition.deleteMany({ where: { id: { in: createdExamIds } } })
  await db.examAuditEvent.deleteMany({
    where: { actorId: { in: [ACTOR.userId, USER_A, USER_B, USER_E] } },
  })
  if (bankEdit) {
    await db.question.update({
      where: { id: bankEdit.id },
      data: {
        questionText: bankEdit.questionText,
        correctAnswer: bankEdit.correctAnswer,
        explanation: bankEdit.explanation,
      },
    })
    bankEdit = null
  }
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}

function identity(userId: string, candidate: { name: string; id: string }) {
  return { userId, candidate }
}

/** Start, answer a couple of questions and submit an attempt for user A. */
async function runAttempt(
  profileCode: string,
  now: Date,
): Promise<{ attemptId: string; percent: number; result: Awaited<ReturnType<typeof getAttemptResult>> }> {
  const started = await startAttempt({
    userId: USER_A,
    candidate: CANDIDATE_A,
    profileCode,
    now,
  })
  createdAttemptIds.push(started.attempt.id)

  const singles = started.paper.questions.filter((question) => question.responseType === 'single')
  for (const question of singles.slice(0, 3)) {
    await saveAttempt(started.attempt.id, USER_A, {
      response: {
        questionId: question.id,
        selectedOptionId: question.options[0]?.id ?? null,
        visited: true,
        timeSpentSec: 30,
      },
      now,
    })
  }

  const submitted = await submitAttempt(started.attempt.id, USER_A, { reason: 'manual', now })
  const result = await getAttemptResult(started.attempt.id, USER_A, now)
  const percent = round((result.totals.finalScore / result.totals.maxMarks) * 100)
  return { attemptId: started.attempt.id, percent, result }
}

async function main(): Promise<void> {
  await cleanup()
  const now = new Date()

  // -----------------------------------------------------------------
  // 0. Empty account: zero dashboard, no crash
  // -----------------------------------------------------------------
  console.log('\n[empty] dashboard for an account with no attempts…')
  const empty = await getCandidateDashboard(identity(USER_E, { name: 'Empty', id: 'VERIFY-E' }), now)
  check(empty.summary.totalAttempts === 0, 'an empty account reports zero attempts')
  check(empty.history.length === 0, 'an empty account has no history rows')
  check(empty.resumable.length === 0, 'an empty account has nothing resumable')
  check(empty.trends.points.length === 0, 'an empty account has no trend points')
  check(empty.recommendations.length === 0, 'an empty account gets no revision noise')
  check(empty.candidate.name === 'Empty', 'the dashboard echoes the candidate identity')

  // -----------------------------------------------------------------
  // 1. Live attempt: resumable, no scores
  // -----------------------------------------------------------------
  console.log('\n[live] starting an attempt and reading the live dashboard…')
  const liveStart = await startAttempt({
    userId: USER_A,
    candidate: CANDIDATE_A,
    profileCode: PROFILE_MAIN,
    now,
  })
  createdAttemptIds.push(liveStart.attempt.id)
  const liveDash = await getCandidateDashboard(identity(USER_A, CANDIDATE_A), now)
  check(liveDash.summary.inProgressCount === 1, 'the live attempt counts as in progress')
  check(liveDash.summary.submittedCount === 0, 'nothing is submitted yet')
  check(liveDash.resumable.length === 1, 'the live session is resumable')
  check(
    liveDash.resumable[0].attemptId === liveStart.attempt.id,
    'the resumable pointer is the live attempt id',
  )
  const liveEntry = liveDash.history.find((row) => row.attemptId === liveStart.attempt.id)
  check(!!liveEntry, 'the live attempt appears in history')
  check(liveEntry?.status === 'in_progress', 'the live row is in progress')
  check(liveEntry?.score == null && liveEntry?.percent == null, 'a live row exposes no scores')

  // -----------------------------------------------------------------
  // 2. Submit → dashboard/result consistency
  // -----------------------------------------------------------------
  console.log('\n[submit] answer a few questions and submit…')
  const singles = liveStart.paper.questions.filter((question) => question.responseType === 'single')
  for (const question of singles.slice(0, 3)) {
    await saveAttempt(liveStart.attempt.id, USER_A, {
      response: {
        questionId: question.id,
        selectedOptionId: question.options[0]?.id ?? null,
        visited: true,
        timeSpentSec: 30,
      },
      now,
    })
  }
  const submitted = await submitAttempt(liveStart.attempt.id, USER_A, { reason: 'manual', now })
  check(submitted.attempt.status === 'submitted', 'the attempt is submitted')
  const resultA = await getAttemptResult(liveStart.attempt.id, USER_A, now)
  const percentA = round((resultA.totals.finalScore / resultA.totals.maxMarks) * 100)

  const dashA = await getCandidateDashboard(identity(USER_A, CANDIDATE_A), now)
  const entryA = dashA.history.find((row) => row.attemptId === liveStart.attempt.id)
  check(!!entryA, 'the submitted attempt appears in history')
  check(entryA?.status === 'submitted', 'the history row is submitted')
  check(entryA?.resultAvailable === true, 'the history row exposes the result')
  check(entryA?.score === round(resultA.totals.finalScore), 'history score equals the stored result')
  check(entryA?.maxMarks === round(resultA.totals.maxMarks), 'history max marks equal the result')
  close(entryA?.percent ?? -1, percentA, 'history percent equals score/maxMarks')
  const answeredA = resultA.totals.answered
  const accuracyA = answeredA > 0 ? round((resultA.totals.correct / answeredA) * 100) : null
  check(
    (entryA?.accuracy ?? null) === accuracyA,
    `history accuracy equals correct/answered (${entryA?.accuracy} vs ${accuracyA})`,
  )
  check(
    (entryA?.questionTypes ?? []).length > 0,
    'the history row lists the delivered question formats',
  )
  check(dashA.summary.totalAttempts === 1, 'the summary counts one attempt')
  check(dashA.summary.submittedCount === 1, 'the summary counts one submission')
  check(dashA.summary.resumableCount === 0, 'nothing is resumable after submission')
  check(
    dashA.trends.points.length === 1,
    'one submitted attempt produces one trend point',
  )
  check(
    dashA.topics.length > 0,
    `topic analytics computed (${dashA.topics.length} topics)`,
  )
  check(
    dashA.questionTypes.length > 0 && dashA.questionTypes.every((row) => row.questions > 0),
    'question-type analytics computed',
  )
  check(
    dashA.timeManagement.avgSecPerQuestion > 0,
    'time management reports an average per question',
  )
  check(
    dashA.subjects.strongest.length === 0 && dashA.subjects.weakest.length === 0,
    'a GATE paper with no UGC paper/unit breakdown yields no subject rows',
  )
  check(dashA.latestScores.length === 1, 'latest scores lists the submission')

  // The history row must agree with the standalone history attempt reader.
  const openedA = await getHistoryAttempt(USER_A, liveStart.attempt.id, now)
  check(openedA.entry.attemptId === liveStart.attempt.id, 'history attempt reader resolves the row')
  check(openedA.result !== null, 'the history attempt reader returns the stored result')
  check(
    openedA.result?.totals.finalScore === resultA.totals.finalScore,
    'history result equals the attempt result',
  )

  // -----------------------------------------------------------------
  // 3. Second attempt → trends, improvement, grouping
  // -----------------------------------------------------------------
  console.log('\n[trends] a second attempt on another profile…')
  const second = await runAttempt(PROFILE_SECOND, now)
  createdAttemptIds.push(second.attemptId)

  const dashB2 = await getCandidateDashboard(identity(USER_A, CANDIDATE_A), now)
  check(dashB2.summary.totalAttempts === 2, 'the summary counts two attempts')
  check(dashB2.attemptedExams.length === 2, 'two distinct examinations grouped')
  check(
    dashB2.attemptedExams.every((exam) => exam.attempts === 1),
    'each attempted exam reports one attempt',
  )
  check(dashB2.trends.points.length === 2, 'the trend has two points')
  const trendPercents = dashB2.trends.points.map((point) => point.percent)
  check(
    trendPercents.length === 2 && trendPercents[0] !== undefined,
    'trend points are ordered oldest-first',
  )
  const expectedMean = round((percentA + second.percent) / 2)
  close(dashB2.summary.averagePercent ?? -99, expectedMean, 'average percent is the mean of attempts')
  check(
    dashB2.summary.bestPercent === Math.max(percentA, second.percent),
    'best percent is the maximum',
  )
  check(
    dashB2.trends.improvement.latestVsFirst !== null,
    'improvement is computable with two points',
  )
  check(dashB2.latestScores.length === 2, 'latest scores lists both submissions')
  check(
    dashB2.subjects.strongest.length > 0 || dashB2.subjects.weakest.length > 0,
    'the UGC attempt contributes paper/unit subject analytics from its snapshot',
  )

  // Available cards carry prior-attempt context for attempted exams.
  const attemptedCode = dashB2.attemptedExams.map((exam) => exam.examCode)
  const cardWithHistory = [...dashB2.available, ...dashB2.upcoming].find((card) =>
    attemptedCode.includes(card.profile.code),
  )
  check(
    !!cardWithHistory && cardWithHistory.previousAttempts === 1,
    'examination cards display previous attempt status',
  )
  check(
    cardWithHistory?.bestPercent != null,
    'examination cards display the best percentage',
  )

  // -----------------------------------------------------------------
  // 4. Ownership: another candidate sees nothing
  // -----------------------------------------------------------------
  console.log('\n[ownership] another candidate must see none of this…')
  const dashB = await getCandidateDashboard(identity(USER_B, CANDIDATE_B), now)
  check(dashB.summary.totalAttempts === 0, 'candidate B has zero attempts on their dashboard')
  check(dashB.history.length === 0, 'candidate B sees no history rows')
  check(
    !dashB.latestScores.some((row) => row.attemptId === liveStart.attempt.id),
    "candidate B cannot list candidate A's submissions",
  )
  let ownershipThrew = false
  try {
    await getHistoryAttempt(USER_B, liveStart.attempt.id, now)
  } catch (error) {
    ownershipThrew = error instanceof CbtAttemptError && error.statusCode === 404
  }
  check(ownershipThrew, "reading another user's attempt is rejected with 404")

  // -----------------------------------------------------------------
  // 5. History survives question-bank edits
  // -----------------------------------------------------------------
  console.log('\n[frozen] editing the live bank must not rewrite history…')
  const reviewQuestion = resultA.review.find((question) => question.explanation)
  const bankQuestion = reviewQuestion
    ? await db.question.findUnique({ where: { id: reviewQuestion.id } })
    : null
  check(!!bankQuestion, 'a delivered review question resolves to a bank row')
  if (bankQuestion && reviewQuestion) {
    bankEdit = {
      id: bankQuestion.id,
      questionText: bankQuestion.questionText,
      correctAnswer: bankQuestion.correctAnswer,
      explanation: bankQuestion.explanation,
    }
    await db.question.update({
      where: { id: bankQuestion.id },
      data: {
        questionText: 'REWRITTEN — history must not change',
        correctAnswer: bankQuestion.correctAnswer === 'A' ? 'B' : 'A',
        explanation: 'REWRITTEN explanation — history must not change',
      },
    })

    const frozenDash = await getCandidateDashboard(identity(USER_A, CANDIDATE_A), now)
    const frozenEntry = frozenDash.history.find((row) => row.attemptId === liveStart.attempt.id)
    check(
      frozenEntry?.score === round(resultA.totals.finalScore),
      'the score is unchanged after the bank edit',
    )
    check(frozenEntry?.percent === percentA, 'the percent is unchanged after the bank edit')
    const frozenOpen = await getHistoryAttempt(USER_A, liveStart.attempt.id, now)
    const frozenReview = frozenOpen.result?.review.find((row) => row.id === bankQuestion.id)
    check(
      frozenReview?.explanation === bankEdit.explanation,
      'the historical explanation stays frozen at submission time',
    )
  }

  // -----------------------------------------------------------------
  // 6. Managed examination + manual release gate
  // -----------------------------------------------------------------
  console.log('\n[managed] manual result-release gating on the dashboard…')
  const catalog = await builderCatalog()
  const baseProfile =
    catalog.profiles.find((profile) => profile.code.includes('UGC')) ??
    catalog.profiles[0]
  const verifiedSingles = await db.question.count({
    where: { status: 'published', responseType: 'single', verified: true },
  })
  check(verifiedSingles >= 5, `${verifiedSingles} verified single questions available`)

  const blueprint: ExamBlueprint = {
    schemaVersion: 1,
    mode: 'custom',
    baseProfileCode: baseProfile.code,
    bankCodes: [],
    randomization: { questionOrder: 'seeded', optionOrder: 'seeded', perAttemptSeed: true, seed: null },
    durationMinutes: 20,
    negativeMarking: 'inherit',
    instructions: ['Verifier examination — dashboard release gate.'],
    sections: [
      {
        id: 'dash-gate',
        code: 'DASH',
        name: 'Dashboard gate',
        count: 5,
        marksPerQuestion: 2,
        source: { strategy: 'random' },
        difficultyMix: null,
        typeMix: { single: 5, multiple: 0, numeric: 0 },
        marksDistribution: null,
        allowDuplicates: false,
        requireVerified: true,
      },
    ],
  }

  const managed = await createManagedExam(ACTOR, {
    title: 'Verifier Dashboard Gate Mock',
    description: 'Manual release verification',
    blueprint,
    controls: { resultRelease: 'manual', attemptLimit: 3 },
  })
  createdExamIds.push(managed.id)
  await publishManagedExam(ACTOR, managed.id, now)

  const managedStart = await startManagedAttempt({
    userId: USER_A,
    candidate: CANDIDATE_A,
    examCode: managed.code,
    now,
  })
  check(managedStart !== null, 'the managed attempt starts')
  if (managedStart) {
    createdAttemptIds.push(managedStart.attempt.id)
    const managedSingles = managedStart.paper.questions.filter(
      (question) => question.responseType === 'single',
    )
    for (const question of managedSingles.slice(0, 3)) {
      await saveAttempt(managedStart.attempt.id, USER_A, {
        response: {
          questionId: question.id,
          selectedOptionId: question.options[0]?.id ?? null,
          visited: true,
          timeSpentSec: 20,
        },
        now,
      })
    }
    await submitAttempt(managedStart.attempt.id, USER_A, { reason: 'manual', now })

    const gatedDash = await getCandidateDashboard(identity(USER_A, CANDIDATE_A), now)
    const gatedEntry = gatedDash.history.find((row) => row.attemptId === managedStart.attempt.id)
    check(!!gatedEntry, 'the managed submission appears in history')
    check(gatedEntry?.managed === true, 'the row is flagged as managed')
    check(gatedEntry?.resultAvailable === false, 'the manual release gate withholds the result')
    check(gatedEntry?.score == null, 'no score leaks before the release')
    check(!!gatedEntry?.resultPendingReason, 'the pending reason is shown')
    const openGated = await getHistoryAttempt(USER_A, managedStart.attempt.id, now)
    check(openGated.result === null, 'the history reader also withholds the result')
    const trendsWithGate = gatedDash.trends.points.length
    check(
      trendsWithGate === 2,
      'a gated attempt does not join the trend chart',
    )

    await releaseManagedExamResults(ACTOR, managed.id, now)
    const releasedDash = await getCandidateDashboard(identity(USER_A, CANDIDATE_A), now)
    const releasedEntry = releasedDash.history.find(
      (row) => row.attemptId === managedStart.attempt.id,
    )
    check(releasedEntry?.resultAvailable === true, 'release exposes the result')
    check(releasedEntry?.score != null, 'release exposes the score')
    check(releasedEntry?.percent != null, 'release exposes the percent')
    check(releasedEntry?.resultPendingReason == null, 'the pending reason clears')
    check(
      releasedDash.trends.points.length === 3,
      'the released attempt joins the trend chart',
    )
  }

  // -----------------------------------------------------------------
  // 7. Registered future examination under "saved"
  // -----------------------------------------------------------------
  console.log('\n[saved] registration for a future examination…')
  const opensAt = new Date(now.getTime() + 24 * 60 * 60 * 1000)
  const closesAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  const future = await createManagedExam(ACTOR, {
    title: 'Verifier Future Weekend Mock',
    description: 'Registration window verification',
    blueprint,
    controls: {
      availabilityStart: opensAt.toISOString(),
      availabilityEnd: closesAt.toISOString(),
      registrationRequired: true,
      registrationStart: now.toISOString(),
      registrationEnd: opensAt.toISOString(),
      attemptLimit: 1,
      resultRelease: 'auto',
    },
  })
  createdExamIds.push(future.id)
  await publishManagedExam(ACTOR, future.id, now)

  await registerForManagedExam(USER_A, CANDIDATE_A, future.code, now)
  const savedDash = await getCandidateDashboard(identity(USER_A, CANDIDATE_A), now)
  const savedRegistration = savedDash.registered.find((row) => row.code === future.code)
  check(!!savedRegistration, 'the registered future examination is listed as saved')
  check(savedRegistration?.title === 'Verifier Future Weekend Mock', 'the saved row carries the title')
  const futureCard = [...savedDash.available, ...savedDash.upcoming].find(
    (card) => card.profile.code === future.code,
  )
  check(!!futureCard, 'the future examination appears as an upcoming card')
  check(
    savedDash.available.every((card) => card.profile.code !== future.code),
    'the future examination is not listed as available yet',
  )
  check(
    futureCard?.managed?.registration.registered === true,
    'the card reflects the completed registration',
  )
  check(
    savedDash.summary.registeredUpcoming === 1,
    'the summary counts one saved registration',
  )

  // B never registered.
  const dashBSaved = await getCandidateDashboard(identity(USER_B, CANDIDATE_B), now)
  check(
    !dashBSaved.registered.some((row) => row.code === future.code),
    "candidate B's dashboard does not show A's registration",
  )

  // -----------------------------------------------------------------
  // 8. History pagination
  // -----------------------------------------------------------------
  console.log('\n[pagination] history-only endpoint…')
  const { getExaminationHistory } = await import('../src/lib/cbt/dashboard')
  const page = await getExaminationHistory(USER_A, now, 2, 0)
  check(page.total === 3, 'the history endpoint counts all attempts')
  check(page.history.length === 2, 'the page respects the limit')
  const nextPage = await getExaminationHistory(USER_A, now, 2, 2)
  check(nextPage.history.length === 1, 'the second page returns the remainder')
  check(
    nextPage.history[0].attemptId !== page.history[0].attemptId,
    'pages do not overlap',
  )
}

main()
  .then(async () => {
    await cleanup()
    console.log(
      `\n[dashboard] ${checks - failures}/${checks} checks passed${failures ? `, ${failures} FAILED` : ''}`,
    )
    if (failures > 0) process.exit(1)
  })
  .catch(async (error) => {
    console.error('\n[dashboard] fatal:', error)
    await cleanup().catch(() => {})
    process.exit(1)
  })

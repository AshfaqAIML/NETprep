/**
 * Advanced result analysis end-to-end verification (Prompt 16).
 *
 * Run: bun scripts/verify-cbt-result-analytics.ts   (requires DATABASE_URL)
 *
 * Pins the per-attempt analysis contract against the real database:
 *   - the analysis bundle computes topics / units / difficulties / sections /
 *     time allocation from the frozen result snapshot;
 *   - newly started attempts freeze source metadata (topicId, isPYQ,
 *     pyqYear) into the snapshot and review rows;
 *   - the analysis respects ownership (404 for other users) and the managed
 *     result-release gate (423 until released, then full bundle);
 *   - a second attempt on the same exam yields previous-attempt comparison
 *     and historical progress entries with exact deltas;
 *   - defect reports: only delivered questions can be reported, re-filing
 *     upserts, the audit trail records the complaint, and the attempt's
 *     stored result is never modified (immutability);
 *   - the strength/weakness classification follows the documented rules.
 *
 * All artefacts are deleted at the end.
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
  getResultAnalysis,
  fileDefectReport,
} from '../src/lib/cbt/result-analytics'
import {
  createManagedExam,
  publishManagedExam,
  releaseManagedExamResults,
  builderCatalog,
} from '../src/lib/exam-builder/managed-exams'
import { startManagedAttempt } from '../src/lib/exam-builder/managed-attempt'
import type { ExamBlueprint } from '../src/lib/exam-builder/blueprint'
import type { CbtIdentity } from '../src/lib/cbt/candidate'

const USER_A = 'verify-analysis-a'
const USER_B = 'verify-analysis-b'

const CANDIDATE_A = { name: 'Analysis Candidate', id: 'VERIFY-ANL-A' }
const CANDIDATE_B = { name: 'Analysis Candidate B', id: 'VERIFY-ANL-B' }

const ACTOR = {
  userId: 'verify-analysis-admin',
  email: 'verify-analysis@netprep.local',
  role: 'admin',
}

const PROFILE = 'GATE-CS-2027'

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

function identity(userId: string, candidate: { name: string; id: string }): CbtIdentity {
  return { userId, candidate }
}

const createdExamIds: string[] = []
const createdAttemptIds: string[] = []

async function cleanup(): Promise<void> {
  for (const id of createdAttemptIds) {
    await db.examAttempt.deleteMany({ where: { id } })
  }
  await db.examAttempt.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.questionDefectReport.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.examRegistration.deleteMany({ where: { examDefinitionId: { in: createdExamIds } } })
  await db.examAttempt.deleteMany({ where: { examDefinitionId: { in: createdExamIds } } })
  await db.examDefinition.deleteMany({ where: { id: { in: createdExamIds } } })
  await db.examAuditEvent.deleteMany({
    where: { actorId: { in: [ACTOR.userId, USER_A, USER_B] } },
  })
}

async function runAttempt(now: Date): Promise<string> {
  const started = await startAttempt({
    userId: USER_A,
    candidate: CANDIDATE_A,
    profileCode: PROFILE,
    now,
  })
  createdAttemptIds.push(started.attempt.id)
  const singles = started.paper.questions.filter((question) => question.responseType === 'single')
  for (const question of singles.slice(0, 4)) {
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
  await submitAttempt(started.attempt.id, USER_A, { reason: 'manual', now })
  return started.attempt.id
}

async function main(): Promise<void> {
  await cleanup()
  const now = new Date()

  // -----------------------------------------------------------------
  // 1. First attempt + analysis bundle
  // -----------------------------------------------------------------
  console.log('\n[analysis] submitting an attempt and reading the bundle…')
  const firstId = await runAttempt(now)
  const firstResult = await getAttemptResult(firstId, USER_A, now)
  const analysisA = await getResultAnalysis(identity(USER_A, CANDIDATE_A), firstId, now)

  check(analysisA.attemptId === firstId, 'the analysis is keyed to the attempt')
  check(analysisA.topics.length > 0, `topic rollups computed (${analysisA.topics.length})`)
  check(
    analysisA.topics.every((topic) => ['strength', 'weakness', 'neutral'].includes(topic.classification)),
    'every topic carries a classification',
  )
  check(
    analysisA.topics
      .filter((topic) => topic.classification !== 'neutral')
      .every((topic) => topic.questions >= 3),
    'strength/weakness classifications respect the 3-question gate',
  )
  check(analysisA.difficulties.length > 0, 'difficulty rollups computed')
  check(
    analysisA.difficulties.some((row) => ['easy', 'medium', 'hard'].includes(row.difficulty)),
    'difficulty bands use the documented labels',
  )
  check(analysisA.sections.length > 0, 'section attempt analysis computed')
  check(
    analysisA.sections.every((section) => section.questions >= section.attempted),
    'section attempts never exceed delivered questions',
  )
  check(analysisA.timeAllocation.totalSec > 0, 'time allocation totals the frozen timings')
  check(analysisA.timeAllocation.avgSecPerQuestion > 0, 'time allocation averages per question')
  check(
    analysisA.previousAttempts.length === 0,
    'the first attempt has no previous attempts',
  )
  check(
    analysisA.comparison.vsPrevious.percentDelta == null,
    'vs-previous is null on a first attempt',
  )
  check(
    analysisA.historicalProgress.length === 1,
    'historical progress includes the current attempt',
  )
  check(
    analysisA.comparison.privacyNote.includes('does not estimate'),
    'the privacy note disclaims percentile/rank/cut-off estimation',
  )

  // -----------------------------------------------------------------
  // 2. Source metadata frozen into the snapshot
  // -----------------------------------------------------------------
  console.log('\n[snapshot] source metadata threading…')
  const snapshotRow = await db.examAttempt.findUnique({ where: { id: firstId } })
  const snapshot = JSON.parse(snapshotRow?.paperJson ?? '{}')
  const withTopicId = snapshot.questions.filter((question: { topicId?: string }) => question.topicId)
  check(
    withTopicId.length > 0,
    `snapshots now freeze topicId (${withTopicId.length}/${snapshot.questions.length} questions)`,
  )
  const withSource = snapshot.questions.filter(
    (question: { isPYQ?: boolean | null }) => question.isPYQ != null,
  )
  check(
    withSource.length > 0,
    `snapshots now freeze the PYQ classification (${withSource.length} questions)`,
  )
  check(
    firstResult.review.some((question) => question.topicId != null),
    'review rows carry topicId for practice deep links',
  )
  check(
    firstResult.review.every((question) => question.isPYQ === undefined || question.isPYQ === true || question.isPYQ === false),
    'review rows carry the frozen isPYQ flag when present',
  )

  // -----------------------------------------------------------------
  // 3. Ownership
  // -----------------------------------------------------------------
  console.log('\n[ownership] another candidate…')
  let ownershipThrew = false
  try {
    await getResultAnalysis(identity(USER_B, CANDIDATE_B), firstId, now)
  } catch (error) {
    ownershipThrew = error instanceof CbtAttemptError && error.statusCode === 404
  }
  check(ownershipThrew, "another candidate's analysis request is rejected with 404")

  // -----------------------------------------------------------------
  // 4. Second attempt → comparison + progress
  // -----------------------------------------------------------------
  console.log('\n[comparison] a second attempt on the same exam…')
  const secondId = await runAttempt(new Date(now.getTime() + 60 * 1000))
  const analysisB = await getResultAnalysis(identity(USER_A, CANDIDATE_A), secondId, now)
  check(analysisB.previousAttempts.length === 1, 'the second attempt sees exactly one previous attempt')
  const previous = analysisB.previousAttempts[0]
  check(previous?.attemptId === firstId, 'the previous attempt is the first submission')
  const secondResult = await getAttemptResult(secondId, USER_A, now)
  const firstPercent =
    (firstResult.totals.finalScore / firstResult.totals.maxMarks) * 100
  const secondPercent =
    (secondResult.totals.finalScore / secondResult.totals.maxMarks) * 100
  const expectedDelta = Math.round((secondPercent - firstPercent) * 10) / 10
  check(
    Math.abs((previous?.percentDelta ?? -999) - expectedDelta) < 0.11,
    `percentDelta is exact (${previous?.percentDelta} vs ${expectedDelta})`,
  )
  check(
    analysisB.historicalProgress.length === 2,
    'historical progress now includes both attempts',
  )
  check(
    analysisB.historicalProgress[0]?.attemptId === firstId,
    'historical progress is chronological',
  )
  check(
    analysisB.comparison.vsPrevious.percentDelta != null,
    'vs-previous is populated for the second attempt',
  )

  // -----------------------------------------------------------------
  // 5. Defect reports
  // -----------------------------------------------------------------
  console.log('\n[defects] filing and triaging reports…')
  const reportedQuestion = firstResult.review[0]
  const filed = await fileDefectReport(identity(USER_A, CANDIDATE_A), firstId, {
    questionId: reportedQuestion.id,
    category: 'wrong_answer',
    detail: 'The key does not match the explanation.',
  })
  check(filed.report.status === 'open', 'a new report starts open')
  check(filed.report.category === 'wrong_answer', 'the category is stored')

  const stored = await db.questionDefectReport.findUnique({
    where: { id: filed.report.id },
  })
  check(!!stored, 'the report row is persisted')
  check(
    stored?.questionText.length > 0,
    'the report snapshots the delivered question text',
  )
  const bankQuestion = await db.question.findUnique({
    where: { id: reportedQuestion.id },
    select: { questionCode: true },
  })
  check(
    stored?.questionCode === bankQuestion?.questionCode,
    'the report stores the editorial question code',
  )

  const audited = await db.examAuditEvent.findFirst({
    where: {
      actorId: USER_A,
      action: 'question.defect_reported',
      entityId: reportedQuestion.id,
    },
  })
  check(!!audited, 'the complaint is audited')

  // Re-filing upserts instead of duplicating.
  const refiled = await fileDefectReport(identity(USER_A, CANDIDATE_A), firstId, {
    questionId: reportedQuestion.id,
    category: 'typo',
    detail: 'Updated complaint',
  })
  const count = await db.questionDefectReport.count({
    where: { userId: USER_A, questionId: reportedQuestion.id },
  })
  check(count === 1, 're-filing updates the single report rather than duplicating')
  check(refiled.report.category === 'typo', 'the re-filed category wins')

  // A question NOT in the paper cannot be reported.
  let notInPaperThrew = false
  try {
    await fileDefectReport(identity(USER_A, CANDIDATE_A), firstId, {
      questionId: 'not-in-paper-xyz',
      category: 'other',
    })
  } catch (error) {
    notInPaperThrew =
      error instanceof CbtAttemptError && error.statusCode === 400
  }
  check(notInPaperThrew, 'reporting a question outside the paper is rejected')

  // Ownership of reports follows the attempt.
  let reportOwnershipThrew = false
  try {
    await fileDefectReport(identity(USER_B, CANDIDATE_B), firstId, {
      questionId: reportedQuestion.id,
      category: 'other',
    })
  } catch (error) {
    reportOwnershipThrew =
      error instanceof CbtAttemptError && error.statusCode === 404
  }
  check(reportOwnershipThrew, "filing a report on another user's attempt is rejected")

  // -----------------------------------------------------------------
  // 6. Immutability: the report never touches the result
  // -----------------------------------------------------------------
  console.log('\n[immutability] the stored result is untouched…')
  const resultAfterReport = await getAttemptResult(firstId, USER_A, now)
  check(
    resultAfterReport.totals.finalScore === firstResult.totals.finalScore,
    'the score is unchanged by the defect report',
  )
  check(
    resultAfterReport.submittedAt === firstResult.submittedAt,
    'the submission timestamp is unchanged',
  )

  // -----------------------------------------------------------------
  // 7. Managed release gate on the analysis
  // -----------------------------------------------------------------
  console.log('\n[release] the analysis honours the release policy…')
  const catalog = await builderCatalog()
  const baseProfile = catalog.profiles.find((profile) => profile.code.includes('UGC')) ?? catalog.profiles[0]
  const blueprint: ExamBlueprint = {
    schemaVersion: 1,
    mode: 'custom',
    baseProfileCode: baseProfile.code,
    bankCodes: [],
    randomization: { questionOrder: 'seeded', optionOrder: 'seeded', perAttemptSeed: true, seed: null },
    durationMinutes: 15,
    negativeMarking: 'inherit',
    instructions: ['Verifier — analysis release gate.'],
    sections: [
      {
        id: 'gate',
        code: 'GATE',
        name: 'Release gate',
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
    title: 'Verifier Analysis Release Gate',
    blueprint,
    controls: { resultRelease: 'manual' },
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
    await submitAttempt(managedStart.attempt.id, USER_A, { reason: 'manual', now })

    let pendingThrew = false
    try {
      await getResultAnalysis(identity(USER_A, CANDIDATE_A), managedStart.attempt.id, now)
    } catch (error) {
      pendingThrew =
        error instanceof CbtAttemptError && error.statusCode === 423
    }
    check(pendingThrew, 'the analysis is withheld behind the manual release gate (423)')

    await releaseManagedExamResults(ACTOR, managed.id, now)
    const released = await getResultAnalysis(identity(USER_A, CANDIDATE_A), managedStart.attempt.id, now)
    check(released.topics.length > 0, 'after release the full analysis bundle is available')
    check(
      released.historicalProgress.length === 3,
      'the released managed attempt joins historical progress',
    )
  }
}

main()
  .then(async () => {
    await cleanup()
    console.log(
      `\n[analysis] ${checks - failures}/${checks} checks passed${failures ? `, ${failures} FAILED` : ''}`,
    )
    if (failures > 0) process.exit(1)
  })
  .catch(async (error) => {
    console.error('\n[analysis] fatal:', error)
    await cleanup().catch(() => {})
    process.exit(1)
  })

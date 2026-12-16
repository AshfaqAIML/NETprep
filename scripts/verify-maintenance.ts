/**
 * Annual maintenance end-to-end verification (Prompt 26).
 *
 * Run: bun scripts/verify-maintenance.ts   (requires DATABASE_URL)
 *
 * Builds a self-contained fixture world (two examination profile versions
 * across an exam-year boundary, an active question bank with mapped and
 * retired-unit questions, one real submitted attempt) and walks the whole
 * annual maintenance workflow against the real database, pinning the
 * prompt's completion criteria:
 *
 *   1. official source monitoring — a NEW exam-year draft is blocked from
 *      publication until an authority document is human-reviewed as verified;
 *   2. syllabus change detection — the structured diff between the
 *      published 2026 taxonomy and the 2027 draft records added, removed
 *      and pattern changes; duplicates and no-op diffs are rejected;
 *   3. question mapping migration — the plan covers exactly the questions
 *      mapped to the removed unit; applying archives them with revision
 *      history; rollback restores them from their own snapshots;
 *   4. historical-result preservation — before AND after migration the
 *      submitted attempt's frozen paper and result are byte-identical;
 *      an authorized answer-key correction produces a SEPARATE auditable
 *      ResultRevision (score delta -2, two revisions listed) while the
 *      ExamAttempt row itself is never rewritten;
 *   5. retired topics — archived questions keep their identity, content
 *      and full revision chain (nothing is deleted);
 *   6. examination archive — the released profile is snapshotted with
 *      checksummed usage statistics;
 *   7. year-wise analytics — the yearly report's six sections carry the
 *      fixture numbers;
 *   8. the documented workflow — every stage gate blocks until its
 *      artifacts exist, and the cycle closes only after archive.
 *
 * Every fixture row is removed at the end.
 */

import { db } from '../src/lib/db'
import { cloneExamProfile } from '../src/lib/exam/blueprint'
import { assertValidExamProfile } from '../src/lib/exam/validate'
import { UGC_NET_DEC_2026_P2_CS } from '../src/lib/exam/profiles'
import type { ExamProfile } from '../src/lib/exam/types'
import {
  profileToRecordColumns,
  setProfileStatus,
} from '../src/lib/cbt/profile-store'
import { startAttempt, submitAttempt, saveAttempt } from '../src/lib/cbt/attempt'
import {
  MaintenanceError,
  advanceMaintenanceCycle,
  applyMigrationPlan,
  archiveExamProfile,
  assertExamYearReleaseReadiness,
  authorizeResultRevision,
  buildYearlyReport,
  createMigrationPlan,
  examYearReleaseReadiness,
  listResultRevisions,
  maintenanceCycleContext,
  openMaintenanceCycle,
  recordSyllabusChange,
  registerSourceDocument,
  reviewSourceDocument,
  reviewSyllabusChange,
  rollbackMigrationPlan,
} from '../src/lib/cbt/maintenance'

const ACTOR = { id: 'maint-verify-actor', role: 'exam_admin' }
const USER_ID = 'maint-verify-candidate'
const BASE_CODE = 'UGC-NET-MAINT-2026'
const CAND_CODE = 'UGC-NET-MAINT-2027'
const BANK_CODE = 'ugc-net-original'
const PRACTICE_PROFILE = 'UGC-NET-DEC-2026-P2-U01'
const CANDIDATE = { name: 'Maintenance Verification Candidate', id: 'NETP-MAINT-000001' }

let passed = 0

function check(condition: boolean, message: string): void {
  passed += 1
  if (!condition) throw new Error(message)
  console.log(`  PASS  ${message}`)
}

async function expectMaintenanceError(
  action: () => Promise<unknown>,
  code: string,
  message: string,
): Promise<void> {
  try {
    await action()
  } catch (error) {
    if (error instanceof MaintenanceError && error.code === code) {
      check(true, message)
      return
    }
    throw error
  }
  throw new Error(`${message}: expected MaintenanceError ${code}`)
}

function buildProfile(
  code: string,
  examYear: number,
  session: string,
  syllabusUnits: string[],
  status: 'published' | 'draft',
  durationMinutes: number,
): ExamProfile {
  const base = cloneExamProfile(UGC_NET_DEC_2026_P2_CS)
  const profile: ExamProfile = {
    ...base,
    code,
    id: code.toLowerCase(),
    name: `Maintenance verification profile ${code}`,
    shortName: code,
    examYear,
    session,
    version: status === 'published' ? '1.0.0' : '2.0.0',
    status,
    publishedAt: status === 'published' ? '2026-06-01' : null,
    effectiveFrom: status === 'published' ? '2026-06-01' : null,
    effectiveTo: null,
    supersedes: null,
    durationMinutes,
    metadata: {
      ...(base.metadata ?? {}),
      syllabusUnits,
      bankCodes: [BANK_CODE],
    },
  }
  assertValidExamProfile(profile)
  return profile
}

async function insertProfile(profile: ExamProfile): Promise<void> {
  await db.examProfileRecord.create({
    data: {
      ...profileToRecordColumns(profile),
      source: 'admin',
      createdById: ACTOR.id,
    },
  })
}

async function seedQuestion(index: number, unit: string, extras: Record<string, unknown> = {}) {
  const letter = String.fromCharCode(65 + (index % 4))
  const row = await db.question.create({
    data: {
      questionCode: `MAINT-VERIFY-${unit}-${String(index).padStart(2, '0')}`,
      questionText: `Maintenance verification question ${index} for unit ${unit}`,
      optionA: 'Option A',
      optionB: 'Option B',
      optionC: 'Option C',
      optionD: 'Option D',
      correctAnswer: letter,
      explanation: `Verification fixture ${index}`,
      responseType: 'single',
      presentationType: 'text',
      paper: 'II',
      syllabusUnit: unit,
      difficulty: 'medium',
      questionType: 'mcq',
      marks: 2,
      status: 'published',
      verified: true,
      bank: { connect: { code: BANK_CODE } },
      ...extras,
    },
  })
  // Every real question row enters through the audited repo and carries a
  // revision-1 'created' snapshot; mirror that so the migration rollback
  // can restore from its own history exactly as it does in production.
  await db.questionRevision.create({
    data: {
      questionId: row.id,
      revision: 1,
      changeKind: 'created',
      changeSummary: 'Maintenance verification fixture',
      actorId: ACTOR.id,
      source: 'seed',
      snapshotJson: row as unknown as object,
    },
  })
  return row
}

async function cleanup(): Promise<void> {
  await db.examAttempt.deleteMany({ where: { userId: { startsWith: 'maint-verify' } } })
  await db.maintenanceCycle.deleteMany({
    where: { OR: [{ family: 'UGC_NET' }] },
  })
  await db.examinationArchive.deleteMany({
    where: { OR: [{ profileCode: BASE_CODE }, { profileCode: CAND_CODE }] },
  })
  await db.resultRevision.deleteMany({
    where: { attempt: { userId: USER_ID } },
  })
  await db.questionMappingMigration.deleteMany({ where: { family: 'UGC_NET' } })
  await db.syllabusChangeRecord.deleteMany({
    where: { OR: [{ baselineProfile: { contains: 'MAINT' } }, { candidateProfile: { contains: 'MAINT' } }] },
  })
  await db.officialSourceWatch.deleteMany({
    where: { linkedProfileCode: CAND_CODE },
  })
  await db.questionRevision.deleteMany({
    where: { question: { questionCode: { startsWith: 'MAINT-VERIFY-' } } },
  })
  await db.question.deleteMany({
    where: { questionCode: { startsWith: 'MAINT-VERIFY-' } },
  })
  await db.examProfileRecord.deleteMany({
    where: { code: { in: [BASE_CODE, CAND_CODE] } },
  })
  await db.questionBank.deleteMany({ where: { code: BANK_CODE, name: { startsWith: 'MAINT' } } })
}

async function main(): Promise<void> {
  await cleanup()

  console.log('\nFixture world: profiles, bank and a submitted attempt')
  const baselineProfile = buildProfile(
    BASE_CODE,
    2026,
    'December',
    ['P9-U98', 'P9-U99'],
    'published',
    180,
  )
  const candidateProfile = buildProfile(
    CAND_CODE,
    2027,
    'December',
    ['P9-U98', 'P9-U97'],
    'draft',
    190,
  )
  await insertProfile(baselineProfile)
  await insertProfile(candidateProfile)

  let bank = await db.questionBank.findUnique({ where: { code: BANK_CODE } })
  const bankCreatedHere = !bank
  if (!bank) {
    bank = await db.questionBank.create({
      data: {
        code: BANK_CODE,
        name: 'MAINT verification UGC bank',
        family: 'UGC_NET',
        subjectCode: '87',
        status: 'active',
      },
    })
  }

  // 12 questions on the real kept unit P2-U01 (enough for the 10-question
  // unit-practice paper), 5 on the fixture-only unit P9-U99 that the 2027
  // syllabus retires (fixture-only so the migration can NEVER touch real
  // bank content), 1 verified PYQ.
  for (let index = 0; index < 12; index += 1) {
    await seedQuestion(index, 'P2-U01')
  }
  for (let index = 0; index < 5; index += 1) {
    await seedQuestion(index, 'P9-U99')
  }
  await seedQuestion(0, 'P2-U01', {
    questionCode: 'MAINT-VERIFY-PYQ-01',
    isPYQ: true,
    pyqYear: 2024,
    verificationStatus: 'officially_verified',
    answerKeyRef: 'NTA-2024-P2-KEY',
    answerConfidence: 'high',
  })

  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: PRACTICE_PROFILE,
  })
  check(started.resumed === false, 'a fresh unit-practice attempt starts')
  const attemptRow = await db.examAttempt.findUniqueOrThrow({
    where: { id: started.attempt.id },
  })
  const frozenSnapshot = JSON.parse(attemptRow.paperJson) as {
    questions: Array<{
      id: string
      correctOptionId?: string | null
      marks?: number
    }>
  }
  check(
    frozenSnapshot.questions.length === 10,
    'the unit-practice paper freezes 10 questions',
  )
  const firstCorrect = frozenSnapshot.questions.find(
    (question) => question.correctOptionId,
  )
  if (!firstCorrect?.correctOptionId) throw new Error('No scored question in the paper')
  await saveAttempt(started.attempt.id, USER_ID, {
    response: {
      questionId: firstCorrect.id,
      selectedOptionId: firstCorrect.correctOptionId,
      visited: true,
    },
  })
  const submitted = await submitAttempt(started.attempt.id, USER_ID, { reason: 'manual' })
  check(submitted.attempt.status === 'submitted', 'the fixture attempt is submitted')
  check(submitted.result.totals.correct === 1, 'one correct answer is scored')

  const submittedRow = await db.examAttempt.findUniqueOrThrow({
    where: { id: started.attempt.id },
  })
  const frozenPaperJson = submittedRow.paperJson
  const frozenResultJson = submittedRow.resultJson ?? ''
  const frozenScore = submittedRow.score

  // A synthetic submitted attempt on the FIXTURE profile powers the yearly
  // report and archive statistics (its paper is the frozen P2-CS snapshot).
  const syntheticAttempt = await db.examAttempt.create({
    data: {
      userId: `${USER_ID}-synthetic`,
      profileCode: BASE_CODE,
      profileVersion: '1.0.0',
      profileName: baselineProfile.name,
      profileFamily: 'UGC_NET',
      subjectName: 'Computer Science & Applications',
      candidateName: CANDIDATE.name,
      candidateId: 'NETP-MAINT-000002',
      status: 'submitted',
      expiresAt: new Date(Date.now() + 3_600_000),
      submittedAt: new Date(),
      submittedReason: 'manual',
      durationSec: 10_800,
      paperJson: JSON.stringify({
        id: 'maint-synthetic',
        profileCode: BASE_CODE,
        profileVersion: '1.0.0',
        sections: [],
        questions: frozenSnapshot.questions,
      }),
      totalQuestions: 10,
      answeredCount: 1,
      score: 10,
      maxMarks: 20,
      correctCount: 5,
      incorrectCount: 5,
      unansweredCount: 0,
      resultJson: JSON.stringify({ review: [] }),
    },
  })

  console.log('\nOfficial source monitoring and the publication gate')
  const readinessBefore = await examYearReleaseReadiness(CAND_CODE, 2027, 'UGC_NET')
  check(readinessBefore.isNewExamYear, 'the 2027 draft is recognized as a new exam year')
  check(readinessBefore.ready === false, 'publication is blocked before review')
  await expectMaintenanceError(
    () => assertExamYearReleaseReadiness(CAND_CODE, 2027, 'UGC_NET'),
    'EXAM_YEAR_REVIEW_REQUIRED',
    'the gate throws REVIEW_REQUIRED before review',
  )

  const cycle = await openMaintenanceCycle(
    { family: 'UGC_NET', examYear: 2027 },
    ACTOR,
  )
  check(cycle.stage === 'intake', 'the annual cycle opens at intake')
  await advanceMaintenanceCycle(cycle.id, { note: 'start of year work' }, ACTOR)
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'source_review',
    'the cycle advances to source_review',
  )
  await expectMaintenanceError(
    () => advanceMaintenanceCycle(cycle.id, { note: 'no evidence yet' }, ACTOR),
    'STAGE_REQUIREMENTS_UNMET',
    'source_review blocks without verified evidence',
  )

  const source = await registerSourceDocument(
    {
      authority: 'NTA',
      documentTitle: 'UGC NET June 2027 — updated syllabus notification',
      documentType: 'syllabus',
      url: 'https://ugcnet.nta.ac.in/maint-verify/',
      changeSummary: 'Unit P9-U99 retired; P9-U97 added',
      changeClass: 'syllabus',
      family: 'UGC_NET',
      examYear: 2027,
      linkedProfileCode: CAND_CODE,
    },
    ACTOR,
  )
  const readinessDetected = await examYearReleaseReadiness(CAND_CODE, 2027, 'UGC_NET')
  check(
    readinessDetected.verifiedEvidence === 0,
    'a merely detected document does not clear the gate',
  )
  await reviewSourceDocument(
    source.id,
    { decision: 'verified', reviewNote: 'Checked against the official NTA portal' },
    ACTOR,
  )
  const readinessAfter = await examYearReleaseReadiness(CAND_CODE, 2027, 'UGC_NET')
  check(readinessAfter.ready, 'the gate clears after human review')
  await expectMaintenanceError(
    () =>
      reviewSourceDocument(
        source.id,
        { decision: 'rejected', reviewNote: 'double review attempt' },
        ACTOR,
      ),
    'SOURCE_ALREADY_REVIEWED',
    'a reviewed document cannot be reviewed twice',
  )

  console.log('\nSyllabus change detection')
  await expectMaintenanceError(
    () =>
      recordSyllabusChange(
        { family: 'UGC_NET', examYear: 2027, baselineCode: BASE_CODE, baselineVersion: '1.0.0', candidateCode: BASE_CODE, candidateVersion: '1.0.0' },
        ACTOR,
      ),
    'NO_CHANGES_DETECTED',
    'an identical pair is rejected with no changes',
  )

  const change = await recordSyllabusChange(
    {
      family: 'UGC_NET',
      examYear: 2027,
      baselineCode: BASE_CODE,
      baselineVersion: '1.0.0',
      candidateCode: CAND_CODE,
      candidateVersion: '2.0.0',
    },
    ACTOR,
  )
  check(change.summary.addedUnits === 1, 'one added unit is detected (P9-U97)')
  check(change.summary.removedUnits === 1, 'one removed unit is detected (P9-U99)')
  check(change.summary.patternChanges === 1, 'the duration change is detected')
  await expectMaintenanceError(
    () =>
      recordSyllabusChange(
        {
          family: 'UGC_NET',
          examYear: 2027,
          baselineCode: BASE_CODE,
          baselineVersion: '1.0.0',
          candidateCode: CAND_CODE,
          candidateVersion: '2.0.0',
        },
        ACTOR,
      ),
    'CHANGE_ALREADY_RECORDED',
    'the same pair cannot be recorded twice',
  )
  await reviewSyllabusChange(
    change.id,
    { decision: 'accepted', reviewNote: 'Matches the official notification' },
    ACTOR,
  )

  await advanceMaintenanceCycle(cycle.id, { note: 'evidence verified' }, ACTOR)
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'syllabus_diff',
    'the cycle advances to syllabus_diff',
  )
  await advanceMaintenanceCycle(cycle.id, { note: 'diff accepted' }, ACTOR)
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'profile_draft',
    'the cycle advances to profile_draft',
  )
  await advanceMaintenanceCycle(cycle.id, { note: 'draft exists' }, ACTOR)
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'migration_plan',
    'the cycle advances to migration_plan',
  )

  console.log('\nQuestion mapping migration and retired-topic handling')
  const plan = await createMigrationPlan(
    {
      family: 'UGC_NET',
      examYear: 2027,
      changeRecordId: change.id,
      notes: 'fixture plan',
    },
    ACTOR,
  )
  check(plan.plannedCount === 5, 'the plan covers exactly the 5 questions of the removed unit')
  check(plan.remapCount === 0, 'no question is remapped (the unit was removed, not renamed)')
  check(plan.retireCount === 5, 'all 5 affected questions retire')

  const applied = await applyMigrationPlan(plan.id, ACTOR)
  check(applied.appliedCount === 5, 'applying archives all 5 questions')
  const archivedQuestions = await db.question.findMany({
    where: { questionCode: { startsWith: 'MAINT-VERIFY-P9-U99-' } },
    orderBy: { questionCode: 'asc' },
  })
  check(archivedQuestions.length === 5, 'retired-topic questions stay in the bank')
  check(
    archivedQuestions.every((question) => question.status === 'archived'),
    'retired-topic questions are archived, never deleted',
  )
  check(
    archivedQuestions.every((question) => question.isCurrentSyllabus === false),
    'archived questions are marked not-current-syllabus',
  )
  check(
    archivedQuestions.every((question) => question.revision === 2),
    'each migrated question has exactly one new revision',
  )
  const revisionRows = await db.questionRevision.findMany({
    where: {
      question: { questionCode: { startsWith: 'MAINT-VERIFY-P9-U99-' } },
      changeKind: 'archived',
    },
  })
  check(revisionRows.length === 5, 'each migration appends a revision snapshot')
  check(
    revisionRows.every((row) => row.changeKind === 'archived'),
    'migration snapshots are recorded as archived changes',
  )

  console.log('\nHistorical-result preservation across migration')
  const afterMigrationRow = await db.examAttempt.findUniqueOrThrow({
    where: { id: started.attempt.id },
  })
  check(afterMigrationRow.paperJson === frozenPaperJson, 'the frozen paper is byte-identical')
  check(
    (afterMigrationRow.resultJson ?? '') === frozenResultJson,
    'the stored result is byte-identical',
  )
  check(afterMigrationRow.score === frozenScore, 'the stored score is untouched')

  const rolledBack = await rollbackMigrationPlan(plan.id, ACTOR)
  check(rolledBack.revertedCount === 5, 'rollback restores all 5 questions')
  const restoredQuestions = await db.question.findMany({
    where: { questionCode: { startsWith: 'MAINT-VERIFY-P9-U99-' } },
  })
  check(
    restoredQuestions.every((question) => question.status === 'published'),
    'rollback restores the published status',
  )
  const rePlan = await createMigrationPlan(
    { family: 'UGC_NET', examYear: 2027, changeRecordId: change.id, notes: 're-apply after rollback' },
    ACTOR,
  )
  const reapplied = await applyMigrationPlan(rePlan.id, ACTOR)
  check(reapplied.appliedCount === 5, 'the workflow re-applies after a rollback')

  await advanceMaintenanceCycle(cycle.id, { note: 'migration planned' }, ACTOR)
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'migration_apply',
    'the cycle advances to migration_apply',
  )
  await advanceMaintenanceCycle(cycle.id, { note: 'migration applied' }, ACTOR)
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'verification',
    'the cycle advances to verification',
  )
  await expectMaintenanceError(
    () => advanceMaintenanceCycle(cycle.id, { note: 'no evidence' }, ACTOR),
    'VERIFICATION_EVIDENCE_REQUIRED',
    'verification requires attached evidence',
  )
  await advanceMaintenanceCycle(
    cycle.id,
    { verificationNote: 'verify-maintenance.ts full pass (Prompt 26 harness)' },
    ACTOR,
  )
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'publication',
    'the cycle advances to publication',
  )

  console.log('\nPublication and archive')
  await expectMaintenanceError(
    () => advanceMaintenanceCycle(cycle.id, { note: 'nothing published yet' }, ACTOR),
    'STAGE_REQUIREMENTS_UNMET',
    'publication blocks until a profile is published',
  )
  await setProfileStatus(CAND_CODE, '2.0.0', 'published', ACTOR)
  const publishedRecord = await db.examProfileRecord.findUniqueOrThrow({
    where: { code_version: { code: CAND_CODE, version: '2.0.0' } },
  })
  check(publishedRecord.status === 'published', 'the 2027 profile publishes after review')
  const baselineUntouched = await db.examProfileRecord.findUniqueOrThrow({
    where: { code_version: { code: BASE_CODE, version: '1.0.0' } },
  })
  check(baselineUntouched.status === 'published', 'the 2026 profile is preserved untouched')

  await advanceMaintenanceCycle(cycle.id, { note: 'published with verified evidence' }, ACTOR)
  check(
    (await maintenanceCycleContext(cycle.id)).cycle.stage === 'archive',
    'the cycle advances to archive',
  )

  await expectMaintenanceError(
    () => advanceMaintenanceCycle(cycle.id, { note: 'nothing archived' }, ACTOR),
    'STAGE_REQUIREMENTS_UNMET',
    'archive blocks until a snapshot exists',
  )
  const archived = await archiveExamProfile(
    { family: 'UGC_NET', examYear: 2027, profileCode: CAND_CODE, profileVersion: '2.0.0' },
    ACTOR,
  )
  check(archived.attemptCount === 0, 'the archive snapshot carries its (zero) attempt statistics')
  const archiveRow = await db.examinationArchive.findUniqueOrThrow({
    where: {
      profileCode_profileVersion: { profileCode: CAND_CODE, profileVersion: '2.0.0' },
    },
  })
  check(archiveRow.checksum.length === 64, 'the archive snapshot is checksummed')
  await expectMaintenanceError(
    () =>
      archiveExamProfile(
        { family: 'UGC_NET', examYear: 2027, profileCode: CAND_CODE, profileVersion: '2.0.0' },
        ACTOR,
      ),
    'ARCHIVE_EXISTS',
    're-archiving requires the force flag',
  )
  const baselineArchive = await archiveExamProfile(
    { family: 'UGC_NET', examYear: 2026, profileCode: BASE_CODE, profileVersion: '1.0.0' },
    ACTOR,
  )
  check(baselineArchive.attemptCount === 1, 'the baseline snapshot counts its 1 submitted attempt')

  await advanceMaintenanceCycle(cycle.id, { note: 'year archived' }, ACTOR)
  const closedContext = await maintenanceCycleContext(cycle.id)
  check(closedContext.cycle.stage === 'closed', 'the cycle closes after archive')
  await expectMaintenanceError(
    () => advanceMaintenanceCycle(cycle.id, { note: 'reopen attempt' }, ACTOR),
    'CYCLE_CLOSED',
    'a closed cycle cannot advance',
  )

  console.log('\nAuditable result revisions (no retrospective recalculation)')
  const correctQuestionId = firstCorrect.id
  const revisionBefore = await db.examAttempt.findUniqueOrThrow({
    where: { id: started.attempt.id },
  })
  const keyRevision = await authorizeResultRevision(
    {
      attemptId: started.attempt.id,
      reason: 'Official answer-key correction published after the examination',
      corrections: [
        {
          kind: 'answer_key',
          questionId: correctQuestionId,
          correctOptionId: firstCorrect.correctOptionId === 'A' ? 'B' : 'A',
        },
      ],
    },
    ACTOR,
  )
  check(keyRevision.revisionNo === 1, 'the first correction is revision 1')
  check(keyRevision.scoreDelta === -2, 'the revised key flips a correct answer: score delta -2')
  const revisionRow = await db.resultRevision.findUniqueOrThrow({
    where: { id: keyRevision.id },
  })
  check(
    (revisionRow.deltaJson as { changedQuestions: Array<{ outcomeBefore: string; outcomeAfter: string }> })
      .changedQuestions[0].outcomeBefore === 'correct',
    'the delta records the before outcome',
  )
  const revisionAfter = await db.examAttempt.findUniqueOrThrow({
    where: { id: started.attempt.id },
  })
  check(
    revisionAfter.resultJson === revisionBefore.resultJson,
    'the ExamAttempt result row is never rewritten',
  )
  check(revisionAfter.score === revisionBefore.score, 'the ExamAttempt score column is untouched')
  check(revisionAfter.updatedAt.getTime() === revisionBefore.updatedAt.getTime(),
    'the ExamAttempt row was not updated at all')

  const dropRevision = await authorizeResultRevision(
    {
      attemptId: started.attempt.id,
      reason: 'Question officially dropped after a defect investigation',
      corrections: [{ kind: 'drop_question', questionId: correctQuestionId, reason: 'Defective question' }],
    },
    ACTOR,
  )
  check(dropRevision.revisionNo === 2, 'the dropped-question correction is revision 2')
  await expectMaintenanceError(
    () =>
      authorizeResultRevision(
        {
          attemptId: started.attempt.id,
          reason: 'Correction for a question that is not in this paper',
          corrections: [{ kind: 'drop_question', questionId: 'not-in-paper', reason: 'Invalid target' }],
        },
        ACTOR,
      ),
    'QUESTION_NOT_IN_PAPER',
    'corrections must target questions of the frozen paper',
  )
  const revisions = await listResultRevisions(started.attempt.id)
  check(revisions.length === 2, 'both revisions are listed separately')

  console.log('\nYear-wise analytics report')
  const report = await buildYearlyReport({ family: 'UGC_NET', examYear: 2026 })
  check(report.syllabusChanges.records === 0, '2026 reports no recorded syllabus change')
  check(
    report.examPatterns.some((pattern) => pattern.code === BASE_CODE),
    '2026 lists the baseline examination profile',
  )
  check(
    report.candidatePerformance.attempts >= 1,
    '2026 counts the synthetic attempt',
  )
  check(
    report.candidatePerformance.avgPercent !== null,
    '2026 reports an average percentage',
  )
  check(report.archive.archivedProfiles >= 1, '2026 has the archived baseline snapshot')

  const report2027 = await buildYearlyReport({ family: 'UGC_NET', examYear: 2027 })
  check(report2027.syllabusChanges.records === 1, '2027 reports the recorded change')
  check(report2027.syllabusChanges.accepted === 1, 'the 2027 change is accepted')
  check(report2027.syllabusChanges.addedUnits === 1, 'the 2027 report counts the added unit')
  check(report2027.syllabusChanges.removedUnits === 1, 'the 2027 report counts the removed unit')
  check(report2027.syllabusChanges.patternChanges === 1, 'the 2027 report counts the pattern change')
  check(report2027.examPatterns.length === 1, '2027 lists the published candidate profile')
  check(report2027.questionCoverage.published > 0, 'question coverage reports published questions')
  check(
    report2027.questionCoverage.archived >= 5,
    'question coverage reports the archived questions',
  )
  check(
    report2027.pyqAvailability.pyqQuestions >= 1,
    'PYQ availability counts PYQ questions',
  )
  check(report2027.pyqAvailability.verifiedKeys >= 1, 'a PYQ key verification is reported')
  check(report2027.questionCoverage.perUnit.length > 0, 'per-unit distribution is reported')

  console.log('\nAudit trail')
  const auditRows = await db.examAuditEvent.findMany({
    where: { action: { startsWith: 'maintenance.' } },
  })
  check(auditRows.length >= 12, 'maintenance actions are all audited')
  check(
    new Set(auditRows.map((row) => row.action)).size >= 10,
    'each maintenance operation has its own audit action',
  )

  console.log(`\nMAINTENANCE VERIFY OK — ${passed} checks passed`)
}

main()
  .then(async () => {
    await cleanup()
    await db.$disconnect()
    process.exit(0)
  })
  .catch(async (error: unknown) => {
    console.error('\nMAINTENANCE VERIFY FAILED')
    console.error(error)
    try {
      await cleanup()
      await db.$disconnect()
    } catch {
      /* best effort */
    }
    process.exit(1)
  })

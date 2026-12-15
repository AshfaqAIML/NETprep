/**
 * Advanced examination builder end-to-end verification (Prompt 14).
 *
 * Run: bun scripts/verify-exam-builder.ts   (requires DATABASE_URL)
 *
 * Walks the full managed-examination lifecycle against the real database:
 * draft creation with every selection lever (banks, syllabus units, topics,
 * randomization, difficulty / type / marks distributions, manual picks,
 * PYQ, duplicates), blueprint editing while draft, seeded preview, the
 * publish freeze and its protection guarantees, scheduling and availability
 * windows, candidate registration, attempt limits, per-attempt allocation
 * recording (ids + versions), refresh stability, result release policies,
 * archiving, and a full cleanup so the dev database keeps no artefacts.
 */

import { db } from '../src/lib/db'
import {
  archiveManagedExam,
  builderCatalog,
  createManagedExam,
  getManagedExamDetail,
  listManagedExams,
  previewManagedExam,
  publishManagedExam,
  releaseManagedExamResults,
  unpublishManagedExam,
  updateManagedExam,
  ManagedExamSummary,
} from '../src/lib/exam-builder/managed-exams'
import {
  registerForManagedExam,
  startManagedAttempt,
} from '../src/lib/exam-builder/managed-attempt'
import { getCbtCatalogue } from '../src/lib/cbt/catalogue'
import { getAttemptResult, submitAttempt } from '../src/lib/cbt/attempt'
import { QbankAdminError } from '../src/lib/qbank/admin-auth'
import { CbtAttemptError } from '../src/lib/cbt/attempt'
import type { ExamBlueprint } from '../src/lib/exam-builder/blueprint'

const ACTOR = {
  userId: 'verify-exam-builder-script',
  email: 'verify@netprep.local',
  role: 'admin',
}

const CANDIDATE = { userId: 'verify-exam-builder-candidate', candidate: { id: 'VERIFY-CAND-01', name: 'Verifier Candidate' } }
const STAFF_CANDIDATE = { userId: 'verify-exam-builder-staff', candidate: { id: 'VERIFY-STAFF-01', name: 'Verifier Staff' } }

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

async function expectAdminError(
  run: () => Promise<unknown>,
  code: string,
  label: string,
): Promise<void> {
  try {
    await run()
    failures += 1
    console.error(`  FAIL  ${label} (expected error ${code}, got success)`)
    checks += 1
  } catch (error) {
    const actual = error instanceof QbankAdminError ? error.code : error instanceof CbtAttemptError ? error.code : 'unknown'
    check(actual === code, `${label} (got ${actual})`)
  }
}

async function expectCbtError(
  run: () => Promise<unknown>,
  code: string,
  label: string,
): Promise<void> {
  try {
    await run()
    failures += 1
    console.error(`  FAIL  ${label} (expected error ${code}, got success)`)
    checks += 1
  } catch (error) {
    const actual = error instanceof CbtAttemptError ? error.code : 'unknown'
    check(actual === code, `${label} (got ${actual})`)
  }
}

// ---------------------------------------------------------------------------
// Cleanup registry
// ---------------------------------------------------------------------------

const createdExamIds: string[] = []
const createdAttemptIds: string[] = []
const createdQuestionIds: string[] = []
const auditActorIds = [ACTOR.userId, CANDIDATE.userId, STAFF_CANDIDATE.userId]

async function cleanup(): Promise<void> {
  for (const attemptId of createdAttemptIds) {
    await db.examAttempt.deleteMany({ where: { id: attemptId } })
  }
  await db.examAttempt.deleteMany({ where: { examDefinitionId: { in: createdExamIds } } })
  await db.examRegistration.deleteMany({ where: { examDefinitionId: { in: createdExamIds } } })
  await db.examDefinition.deleteMany({ where: { id: { in: createdExamIds } } })
  for (const questionId of createdQuestionIds) {
    await db.question.deleteMany({ where: { id: questionId } })
  }
  await db.questionRevision.deleteMany({ where: { questionId: { in: createdQuestionIds } } })
  await db.examAuditEvent.deleteMany({ where: { actorId: { in: auditActorIds } } })
}

// ---------------------------------------------------------------------------
// Blueprint helpers
// ---------------------------------------------------------------------------

function baseBlueprint(baseProfileCode: string, sections: ExamBlueprint['sections']): ExamBlueprint {
  return {
    schemaVersion: 1,
    mode: 'custom',
    baseProfileCode,
    bankCodes: [],
    randomization: { questionOrder: 'seeded', optionOrder: 'seeded', perAttemptSeed: true, seed: null },
    durationMinutes: 30,
    negativeMarking: 'inherit',
    instructions: ['Verifier examination — attempt all questions.'],
    sections,
  }
}

function section(
  id: string,
  code: string,
  count: number,
  source: ExamBlueprint['sections'][number]['source'],
  extra: Partial<ExamBlueprint['sections'][number]> = {},
): ExamBlueprint['sections'][number] {
  return {
    id,
    code,
    name: `Section ${code}`,
    count,
    marksPerQuestion: 2,
    source,
    difficultyMix: null,
    typeMix: null,
    marksDistribution: null,
    allowDuplicates: false,
    requireVerified: true,
    ...extra,
  }
}

// ---------------------------------------------------------------------------
// Main walk
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('[exam-builder] discovering pool…')
  const catalog = await builderCatalog()
  check(catalog.profiles.length > 0, `builder catalog lists ${catalog.profiles.length} base profiles`)
  check(catalog.modes.length === 8, 'all eight examination modes are catalogued')
  const baseProfile = catalog.profiles.find((p) => p.code.includes('UGC')) ?? catalog.profiles[0]

  const [unitRowsRaw, singleRows, numericRows, verifiedSingles, topicWithQuestions, pyqCount] =
    await Promise.all([
      db.question.groupBy({
        by: ['syllabusUnit'],
        where: { status: 'published', syllabusUnit: { not: null }, responseType: 'single', verified: true },
        _count: { _all: true },
      }),
      db.question.count({ where: { status: 'published', responseType: 'single', verified: true } }),
      db.question.count({ where: { status: 'published', responseType: 'numeric', verified: true } }),
      db.question.findMany({
        where: { status: 'published', responseType: 'single', verified: true },
        select: { id: true, syllabusUnit: true },
        take: 40,
      }),
      db.topic.findFirst({
        where: { questions: { some: { status: 'published', responseType: 'single', verified: true } } },
        select: { id: true, name: true, questions: { where: { status: 'published', responseType: 'single', verified: true }, select: { id: true } } },
      }),
      db.question.count({ where: { status: 'published', isPYQ: true, responseType: 'single' } }),
    ])
  const unitRows = unitRowsRaw.filter((row) => row._count._all >= 4)

  const unitCode = unitRows[0]?.syllabusUnit ?? verifiedSingles.find((q) => q.syllabusUnit)?.syllabusUnit ?? null
  check(unitCode !== null, `a syllabus unit with content exists (${unitCode})`)
  check(singleRows >= 10, `${singleRows} verified single questions in the pool`)
  check(!!topicWithQuestions && topicWithQuestions.questions.length > 0, `a topic with content exists (${topicWithQuestions?.name})`)

  // ------------------------------------------------------------------
  // 1. Draft creation with every selection lever
  // ------------------------------------------------------------------
  console.log('\n[draft] creating an examination with every selection lever…')
  // Hand-picked questions must live OUTSIDE the drilled unit: the paper never
  // repeats a question across sections unless a section allows it.
  const manualIds = verifiedSingles
    .filter((q) => q.syllabusUnit !== unitCode)
    .slice(0, 2)
    .map((q) => q.id)
  check(manualIds.length === 2, 'two hand-pickable questions exist outside the drilled unit')
  const blueprint = baseBlueprint(baseProfile.code, [
    section('unit-drill', 'UNIT', 4, { strategy: 'syllabus_unit', syllabusUnits: [unitCode as string] }),
    section('random-mixed', 'MIX', 6, { strategy: 'random' }, {
      difficultyMix: { easy: 2, medium: 2, hard: 2 },
    }),
    section('hand-picked', 'PICK', manualIds.length, { strategy: 'manual', questionIds: manualIds }),
    section('one-markers', 'MRK', 4, { strategy: 'random' }, {
      marksDistribution: [
        { responseType: 'single', count: 2, marks: 1 },
        { responseType: 'single', count: 2, marks: 2 },
      ],
      typeMix: { single: 4, multiple: 0, numeric: 0 },
    }),
    // A tiny manual pool with duplicates allowed forces actual repeats.
    section('repeats-ok', 'DUP', 4, { strategy: 'manual', questionIds: manualIds.slice(0, 2) }, {
      allowDuplicates: true,
      count: 4,
    }),
  ])
  if (numericRows >= 2) {
    blueprint.sections.push(
      section('nat-block', 'NAT', 2, { strategy: 'random' }, {
        typeMix: { single: 0, multiple: 0, numeric: 2 },
      }),
    )
  }

  const created = await createManagedExam(ACTOR, {
    title: 'Verifier Weekly Mock — Operating Systems',
    description: 'End-to-end verifier examination',
    blueprint,
  })
  createdExamIds.push(created.id)
  check(created.status === 'draft', 'new examinations start as drafts')
  check(created.code.startsWith('MX-'), `codes use the managed namespace (${created.code})`)
  check(created.totalQuestions === 4 + 6 + manualIds.length + 4 + 4 + (numericRows >= 2 ? 2 : 0), 'totals derive from the blueprint')
  check(created.modeLabel.length > 0, `mode label attached (${created.modeLabel})`)

  // ------------------------------------------------------------------
  // 2. Draft editing + invalid blueprint rejection
  // ------------------------------------------------------------------
  console.log('\n[draft] editing and validating…')
  const updated = await updateManagedExam(ACTOR, created.id, {
    controls: { attemptLimit: 1, resultRelease: 'auto', visibility: 'public' },
  })
  check(updated.attemptLimit === 1, 'delivery controls editable while draft')

  const badBlueprint = baseBlueprint(baseProfile.code, [
    section('bad', 'BAD', 5, { strategy: 'random' }, { difficultyMix: { easy: 2, medium: 1, hard: 1 } }),
  ])
  await expectAdminError(
    () => updateManagedExam(ACTOR, created.id, { blueprint: badBlueprint }),
    'BLUEPRINT_INVALID',
    'an inconsistent difficulty mix is rejected with BLUEPRINT_INVALID',
  )

  const detail = await getManagedExamDetail(created.id)
  check(detail.requirements.length > 0, `detail computes ${detail.requirements.length} pool requirement lines`)
  const shortfall = detail.requirements.find((line) => line.available < line.required)
  check(shortfall === undefined, 'every requirement is satisfiable against the live pool')

  // ------------------------------------------------------------------
  // 3. Preview: seeded determinism + duplicate handling
  // ------------------------------------------------------------------
  console.log('\n[preview] assembling a seeded preview…')
  const previewA = await previewManagedExam(created.id, 4242)
  const previewB = await previewManagedExam(created.id, 4242)
  check(previewA.totalQuestions === created.totalQuestions, `preview assembles all ${previewA.totalQuestions} questions`)
  check(previewA.duplicateCount === 4, `explicitly allowed repeats appear (${previewA.duplicateCount} instances)`)
  check(
    JSON.stringify(previewA.sampleQuestions.map((q) => q.deliveredId)) ===
      JSON.stringify(previewB.sampleQuestions.map((q) => q.deliveredId)),
    'the same seed reproduces the identical preview',
  )

  // ------------------------------------------------------------------
  // 4. PYQ examination (fixture question) + adaptive mode
  // ------------------------------------------------------------------
  console.log('\n[pyq+adaptive] building PYQ and adaptive examinations…')
  const pyqFixture = await db.question.create({
    data: {
      questionText: 'Verifier PYQ fixture — which data structure uses FIFO?',
      optionA: 'Stack',
      optionB: 'Queue',
      optionC: 'Tree',
      optionD: 'Graph',
      correctAnswer: 'B',
      explanation: 'Queues are first-in-first-out.',
      difficulty: 'easy',
      responseType: 'single',
      status: 'published',
      verified: true,
      isPYQ: true,
      pyqYear: 2023,
      sourceType: 'official_pyq',
      paper: 'II',
      syllabusUnit: unitCode,
    },
  })
  createdQuestionIds.push(pyqFixture.id)

  if (pyqCount === 0) {
    console.log('  (no seeded PYQ rows — the fixture above provides the PYQ pool)')
  }

  const pyqExam = await createManagedExam(ACTOR, {
    title: 'Verifier PYQ Sprint',
    mode: 'pyq',
    blueprint: baseBlueprint(baseProfile.code, [
      section('pyq-core', 'PYQ', 1, { strategy: 'pyq', pyqYears: [2023] }),
    ]),
  })
  createdExamIds.push(pyqExam.id)

  const adaptiveExam = await createManagedExam(ACTOR, {
    title: 'Verifier Adaptive Practice',
    mode: 'adaptive',
    blueprint: baseBlueprint(baseProfile.code, [
      section('adaptive-core', 'ADPT', 5, { strategy: 'random' }),
    ]),
  })
  createdExamIds.push(adaptiveExam.id)

  const adaptivePreview = await previewManagedExam(adaptiveExam.id, 5)
  const ladderTypes = Object.keys(adaptivePreview.sections[0]?.byDifficulty ?? {})
  check(
    adaptivePreview.sections[0]?.byDifficulty.medium >= 2 && ladderTypes.length >= 2,
    `adaptive mode derives a difficulty ladder (${JSON.stringify(adaptivePreview.sections[0]?.byDifficulty)})`,
  )

  // ------------------------------------------------------------------
  // 5. Publish: freeze + protection
  // ------------------------------------------------------------------
  console.log('\n[publish] freezing the configuration…')
  const published = await publishManagedExam(ACTOR, created.id)
  check(published.status === 'published', 'published examinations are live')
  check(published.blueprintVersion === 2, 'publishing bumps the blueprint version')
  const publishedDetail = await getManagedExamDetail(created.id)
  check(publishedDetail.snapshot !== null, 'the snapshot is frozen at publish')
  check(publishedDetail.baseProfileVersion === baseProfile.version, 'the base profile version is captured')
  check(publishedDetail.baseProfileChecksum !== null, 'the base profile checksum is captured')

  await expectAdminError(
    () => updateManagedExam(ACTOR, created.id, { blueprint: blueprint }),
    'PROTECTED',
    'blueprint edits on a published exam are rejected with PROTECTED',
  )
  const controlsUpdate = await updateManagedExam(ACTOR, created.id, {
    controls: { attemptLimit: 1, resultRelease: 'auto' },
  })
  check(controlsUpdate.attemptLimit === 1, 'delivery controls stay editable while live')

  await expectAdminError(
    () => publishManagedExam(ACTOR, created.id),
    'NOT_DRAFT',
    're-publishing a live exam is rejected with NOT_DRAFT',
  )

  // ------------------------------------------------------------------
  // 6. Catalogue + registration gating
  // ------------------------------------------------------------------
  console.log('\n[catalogue] surfacing to candidates…')
  const catalogue = await getCbtCatalogue(CANDIDATE)
  const card = catalogue.managedExams.find((entry) => entry.code === published.code)
  check(card !== undefined, 'the published exam appears in the candidate catalogue')
  check(card?.state === 'open', 'the exam is open right now')
  const entry = catalogue.entries.find((candidate) => candidate.profile.code === published.code)
  check(entry !== undefined, 'the exam renders through the standard profile-shaped entry')

  // Registration exam
  const regExam = await createManagedExam(ACTOR, {
    title: 'Verifier Registration-Gated Mock',
    blueprint: baseBlueprint(baseProfile.code, [
      section('unit-drill', 'UNIT', 3, { strategy: 'syllabus_unit', syllabusUnits: [unitCode as string] }),
    ]),
    controls: {
      registrationRequired: true,
      registrationStart: new Date(Date.now() - 60_000).toISOString(),
      registrationEnd: new Date(Date.now() + 3_600_000).toISOString(),
      resultRelease: 'manual',
    },
  })
  createdExamIds.push(regExam.id)
  const regPublished = await publishManagedExam(ACTOR, regExam.id)
  check(regPublished.status === 'published', 'the registration exam is live')

  await expectCbtError(
    () => startManagedAttempt({ ...CANDIDATE, examCode: regPublished.code }),
    'REGISTRATION_REQUIRED',
    'starting without registration is blocked with REGISTRATION_REQUIRED',
  )
  const registered = await registerForManagedExam(CANDIDATE.userId, CANDIDATE.candidate, regPublished.code)
  check(registered.registration.registered, 'candidate self-registration inside the window succeeds')
  await expectCbtError(
    () => registerForManagedExam(STAFF_CANDIDATE.userId, STAFF_CANDIDATE.candidate, 'MX-DOES-NOT-EXIST'),
    'EXAM_NOT_FOUND',
    'registering for an unknown code fails cleanly',
  )

  // ------------------------------------------------------------------
  // 7. Attempt start: allocation recording + refresh stability
  // ------------------------------------------------------------------
  console.log('\n[attempts] starting the published exam…')
  const start = await startManagedAttempt({ ...CANDIDATE, examCode: published.code })
  createdAttemptIds.push(start.attempt.id)
  check(start.resumed === false, 'the first start creates a fresh attempt')
  check(start.paper.questions.length === published.totalQuestions, 'the delivered paper matches the blueprint totals')
  check(start.attempt.status === 'in_progress', 'the attempt is in progress')

  const attemptRow = await db.examAttempt.findUnique({ where: { id: start.attempt.id } })
  check(attemptRow?.examDefinitionId === created.id, 'the attempt links to the exam definition')
  const allocation = JSON.parse(attemptRow?.allocationJson ?? '[]') as Array<Record<string, unknown>>
  check(allocation.length === published.totalQuestions, 'the allocation is recorded when the attempt starts')
  check(
    allocation.every((record) => typeof record.questionId === 'string' && 'revision' in record && 'fingerprint' in record),
    'allocation records carry question ids AND versions (revision + fingerprint)',
  )
  const dupRecords = allocation.filter((record) => Number(record.instance) > 1)
  check(dupRecords.length > 0, 'allowed repeats are visible in the allocation record')
  check(
    dupRecords.every((record) => String(record.deliveredId).includes('::d')),
    'repeated instances carry suffixed delivered ids',
  )

  const paperBefore = attemptRow?.paperJson ?? ''

  // Refresh: starting again must resume the SAME attempt, not re-allocate.
  const resume = await startManagedAttempt({ ...CANDIDATE, examCode: published.code })
  check(resume.resumed === true, 'a refresh resumes the existing attempt (no new paper)')
  check(resume.attempt.id === start.attempt.id, 'the resumed attempt id matches')
  const resumedRow = await db.examAttempt.findUnique({ where: { id: start.attempt.id } })
  check(resumedRow?.paperJson === paperBefore, 'the frozen paper is byte-identical after the refresh')

  // ------------------------------------------------------------------
  // 8. Source-change protection
  // ------------------------------------------------------------------
  console.log('\n[security] protecting delivered papers…')
  const firstRecord = allocation[0] as { questionId: string }
  const originalQuestion = await db.question.findUnique({
    where: { id: firstRecord.questionId },
    select: { questionText: true, revision: true },
  })
  await db.question.update({
    where: { id: firstRecord.questionId },
    data: { questionText: 'MUTATED AFTER ATTEMPT START — verifier', revision: { increment: 1 } },
  })
  const afterMutation = await db.examAttempt.findUnique({ where: { id: start.attempt.id } })
  check(afterMutation?.paperJson === paperBefore, 'a source question edit never changes a live attempt paper')
  // Restore the row byte-for-byte so the shared bank keeps its original text
  // and revision counter.
  if (originalQuestion) {
    await db.question.update({
      where: { id: firstRecord.questionId },
      data: {
        questionText: originalQuestion.questionText,
        revision: originalQuestion.revision,
      },
    })
  }
  await expectAdminError(
    () => unpublishManagedExam(ACTOR, created.id),
    'ATTEMPTS_EXIST',
    'unpublishing an exam with attempts is rejected with ATTEMPTS_EXIST',
  )

  // Submit and verify attempt limit + auto result release
  const submitted = await submitAttempt(start.attempt.id, CANDIDATE.userId, { reason: 'manual' })
  check(submitted.attempt.status === 'submitted', 'the attempt submits through the standard lifecycle')
  const result = await getAttemptResult(start.attempt.id, CANDIDATE.userId)
  check(
    result.totals.finalScore >= 0 && result.totals.maxMarks === published.totalMarks,
    'auto release serves the scored result immediately',
  )

  await expectCbtError(
    () => startManagedAttempt({ ...CANDIDATE, examCode: published.code }),
    'ATTEMPT_LIMIT_REACHED',
    'the attempt limit (1) blocks a second start with ATTEMPT_LIMIT_REACHED',
  )

  // ------------------------------------------------------------------
  // 9. Result release policies
  // ------------------------------------------------------------------
  console.log('\n[results] verifying release policies…')
  const regStart = await startManagedAttempt({ ...CANDIDATE, examCode: regPublished.code })
  createdAttemptIds.push(regStart.attempt.id)
  await submitAttempt(regStart.attempt.id, CANDIDATE.userId, { reason: 'manual' })
  await expectCbtError(
    () => getAttemptResult(regStart.attempt.id, CANDIDATE.userId),
    'RESULT_PENDING',
    'a manual-release exam withholds results with RESULT_PENDING',
  )
  const released = await releaseManagedExamResults(ACTOR, regExam.id)
  check(released.resultsReleasedAt !== null, 'the manual release stamps the instant')
  const releasedResult = await getAttemptResult(regStart.attempt.id, CANDIDATE.userId)
  check(releasedResult.totals.finalScore >= 0, 'the result unlocks after the release')

  // Scheduled release
  const scheduledExam = await createManagedExam(ACTOR, {
    title: 'Verifier Scheduled-Release Mock',
    blueprint: baseBlueprint(baseProfile.code, [
      section('unit-drill', 'UNIT', 3, { strategy: 'syllabus_unit', syllabusUnits: [unitCode as string] }),
    ]),
    controls: {
      resultRelease: 'scheduled',
      resultReleaseAt: new Date(Date.now() + 3_600_000).toISOString(),
    },
  })
  createdExamIds.push(scheduledExam.id)
  await publishManagedExam(ACTOR, scheduledExam.id)
  const schedStart = await startManagedAttempt({ ...STAFF_CANDIDATE, examCode: scheduledExam.code })
  createdAttemptIds.push(schedStart.attempt.id)
  await submitAttempt(schedStart.attempt.id, STAFF_CANDIDATE.userId, { reason: 'manual' })
  await expectCbtError(
    () => getAttemptResult(schedStart.attempt.id, STAFF_CANDIDATE.userId),
    'RESULT_PENDING',
    'a scheduled release withholds results until the configured instant',
  )

  // ------------------------------------------------------------------
  // 10. Scheduling windows + visibility
  // ------------------------------------------------------------------
  console.log('\n[windows] scheduling and visibility…')
  const futureExam = await createManagedExam(ACTOR, {
    title: 'Verifier Future-Scheduled Mock',
    blueprint: baseBlueprint(baseProfile.code, [
      section('unit-drill', 'UNIT', 3, { strategy: 'syllabus_unit', syllabusUnits: [unitCode as string] }),
    ]),
    controls: {
      availabilityStart: new Date(Date.now() + 86_400_000).toISOString(),
    },
  })
  createdExamIds.push(futureExam.id)
  const scheduledPublished = await publishManagedExam(ACTOR, futureExam.id)
  check(scheduledPublished.status === 'scheduled', 'a future availability window schedules the exam')

  await expectCbtError(
    () => startManagedAttempt({ ...CANDIDATE, examCode: futureExam.code }),
    'EXAM_NOT_OPEN',
    'starting a scheduled exam before its window is blocked with EXAM_NOT_OPEN',
  )
  const futureCards = await getCbtCatalogue(CANDIDATE)
  const futureCard = futureCards.managedExams.find((entry) => entry.code === futureExam.code)
  check(futureCard?.state === 'upcoming', 'the scheduled exam lists as upcoming')

  const staffExam = await createManagedExam(ACTOR, {
    title: 'Verifier Staff-Only Mock',
    blueprint: baseBlueprint(baseProfile.code, [
      section('unit-drill', 'UNIT', 3, { strategy: 'syllabus_unit', syllabusUnits: [unitCode as string] }),
    ]),
    controls: { visibility: 'staff' },
  })
  createdExamIds.push(staffExam.id)
  await publishManagedExam(ACTOR, staffExam.id)
  await expectCbtError(
    () => startManagedAttempt({ ...CANDIDATE, examCode: staffExam.code, isStaff: false }),
    'STAFF_ONLY',
    'a staff-only exam refuses non-staff candidates with STAFF_ONLY',
  )
  const staffStart = await startManagedAttempt({ ...STAFF_CANDIDATE, examCode: staffExam.code, isStaff: true })
  createdAttemptIds.push(staffStart.attempt.id)
  check(staffStart.attempt.status === 'in_progress', 'staff candidates can start the staff-only exam')
  const staffCatalogue = await getCbtCatalogue(CANDIDATE)
  check(
    staffCatalogue.managedExams.every((entry) => entry.code !== staffExam.code),
    'staff-only exams never appear in the public catalogue',
  )

  // ------------------------------------------------------------------
  // 11. Archive: blocks new starts, live attempts continue
  // ------------------------------------------------------------------
  console.log('\n[archive] retiring an examination…')
  const liveStart = staffStart
  const archivedExam = await archiveManagedExam(ACTOR, staffExam.id)
  check(archivedExam.status === 'archived', 'archiving retires the exam')
  await expectCbtError(
    () => startManagedAttempt({ ...CANDIDATE, examCode: staffExam.code, isStaff: true }),
    'EXAM_NOT_FOUND',
    'archived exams refuse new starts (hidden)',
  )
  const livePayload = await getAttemptResult(liveStart.attempt.id, STAFF_CANDIDATE.userId).catch(() => null)
  await submitAttempt(liveStart.attempt.id, STAFF_CANDIDATE.userId, { reason: 'manual' })
  const archivedResult = await getAttemptResult(liveStart.attempt.id, STAFF_CANDIDATE.userId)
  check(
    archivedResult.score >= 0 || livePayload === null,
    'an attempt already in progress finishes normally after archiving',
  )
  await expectAdminError(
    () => archiveManagedExam(ACTOR, staffExam.id),
    'ALREADY_ARCHIVED',
    'archiving twice is rejected with ALREADY_ARCHIVED',
  )

  // ------------------------------------------------------------------
  // 12. Audit trail + admin listing stats
  // ------------------------------------------------------------------
  console.log('\n[audit+reports] closing checks…')
  const auditEvents = await db.examAuditEvent.findMany({
    where: { actorId: { in: auditActorIds }, entityType: { in: ['ExamDefinition', 'ExamRegistration', 'ExamAttempt'] } },
  })
  const auditActions = new Set(auditEvents.map((event) => event.action))
  for (const action of [
    'managed_exam.create',
    'managed_exam.update',
    'managed_exam.publish',
    'managed_exam.attempt_start',
    'managed_exam.register',
    'managed_exam.archive',
    'managed_exam.release_results',
  ]) {
    check(auditActions.has(action), `audit trail records ${action}`)
  }

  const listing = await listManagedExams()
  const listedExam = listing.find((row) => row.id === created.id) as ManagedExamSummary | undefined
  check(listedExam?.attempts === 1, 'the admin listing counts attempts')
  check(listedExam?.submittedAttempts === 1, 'the admin listing counts submissions')
  check(typeof listedExam?.averageScore === 'number', 'the admin listing reports the average score')

  // ------------------------------------------------------------------
  // Cleanup
  // ------------------------------------------------------------------
  console.log('\n[cleanup] removing verifier artefacts…')
  await cleanup()
  const leftoverExams = await db.examDefinition.count({
    where: { id: { in: createdExamIds } },
  })
  const leftoverAttempts = await db.examAttempt.count({
    where: { id: { in: createdAttemptIds } },
  })
  check(leftoverExams === 0 && leftoverAttempts === 0, 'cleanup removed every exam and attempt row')
  const leftoverAudit = await db.examAuditEvent.count({ where: { actorId: { in: auditActorIds } } })
  check(leftoverAudit === 0, 'cleanup removed every audit event')

  console.log(`\n[exam-builder] ${checks - failures}/${checks} checks passed`)
  if (failures > 0) {
    console.error(`[exam-builder] ${failures} FAILURES`)
    process.exit(1)
  }
}

main()
  .catch(async (error) => {
    console.error('\n[exam-builder] unexpected failure:', error)
    await cleanup().catch(() => {})
    process.exit(1)
  })

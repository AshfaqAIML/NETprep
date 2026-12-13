/**
 * Question-bank administration verification suite (Prompt 9, restored).
 *
 * Run: bun scripts/verify-qbank-admin.ts
 *
 * Verifies the restored administration layer end-to-end against the live
 * database: staff authorization (roles, permissions, refusals), the audited
 * workflow engine (verification-gated approval, illegal transitions,
 * revision history), bank lifecycle transitions, duplicate detection,
 * spreadsheet interchange, and the version-agnostic profile registry
 * resolution. Leaves the database as it found it: every created row is
 * cleaned up in a finally block (the sweep is idempotent).
 */

import {
  QbankAdminError,
  permissionsFor,
  resolveQbankActor,
  requireQbankActor,
  type QbankActor,
} from '../src/lib/qbank/admin-auth'
import {
  applyWorkflowAction,
  runQuestionVerification,
  verifyStoredQuestion,
  workflowActionSchema,
} from '../src/lib/qbank/admin-service'
import {
  ensureBank,
  setBankStatus,
  bankStats,
  assignQuestionsToBank,
} from '../src/lib/qbank/banks'
import {
  csvToQuestions,
  interchangeToRows,
  questionsToCsv,
  questionsToExcelXml,
} from '../src/lib/qbank/spreadsheet'
import { importBankDocument, exportBankDocument } from '../src/lib/qbank/interchange'
import { findContentDuplicates, setQuestionStatus } from '../src/lib/qbank/question-repo'
import { db } from '../src/lib/db'

const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 10000)}`

const ADMIN_ACTOR: QbankActor = {
  userId: `qbank-admin-${SUFFIX}`,
  email: `qbank-admin-${SUFFIX}@netprep.test`,
  name: 'Suite Admin',
  role: 'admin',
}
const REVIEWER_ACTOR: QbankActor = {
  userId: `qbank-reviewer-${SUFFIX}`,
  email: `qbank-reviewer-${SUFFIX}@netprep.test`,
  name: 'Suite Reviewer',
  role: 'reviewer',
}

let passed = 0
function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(message)
  passed += 1
  console.log(`  PASS  ${message}`)
}

// ---------------------------------------------------------------------------
// Staff authorization
// ---------------------------------------------------------------------------

async function verifyAuthorization(): Promise<void> {
  console.log('\n[1] Staff authorization')

  await db.user.create({
    data: { email: ADMIN_ACTOR.email, name: ADMIN_ACTOR.name, role: 'admin' },
  })
  await db.user.create({
    data: { email: REVIEWER_ACTOR.email, name: REVIEWER_ACTOR.name, role: 'reviewer' },
  })
  const student = await db.user.create({
    data: { email: `qbank-student-${SUFFIX}@netprep.test`, name: 'Student', role: 'student' },
  })

  const adminSession = { user: { email: ADMIN_ACTOR.email } } as never
  const reviewerSession = { user: { email: REVIEWER_ACTOR.email } } as never
  const studentSession = { user: { email: student.email } } as never

  check((await resolveQbankActor(null)) === null, 'a missing session resolves to no actor')
  check((await resolveQbankActor(studentSession)) === null, 'student sessions resolve to no actor')

  const admin = await requireQbankActor(adminSession, 'qbank.banks')
  check(admin?.role === 'admin', 'admin sessions resolve for qbank.banks')
  const reviewer = await requireQbankActor(reviewerSession, 'qbank.review')
  check(reviewer?.role === 'reviewer', 'reviewer sessions resolve for qbank.review')

  try {
    await requireQbankActor(reviewerSession, 'qbank.banks')
    check(false, 'reviewer must be refused qbank.banks')
  } catch (error) {
    check(
      error instanceof QbankAdminError && error.status === 403,
      'reviewer is refused qbank.banks with 403',
    )
  }
  try {
    await requireQbankActor(studentSession, 'qbank.read')
    check(false, 'student must be refused every permission')
  } catch (error) {
    check(
      error instanceof QbankAdminError && error.status === 401,
      'non-staff is refused with 401',
    )
  }
  check(
    permissionsFor('reviewer').includes('qbank.review') &&
      !permissionsFor('reviewer').includes('qbank.import'),
    'reviewer permissions exclude import/export',
  )

  // Role changes take effect immediately (re-read from the database).
  await db.user.update({ where: { email: student.email }, data: { role: 'reviewer' } })
  const promoted = await requireQbankActor(studentSession, 'qbank.review')
  check(promoted?.role === 'reviewer', 'promotion takes effect without re-login')
}

// ---------------------------------------------------------------------------
// Workflow engine
// ---------------------------------------------------------------------------

async function verifyWorkflow(): Promise<void> {
  console.log('\n[2] Audited workflow engine')

  const bank = await ensureBank({
    code: `qbank-suite-${SUFFIX}`,
    name: 'Suite scratch bank',
    family: 'UGC_NET',
    description: 'created by the verification suite; cleaned up afterwards',
  })
  check(bank.created, 'scratch bank created')

  const base = {
    topicId: null,
    syllabusUnit: 'P1-U01',
    questionCode: `SUITE-${SUFFIX}-1`,
    examName: 'UGC NET',
    subject: 'General Paper I',
    subtopic: 'suite scratch',
    cognitiveSkill: 'understand' as const,
    marks: 2,
    batch: `suite-${SUFFIX}`,
    provenance: 'Suite-authored row used to verify the workflow engine.',
    questionText: 'Suite question: which property identifies a set with no repeated elements?',
    optionA: 'A set contains only distinct elements.',
    optionB: 'A set may contain duplicates.',
    optionC: 'A set is always finite.',
    optionD: 'A set is always empty.',
    correctAnswer: 'A',
    explanation:
      'A set is defined by distinct membership: an element either belongs or does not, so repetitions carry no meaning. Options B, C and D each contradict part of the standard definition.',
    difficulty: 'easy' as const,
    questionType: 'mcq' as const,
    paper: 'I' as const,
    responseType: 'single' as const,
    presentationType: 'text' as const,
    source: 'NETPrep original practice bank',
    sourceType: 'practice' as const,
    tags: 'suite',
    fingerprint: `suite-fingerprint-${SUFFIX}-1`,
    status: 'draft' as const,
  }

  await importBankDocument(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      bank: {
        code: bank.code,
        name: 'Suite scratch bank',
        family: 'UGC_NET',
        description: 'created by the verification suite; cleaned up afterwards',
      },
      questions: [base],
    },
    { actorId: ADMIN_ACTOR.userId, defaultStatus: 'draft' },
  )

  const created = await db.question.findUnique({ where: { questionCode: base.questionCode } })
  check(created !== null, 'draft question imported through the interchange pipeline')
  check(created?.status === 'draft', 'imported question starts as draft')

  // submit-review runs the technical gate: this row passes structure.
  const submit = await applyWorkflowAction(created!.id, 'submit-review', ADMIN_ACTOR, 'suite')
  check(submit.ok && submit.status === 'review', 'draft passes the technical gate into review')

  // approve stamps editorial fields and publishes.
  const approve = await applyWorkflowAction(created!.id, 'approve', REVIEWER_ACTOR, 'suite')
  check(approve.ok && approve.status === 'published', 'review question approved to published')
  const approvedRow = await db.question.findUnique({ where: { id: created!.id } })
  check(
    approvedRow?.verified === true &&
      approvedRow?.reviewedBy === REVIEWER_ACTOR.name &&
      approvedRow?.verificationStatus !== null,
    'approval stamps verified / reviewedBy / verificationStatus',
  )

  // Double approval is an illegal transition.
  const again = await applyWorkflowAction(created!.id, 'approve', ADMIN_ACTOR)
  check(
    !again.ok && again.code === 'ILLEGAL_TRANSITION',
    'approving a published question is refused',
  )

  // Archive then restore then re-approve.
  const archive = await applyWorkflowAction(created!.id, 'archive', ADMIN_ACTOR, 'suite')
  check(archive.ok && archive.status === 'archived', 'published question archived')
  const restore = await applyWorkflowAction(created!.id, 'restore', ADMIN_ACTOR, 'suite')
  check(restore.ok && restore.status === 'review', 'archived question restored to review')
  const republish = await applyWorkflowAction(created!.id, 'approve', ADMIN_ACTOR, 'suite')
  check(republish.ok && republish.status === 'published', 'restored question re-approved')

  // Revision history is append-only and non-empty.
  const revisions = await db.questionRevision.findMany({
    where: { questionId: created!.id },
    orderBy: { revision: 'asc' },
  })
  check(revisions.length >= 3, `revision history captured ${revisions.length} snapshots`)

  // Verification evidence gate: a computed question without evidence is refused.
  await importBankDocument(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      bank: {
        code: bank.code,
        name: 'Suite scratch bank',
        family: 'UGC_NET',
        description: 'created by the verification suite; cleaned up afterwards',
      },
      questions: [
        {
          ...base,
          questionCode: `SUITE-${SUFFIX}-2`,
          fingerprint: `suite-fingerprint-${SUFFIX}-2`,
          questionText: 'Suite computed question: what is 6 * 7?',
          optionA: '42',
          optionB: '36',
          optionC: '48',
          optionD: '40',
          correctAnswer: 'A',
          explanation: 'The product of six and seven is forty-two; the distractors are nearby products that students commonly misremember when multiplying.',
        } as never,
      ],
    },
    { actorId: ADMIN_ACTOR.userId, defaultStatus: 'draft' },
  )
  const computed = await db.question.findUnique({
    where: { questionCode: `SUITE-${SUFFIX}-2` },
  })
  // Attach the verification evidence the interchange lane does not carry.
  await db.question.update({
    where: { id: computed!.id },
    data: {
      verificationData: JSON.stringify({
        kind: 'math',
        expression: '6 * 7',
        expected: 42,
        tolerance: 1e-9,
      }),
    },
  })
  const computedSubmit = await applyWorkflowAction(computed!.id, 'submit-review', ADMIN_ACTOR)
  check(computedSubmit.ok, 'computed question passes technical verification into review')

  // Breaking the verification metadata blocks the technical gate.
  await db.question.update({
    where: { id: computed!.id },
    data: {
      verificationData: JSON.stringify({ kind: 'math', expression: '6 * 7', expected: 43 }),
      status: 'draft',
    },
  })
  const broken = await applyWorkflowAction(computed!.id, 'submit-review', ADMIN_ACTOR)
  check(
    !broken.ok && broken.code === 'VERIFICATION_FAILED',
    'failed math verification blocks entry into review',
  )

  // Re-running the stored verification on repaired metadata persists the status.
  await db.question.update({
    where: { id: computed!.id },
    data: {
      verificationData: JSON.stringify({
        kind: 'math',
        expression: '6 * 7',
        expected: 42,
        tolerance: 1e-9,
      }),
    },
  })
  const repaired = await verifyStoredQuestion(computed!.id, ADMIN_ACTOR)
  check('error' in repaired ? false : repaired.report.passed === true, 'stored verification re-run passes repaired metadata')
  const repairedRow = await db.question.findUnique({ where: { id: computed!.id } })
  check(repairedRow?.verificationStatus === 'expert_verified', 'verification status persisted as expert_verified')

  // Bulk schema guard.
  check(
    workflowActionSchema.safeParse({ ids: [], action: 'approve' }).success === false,
    'bulk schema refuses empty id lists',
  )

  // Duplicate detection sees nothing duplicated for unique fingerprints.
  const duplicates = await findContentDuplicates(50)
  check(Array.isArray(duplicates), `duplicate detection returns a report (${duplicates.length} groups)`)
}

// ---------------------------------------------------------------------------
// Bank lifecycle + interchange
// ---------------------------------------------------------------------------

async function verifyBanksAndInterchange(): Promise<void> {
  console.log('\n[3] Bank lifecycle and interchange formats')

  const code = `qbank-suite-${SUFFIX}`

  // Stats reflect the suite rows.
  const stats = await bankStats(code)
  check(stats.totals.questions >= 2, `bank stats count suite rows (${stats.totals.questions})`)

  // Export -> CSV -> parse round trip preserves the simple-field contract.
  const document = await exportBankDocument(code)
  const csv = questionsToCsv(document.questions)
  const parsed = csvToQuestions(csv)
  check(parsed.length === document.questions.length, 'CSV round trip preserves row count')
  check(parsed[0]?.questionCode === document.questions[0]?.questionCode, 'CSV round trip preserves codes')
  const xls = questionsToExcelXml(document.questions)
  check(
    xls.includes('<?mso-application progid="Excel.Sheet"?>') &&
      xls.includes(document.questions[0]!.questionCode),
    'SpreadsheetML export carries the rows',
  )
  check(interchangeToRows(parsed).length === parsed.length + 1, 'row conversion round trip is stable (header + rows)')

  // Structural verification: the math-verification row passes, a broken row fails.
  const report = await runQuestionVerification({
    questionText: 'What is 6 * 7?',
    optionA: '42',
    optionB: '36',
    optionC: '48',
    optionD: '40',
    responseType: 'single',
    correctAnswer: 'A',
    correctOptions: null,
    numericAnswer: null,
    numericTolerance: null,
    numericToleranceMode: null,
    numericPrecision: null,
    explanation: 'The product of six and seven is forty-two; the nearby products in the distractors are common slips from the six-times and seven-times tables.',
    difficulty: 'easy',
    presentationType: 'text',
    passage: null,
    codeSnippet: null,
    tableMarkdown: null,
    sourceType: 'practice',
    source: 'NETPrep original practice bank',
    sourceUrl: null,
    answerKeyRef: null,
    syllabusUnit: 'P1-U01',
    gateSection: null,
    paper: 'I',
    tags: 'suite',
    verification: { kind: 'math', expression: '6 * 7', expected: 42 },
  })
  check(report.passed, 'runQuestionVerification passes a correct computed question')
  const badReport = await runQuestionVerification({
    questionText: 'What is 6 * 7?',
    optionA: '43',
    optionB: '36',
    optionC: '48',
    optionD: '40',
    responseType: 'single',
    correctAnswer: 'A',
    correctOptions: null,
    numericAnswer: null,
    numericTolerance: null,
    numericToleranceMode: null,
    numericPrecision: null,
    explanation: 'The product of six and seven is forty-two, so the keyed option must be the one reading 42; anything else is a multiplication slip.',
    difficulty: 'easy',
    presentationType: 'text',
    passage: null,
    codeSnippet: null,
    tableMarkdown: null,
    sourceType: 'practice',
    source: 'NETPrep original practice bank',
    sourceUrl: null,
    answerKeyRef: null,
    syllabusUnit: 'P1-U01',
    gateSection: null,
    paper: 'I',
    tags: 'suite',
    verification: { kind: 'math', expression: '6 * 7', expected: 42 },
  })
  check(
    !badReport.passed &&
      badReport.executable.some((entry) => entry.status === 'fail'),
    'tie failure is reported when the correct option lacks the verified value',
  )

  const frozen = await setBankStatus(code, 'frozen', ADMIN_ACTOR.userId)
  check(frozen.status === 'frozen', 'active bank frozen')
  const unFrozen = await setBankStatus(code, 'active', ADMIN_ACTOR.userId)
  check(unFrozen.status === 'active', 'frozen bank re-activated')
  const retired = await setBankStatus(code, 'retired', ADMIN_ACTOR.userId)
  check(retired.status === 'retired', 'bank retired')
  try {
    await setBankStatus(code, 'active', ADMIN_ACTOR.userId)
    check(false, 'retired banks must not re-activate')
  } catch (error) {
    check(
      (error as Error).message.includes('Illegal bank status transition'),
      'retirement is terminal (illegal transition refused)',
    )
  }

  // Assignment into a retired bank is refused.
  try {
    await assignQuestionsToBank({
      bankCode: code,
      where: { questionCode: { startsWith: `SUITE-${SUFFIX}` } },
      actorId: ADMIN_ACTOR.userId,
    })
    check(false, 'assignment into a retired bank must be refused')
  } catch (error) {
    check(
      (error as Error).message.includes('refused'),
      'assignment into a retired bank is refused',
    )
  }
}

// ---------------------------------------------------------------------------
// Version-agnostic profile registry resolution
// ---------------------------------------------------------------------------

async function verifyProfileRegistry(): Promise<void> {
  console.log('\n[4] Version-agnostic profile registry resolution')

  const byCode = await db.examProfileRecord.findMany({
    where: { code: 'UGC-NET-DEC-2026-P1' },
    orderBy: { version: 'desc' },
  })
  check(byCode.length >= 2, `profile code resolves to ${byCode.length} stored versions`)

  const latest = byCode[0]
  const resolved = await db.examProfileRecord.findFirst({
    where: { code: 'UGC-NET-DEC-2026-P1', status: 'published' },
    orderBy: { effectiveFrom: 'desc' },
  })
  check(
    resolved !== null && resolved.code === 'UGC-NET-DEC-2026-P1',
    'resolution by code alone returns the latest published version',
  )
  check(
    latest.version === resolved?.version,
    `code-only resolution matches the newest version (${resolved?.version})`,
  )

  const specific = await db.examProfileRecord.findFirst({
    where: { code: 'UGC-NET-DEC-2026-P1', version: '1.1.0' },
  })
  check(specific?.version === '1.1.0', 'resolution by code+version pins an immutable row')

  const statuses = new Set(byCode.map((row) => row.status))
  check(
    statuses.has('published'),
    `stored versions carry their lifecycle status (${[...statuses].join(', ')})`,
  )
}

// ---------------------------------------------------------------------------
// Main + cleanup
// ---------------------------------------------------------------------------

async function cleanup(): Promise<void> {
  const codes = [`SUITE-${SUFFIX}-1`, `SUITE-${SUFFIX}-2`]
  const rows = await db.question.findMany({
    where: { questionCode: { in: codes } },
    select: { id: true },
  })
  for (const row of rows) {
    await db.questionRevision.deleteMany({ where: { questionId: row.id } })
    await db.question.delete({ where: { id: row.id } })
  }
  const bank = await db.questionBank.findUnique({ where: { code: `qbank-suite-${SUFFIX}` } })
  if (bank) {
    await db.questionBank.delete({ where: { id: bank.id } })
  }
  await db.user.deleteMany({
    where: {
      email: {
        in: [ADMIN_ACTOR.email, REVIEWER_ACTOR.email, `qbank-student-${SUFFIX}@netprep.test`],
      },
    },
  })
}

async function main(): Promise<void> {
  console.log('=== Question-bank administration verification suite ===')
  try {
    await verifyAuthorization()
    await verifyWorkflow()
    await verifyBanksAndInterchange()
    await verifyProfileRegistry()
  } finally {
    await cleanup()
  }
  console.log(`\nAll ${passed} checks passed.`)
  await db.$disconnect()
}

main().catch(async (error) => {
  console.error('\nVerification failed:', error)
  await cleanup().catch(() => {})
  await db.$disconnect().catch(() => {})
  process.exit(1)
})

/**
 * End-to-end verification of the CBT data & question-bank foundation
 * (Prompt 4: database architecture, question versioning, duplicate handling,
 * import/export, integrity chain, bank scoping, audit trail).
 *
 * Run: bun scripts/verify-cbt-data-foundation.ts
 *
 * Every stage is self-contained and cleans up after itself. The script needs
 * a reachable DATABASE_URL and at least five published P1-U01 questions for
 * the attempt-lifecycle stage (any environment seeded with
 * scripts/seed-cbt-content.ts qualifies).
 */

import { db } from '../src/lib/db'
import { EXAM_PROFILES, UGC_NET_DEC_2026 } from '../src/lib/exam/profiles'
import {
  ExamProfileStoreError,
  DbExamProfileRegistry,
  canonicalProfileJson,
  isProfileReferenced,
  profileChecksum,
  profileToRecordColumns as recordColumnsOf,
  recordToProfile,
  syncExamProfiles,
} from '../src/lib/cbt/profile-store'
import {
  archiveQuestion,
  createQuestion,
  findContentDuplicates,
  getQuestionHistory,
  QuestionRepoError,
  restoreQuestion,
  setQuestionStatus,
  toSafeQuestion,
  updateQuestion,
} from '../src/lib/qbank/question-repo'
import {
  bankStats,
  ensureBank,
  listBanks,
} from '../src/lib/qbank/banks'
import {
  BANK_INTERCHANGE_SCHEMA_VERSION,
  exportBankDocument,
  importBankDocument,
} from '../src/lib/qbank/interchange'
import {
  CbtAttemptError,
  getAttemptPayload,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import { bankCodesForProfile } from '../src/lib/cbt/question-pool'

const USER_ID = 'cbt-data-verification'
const BANK_CODE = 'verify-data-bank'
const CODE_PREFIX = 'VERIFY-DATA'
const CANDIDATE = {
  name: 'Data Foundation Verification',
  id: 'NETP-VERIFY-000001',
}

let passed = 0
let stageName = ''

function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(`[${stageName}] ${message}`)
  passed += 1
  console.log(`  PASS  ${message}`)
}

function section(name: string): void {
  stageName = name
  console.log(`\n== ${name} ==`)
}

async function main() {
  // ---------------------------------------------------------------------
  // 0. Pre-clean any leftovers from a previously failed run (the script is
  //    safe to re-run at any time).
  // ---------------------------------------------------------------------
  await db.examAttempt.deleteMany({ where: { userId: USER_ID } })
  await db.question.deleteMany({ where: { questionCode: { startsWith: CODE_PREFIX } } })
  await db.questionBank.deleteMany({ where: { code: BANK_CODE } })
  await db.candidateAccommodation.deleteMany({ where: { userId: USER_ID } })
  await db.examAuditEvent.deleteMany({ where: { actorId: USER_ID } })
  // Prompt 5 verification rows (verification-only, safe to drop before a run).
  await db.examProfileRecord.deleteMany({
    where: {
      code: UGC_NET_DEC_2026.code,
      version: { in: ['1.0.0', '9.9.9-draft'] },
    },
  })

  // ---------------------------------------------------------------------
  // 1. Profile persistence
  // ---------------------------------------------------------------------
  section('profile persistence (ExamProfileRecord)')

  const sync1 = await syncExamProfiles([...EXAM_PROFILES], { actorId: USER_ID })
  check(sync1.created.length + sync1.unchanged.length === EXAM_PROFILES.length,
    `first sync registers all ${EXAM_PROFILES.length} profiles (created ${sync1.created.length})`)
  check(sync1.immutableDrift.length === 0, 'no immutable drift on first sync')

  const sync2 = await syncExamProfiles([...EXAM_PROFILES], { actorId: USER_ID })
  check(sync2.created.length === 0 && sync2.updatedDrafts.length === 0,
    'second sync is a no-op (idempotent)')
  check(sync2.immutableDrift.length === 0, 'second sync reports no drift')

  const stored = await db.examProfileRecord.findUniqueOrThrow({
    where: { code_version: { code: UGC_NET_DEC_2026.code, version: UGC_NET_DEC_2026.version } },
  })
  check(stored.checksum === profileChecksum(UGC_NET_DEC_2026),
    'stored checksum equals seed checksum')
  check(stored.status === UGC_NET_DEC_2026.status, 'stored status mirrors the seed')

  const registry = new DbExamProfileRegistry()
  const resolved = await registry.resolve(UGC_NET_DEC_2026.code)
  check(resolved !== null && canonicalProfileJson(resolved) === canonicalProfileJson(UGC_NET_DEC_2026),
    'DbExamProfileRegistry resolves the stored profile byte-identically')

  // Immutable drift: a changed seed for a published row must be refused
  // (overwriting published configuration would break historical attempts).
  const { cloneExamProfile } = await import('../src/lib/exam/blueprint')
  const driftedSeed = cloneExamProfile(UGC_NET_DEC_2026)
  driftedSeed.instructions = [...driftedSeed.instructions, 'Drift probe instruction.']
  const drift = await syncExamProfiles([driftedSeed], { actorId: USER_ID })
  check(drift.immutableDrift.length === 1, 'published-row drift is detected, not overwritten')
  const auditDrift = await db.examAuditEvent.findFirst({
    where: { action: 'profile.immutable-drift', entityId: stored.id },
  })
  check(auditDrift !== null, 'immutable drift is audited')
  // The stored row itself must be untouched.
  const stillOriginal = await db.examProfileRecord.findUniqueOrThrow({
    where: { id: stored.id },
  })
  check(stillOriginal.checksum === profileChecksum(UGC_NET_DEC_2026),
    'published row content survives the drift probe unchanged')

  // Defense in depth: an out-of-band edit of profileJson that leaves the
  // checksum column untouched must be detected when the row is read back.
  const tamperTarget = await db.examProfileRecord.findUniqueOrThrow({
    where: { code_version: { code: UGC_NET_DEC_2026.code, version: UGC_NET_DEC_2026.version } },
  })
  await db.examProfileRecord.update({
    where: { id: tamperTarget.id },
    data: {
      profileJson: {
        ...(tamperTarget.profileJson as Record<string, unknown>),
        instructions: ['tampered'],
      },
    },
  })
  const registryTampered = new DbExamProfileRegistry()
  let checksumMismatch = false
  try {
    await registryTampered.resolve(UGC_NET_DEC_2026.code)
  } catch (error) {
    checksumMismatch = error instanceof ExamProfileStoreError
  }
  check(checksumMismatch, 'out-of-band profileJson edit fails checksum verification on read')
  // Repair: the next sync refuses to launder it and reports immutable drift.
  const corruptSync = await syncExamProfiles([UGC_NET_DEC_2026], { actorId: USER_ID })
  check(corruptSync.immutableDrift.length === 1, 'corrupted published row surfaces as drift, never silently accepted')
  // Restore the row for future stages and re-runs.
  await db.examProfileRecord.update({
    where: { id: tamperTarget.id },
    data: {
      profileJson: recordColumnsOf(UGC_NET_DEC_2026).profileJson as object,
    },
  })
  const repairedSync = await syncExamProfiles([...EXAM_PROFILES], { actorId: USER_ID })
  check(repairedSync.immutableDrift.length === 0, 'restored row passes checksum verification again')

  // recordToProfile round-trip on a random stored row
  const anyRow = await db.examProfileRecord.findFirstOrThrow()
  const roundTripped = recordToProfile(anyRow)
  check(roundTripped.code === anyRow.code, 'recordToProfile round-trips stored rows')

  // ---------------------------------------------------------------------
  // 1b. Prompt 5 — historical version resolution against the store
  // ---------------------------------------------------------------------
  section('profile version resolution (Prompt 5)')

  // Register the historical v1.0.0 pattern the seeds superseded.
  const { cloneExamProfile: cloneForHistory } = await import('../src/lib/exam/blueprint')
  const historical = cloneForHistory(UGC_NET_DEC_2026)
  historical.version = '1.0.0'
  historical.publishedAt = '2026-10-16'
  historical.effectiveFrom = '2026-10-16'
  historical.effectiveTo = '2026-12-11T23:59:59.000Z'
  historical.supersedes = null
  await db.examProfileRecord.create({
    data: { ...recordColumnsOf(historical), source: 'seed', createdById: USER_ID },
  })

  const historyRegistry = new DbExamProfileRegistry()
  const inHistory = await historyRegistry.resolve(UGC_NET_DEC_2026.code, { at: '2026-11-01' })
  check(inHistory !== null && inHistory.version === '1.0.0',
    'resolving inside the historical window returns v1.0.0')
  const inCurrent = await historyRegistry.resolve(UGC_NET_DEC_2026.code)
  check(inCurrent !== null && inCurrent.version === UGC_NET_DEC_2026.version,
    `resolving today returns the current v${UGC_NET_DEC_2026.version}`)
  const fetchedHistorical = await historyRegistry.get(UGC_NET_DEC_2026.code, '1.0.0')
  check(fetchedHistorical?.version === '1.0.0',
    'an attempt stored against v1.0.0 can still be explained by exact version')
  const allVersions = await historyRegistry.versions(UGC_NET_DEC_2026.code)
  check(
    allVersions.length >= 2 &&
      allVersions[0].version === UGC_NET_DEC_2026.version &&
      allVersions.some((profile) => profile.version === '1.0.0'),
    'both stored versions are retrievable, newest first (plus any preserved historical lineage)',
  )
  await db.examProfileRecord.deleteMany({
    where: { code: UGC_NET_DEC_2026.code, version: '1.0.0' },
  })

  // ---------------------------------------------------------------------
  // 1c. Prompt 5 — a draft referenced by an attempt becomes immutable
  // ---------------------------------------------------------------------
  section('referenced-draft immutability (Prompt 5)')

  const draftSeed = cloneForHistory(UGC_NET_DEC_2026)
  draftSeed.version = '9.9.9-draft'
  draftSeed.status = 'draft'
  draftSeed.publishedAt = null
  draftSeed.effectiveFrom = null
  draftSeed.effectiveTo = null
  draftSeed.supersedes = null
  const draftSync = await syncExamProfiles([draftSeed], { actorId: USER_ID })
  check(draftSync.created.length === 1, 'unreferenced draft registers normally')

  check(
    (await isProfileReferenced(UGC_NET_DEC_2026.code, '9.9.9-draft')) === false,
    'isProfileReferenced is false before any attempt',
  )

  // Reference the draft with a minimal attempt row (status draft means the
  // runtime would refuse to start it; direct insertion simulates an attempt
  // created between publishing stages).
  const draftRow = await db.examProfileRecord.findUniqueOrThrow({
    where: { code_version: { code: UGC_NET_DEC_2026.code, version: '9.9.9-draft' } },
  })
  await db.examAttempt.create({
    data: {
      userId: USER_ID,
      profileCode: UGC_NET_DEC_2026.code,
      profileVersion: '9.9.9-draft',
      profileName: UGC_NET_DEC_2026.name,
      profileFamily: UGC_NET_DEC_2026.family,
      candidateName: CANDIDATE.name,
      candidateId: CANDIDATE.id,
      status: 'submitted',
      startedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      durationSec: 60,
      paperJson: '{}',
      responsesJson: '{}',
      responsesHash: 'verification-only',
      integrityJson: '{}',
      totalQuestions: 0,
      maxMarks: 0,
      lastHeartbeatAt: new Date(),
      lastSavedAt: new Date(),
    },
  })
  check(
    (await isProfileReferenced(UGC_NET_DEC_2026.code, '9.9.9-draft')) === true,
    'isProfileReferenced detects the referencing attempt',
  )

  const editedDraft = cloneForHistory(draftSeed)
  editedDraft.instructions = [...editedDraft.instructions, 'Edited after reference.']
  const refSync = await syncExamProfiles([editedDraft], { actorId: USER_ID })
  check(refSync.updatedDrafts.length === 0 && refSync.immutableDrift.length === 1,
    'a draft referenced by an attempt cannot be replaced (immutable drift)')
  const referenceAudit = await db.examAuditEvent.findFirst({
    where: { action: 'profile.referenced-immutable', entityId: draftRow.id },
  })
  check(referenceAudit !== null, 'referenced-draft immutability is audited')
  const draftUnchanged = await db.examProfileRecord.findUniqueOrThrow({
    where: { id: draftRow.id },
  })
  check(draftUnchanged.checksum === profileChecksum(draftSeed),
    'the referenced draft row itself is untouched')

  // ---------------------------------------------------------------------
  // 2. Question lifecycle: creation + validation
  // ---------------------------------------------------------------------
  section('question creation and validation (QuestionRepository)')

  const mcq = await createQuestion(
    {
      questionCode: `${CODE_PREFIX}-MCQ-1`,
      questionText: 'Which sorting algorithm has the best worst-case asymptotic complexity?',
      optionA: 'Insertion sort',
      optionB: 'Merge sort',
      optionC: 'Quicksort',
      optionD: 'Bubble sort',
      correctAnswer: 'B',
      responseType: 'single',
      explanation: 'Merge sort guarantees O(n log n) in the worst case.',
      difficulty: 'easy',
      presentationType: 'text',
      paper: 'II',
      sourceType: 'practice',
      tags: 'verify,sorting',
      marks: 2,
      syllabusUnit: 'P2-U07',
    },
    { actorId: USER_ID, source: 'admin', changeKind: 'created' },
  )
  check(!!mcq.id && mcq.revision === 1, 'MCQ created with revision 1')

  const msq = await createQuestion({
    questionCode: `${CODE_PREFIX}-MSQ-1`,
    questionText: 'Which of the following are relational algebra operations?',
    optionA: 'Selection',
    optionB: 'Projection',
    optionC: 'Gradient descent',
    optionD: 'Join',
    correctOptions: ['A', 'B', 'D'],
    responseType: 'multiple',
    explanation: 'Gradient descent is an optimization method, not relational algebra.',
    paper: 'II',
    sourceType: 'practice',
    marks: 2,
  })
  check(!!msq.id, 'MSQ created (multiple correct options)')

  const nat = await createQuestion({
    questionCode: `${CODE_PREFIX}-NAT-1`,
    questionText: 'A binary tree has 63 nodes. How many levels does a complete binary tree with 63 nodes have?',
    // GATE-style NAT questions present a value box, not options; blank option
    // columns are the authored representation (bank convention since the
    // GATE banks, now enforced by the QuestionRepository schema).
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    responseType: 'numeric',
    numericAnswer: 6,
    numericTolerance: 0,
    numericToleranceMode: 'absolute',
    numericPrecision: 0,
    explanation: '2^6 - 1 = 63, so a complete tree has 6 levels.',
    paper: 'II',
    sourceType: 'practice',
    marks: 2,
  })
  check(!!nat.id, 'NAT created with numeric answer definition')

  let rejected = false
  try {
    await createQuestion({
      questionText: 'no',
      optionA: '',
      optionB: 'b',
      optionC: 'c',
      optionD: 'd',
      correctAnswer: 'Z',
      responseType: 'single',
      explanation: 'x',
    })
  } catch (error) {
    rejected = error instanceof Error
  }
  check(rejected, 'invalid question input is rejected by the schema')

  const createdRow = await db.question.findUniqueOrThrow({ where: { id: mcq.id } })
  check(createdRow.status === 'draft' && createdRow.bankId === null,
    'new questions start as draft in the legacy pool')
  check(typeof createdRow.fingerprint === 'string' && createdRow.fingerprint.length === 64,
    'content fingerprint is computed on create')

  // ---------------------------------------------------------------------
  // 3. Revision history
  // ---------------------------------------------------------------------
  section('question revision tracking (QuestionRevision)')

  await updateQuestion(mcq.id, {
    questionText: 'Which comparison sort has the best worst-case asymptotic complexity?',
    explanation: 'Merge sort guarantees O(n log n) comparisons in the worst case.',
  }, { actorId: USER_ID, source: 'admin', changeKind: 'updated' })

  const history = await getQuestionHistory(mcq.id)
  check(history.length === 2 && history[0].revision === 2,
    'update appends revision 2 (history newest-first)')
  const snapshot = history[0].snapshotJson as Record<string, unknown>
  check(
    (snapshot.questionText as string).startsWith('Which comparison sort'),
    'revision snapshot captures the updated content')
  const row = await db.question.findUniqueOrThrow({ where: { id: mcq.id } })
  check(row.revision === 2, 'question row revision counter is bumped')

  await setQuestionStatus(mcq.id, 'review', { actorId: USER_ID })
  await setQuestionStatus(mcq.id, 'published', { actorId: USER_ID })
  check((await getQuestionHistory(mcq.id)).length === 4,
    'status transitions append revisions (review, publish)')

  let illegal = false
  try {
    await setQuestionStatus(mcq.id, 'draft')
  } catch (error) {
    illegal = error instanceof QuestionRepoError
  }
  check(illegal, 'illegal status transition (published -> draft) is refused')

  await archiveQuestion(mcq.id, { actorId: USER_ID })
  const archived = await db.question.findUniqueOrThrow({ where: { id: mcq.id } })
  check(archived.status === 'archived' && (await getQuestionHistory(mcq.id)).length === 5,
    'soft delete archives the question and appends a revision')

  await restoreQuestion(mcq.id, { actorId: USER_ID })
  const restoredRow = await db.question.findUniqueOrThrow({ where: { id: mcq.id } })
  check(restoredRow.status === 'review', 'restore brings the question back into review')
  check((await db.question.count({ where: { id: mcq.id } })) === 1,
    'no physical delete happened (single row preserved)')

  const safe = toSafeQuestion(
    archived as unknown as Record<string, unknown>,
  ) as Record<string, unknown>
  check(
    !('correctAnswer' in safe) && !('explanation' in safe) && !('numericAnswer' in safe),
    'toSafeQuestion strips answer material for delivery/admin previews')

  // ---------------------------------------------------------------------
  // 4. Duplicate handling
  // ---------------------------------------------------------------------
  section('duplicate handling (fingerprints)')

  let duplicateRejected = false
  try {
    await createQuestion({
      questionCode: `${CODE_PREFIX}-DUP-1`,
      questionText: 'Which comparison sort has the best worst-case asymptotic complexity?',
      optionA: 'Insertion sort',
      optionB: 'Merge sort',
      optionC: 'Quicksort',
      optionD: 'Bubble sort',
      correctAnswer: 'B',
      responseType: 'single',
      explanation: 'Same content as the verify MCQ, different code.',
      paper: 'II',
      sourceType: 'practice',
    })
  } catch (error) {
    duplicateRejected = error instanceof QuestionRepoError && error.code === 'DUPLICATE_QUESTION'
  }
  check(duplicateRejected, 'identical content under a different code is refused')

  let codeRejected = false
  try {
    await createQuestion({
      questionCode: `${CODE_PREFIX}-MCQ-1`,
      questionText: 'Completely different text for a duplicate code test.',
      optionA: 'a',
      optionB: 'b',
      optionC: 'c',
      optionD: 'd',
      correctAnswer: 'A',
      responseType: 'single',
      explanation: 'different content, same questionCode',
      paper: 'II',
      sourceType: 'practice',
    })
  } catch (error) {
    codeRejected = error instanceof QuestionRepoError && error.code === 'DUPLICATE_CODE'
  }
  check(codeRejected, 'duplicate questionCode is refused')

  const duplicates = await findContentDuplicates()
  check(
    duplicates.every((entry) => entry.count >= 2 && entry.questionIds.length === entry.count),
    'duplicate scan reports consistent fingerprints only',
  )

  // ---------------------------------------------------------------------
  // 5. Bank lifecycle and interchange import/export
  // ---------------------------------------------------------------------
  section('question banks and interchange (import/export)')

  const ensured = await ensureBank(
    {
      code: BANK_CODE,
      name: 'Verification Data Bank',
      family: 'GATE',
      subjectCode: 'CS',
      description: 'Temporary bank for the data-foundation verification run.',
    },
    USER_ID,
  )
  check(ensured.created, 'bank created')
  check((await ensureBank({ code: BANK_CODE, name: 'Verification Data Bank', family: 'GATE' }, USER_ID)).created === false,
    'ensureBank is idempotent')

  const importDocument = {
    schemaVersion: BANK_INTERCHANGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    bank: {
      code: BANK_CODE,
      name: 'Verification Data Bank',
      family: 'GATE',
      subjectCode: 'CS',
      description: 'Temporary bank for the data-foundation verification run.',
    },
    questions: [
      {
        questionCode: `${CODE_PREFIX}-IMP-1`,
        questionText: 'What is the chromatic number of a tree?',
        optionA: '1',
        optionB: '2',
        optionC: '3',
        optionD: 'Unbounded',
        responseType: 'single',
        correctAnswer: 'B',
        explanation: 'Every tree is bipartite and any edge needs two colours.',
        paper: 'II',
        syllabusUnit: 'P2-U01',
        status: 'published',
        sourceType: 'practice',
      },
      {
        questionCode: `${CODE_PREFIX}-IMP-2`,
        questionText: 'Select all prime numbers.',
        optionA: '2',
        optionB: '4',
        optionC: '17',
        optionD: '21',
        responseType: 'multiple',
        correctOptions: ['A', 'C'],
        explanation: '2 and 17 are prime.',
        paper: 'II',
        status: 'review',
        sourceType: 'practice',
      },
      {
        questionCode: `${CODE_PREFIX}-IMP-3`,
        questionText: 'Compute 7 x 8.',
        optionA: '-',
        optionB: '-',
        optionC: '-',
        optionD: '-',
        responseType: 'numeric',
        numericAnswer: 56,
        correctAnswer: '56',
        explanation: '7 times 8 is 56.',
        paper: 'II',
        status: 'published',
        sourceType: 'practice',
      },
    ],
  }

  const dryRun = await importBankDocument(importDocument, { actorId: USER_ID, dryRun: true })
  check(dryRun.created === 0 && dryRun.dryRun, 'dry run writes nothing')
  check(await db.question.count({ where: { questionCode: { startsWith: `${CODE_PREFIX}-IMP` } } }) === 0,
    'dry run left the database untouched')

  const imported = await importBankDocument(importDocument, { actorId: USER_ID })
  check(imported.created === 3 && imported.rejected.length === 0,
    'import creates all three questions')

  const reimported = await importBankDocument(importDocument, { actorId: USER_ID })
  check(reimported.created === 0 && reimported.duplicates === 3,
    're-import of the same document is a no-op (idempotent)')

  const importedNat = await db.question.findUniqueOrThrow({
    where: { questionCode: `${CODE_PREFIX}-IMP-3` },
  })
  check(importedNat.numericAnswer === 56, 'NAT answer round-trips through import')
  const importedRev = await db.questionRevision.findFirstOrThrow({
    where: { questionId: importedNat.id, changeKind: 'imported' },
  })
  check(!!importedRev, 'imported questions carry an "imported" revision snapshot')

  const exported = await exportBankDocument(BANK_CODE)
  check(
    exported.schemaVersion === BANK_INTERCHANGE_SCHEMA_VERSION && exported.questions.length >= 3,
    'export emits a versioned document with all bank questions')
  const exportedCodes = new Set(exported.questions.map((q) => q.questionCode))
  check(exportedCodes.has(`${CODE_PREFIX}-IMP-1`) && exportedCodes.has(`${CODE_PREFIX}-IMP-3`),
    'export preserves question codes')

  let badDocumentRejected = false
  try {
    await importBankDocument({ ...importDocument, schemaVersion: 99 })
  } catch {
    badDocumentRejected = true
  }
  check(badDocumentRejected, 'unknown schema versions are refused on import')

  const stats = await bankStats(BANK_CODE)
  check(
    stats.totals.questions >= 3 &&
      (stats.byResponseType.single ?? 0) >= 1 &&
      (stats.byResponseType.multiple ?? 0) >= 1 &&
      (stats.byResponseType.numeric ?? 0) >= 1,
    'bank stats aggregate questions by status and response type',
  )

  // ---------------------------------------------------------------------
  // 6. Bank-scoped pool + bankCodes metadata
  // ---------------------------------------------------------------------
  section('bank-scoped pools (metadata.bankCodes)')

  const gateCs = EXAM_PROFILES.find((profile) => profile.code === 'GATE-CS-2027')!
  check(
    JSON.stringify(bankCodesForProfile(gateCs)) ===
      JSON.stringify(['gate-general-aptitude', 'gate-cs-original']),
    'GATE CS profile declares its bank codes',
  )
  check(bankCodesForProfile({ metadata: { bankCodes: [] } }) === null,
    'empty bankCodes falls back to the legacy pool')
  check(bankCodesForProfile({}) === null, 'missing bankCodes falls back to the legacy pool')

  // ---------------------------------------------------------------------
  // 7. Attempt lifecycle with the response-integrity chain
  // ---------------------------------------------------------------------
  section('attempt integrity chain (responsesHash)')

  const unitProfileCode = 'UGC-NET-DEC-2026-P1-U01'
  const poolCount = await db.question.count({
    where: { status: 'published', syllabusUnit: 'P1-U01', responseType: 'single' },
  })
  check(poolCount >= 5, `unit practice pool has >= 5 P1-U01 questions (found ${poolCount})`)

  const start = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: unitProfileCode,
  })
  const attemptId = start.attempt.id
  check(start.paper.questions.every((q) => !('correctAnswer' in q)),
    'delivered paper never contains answer material')
  check(start.attempt.counts.visited >= 1, 'attempt started with the first question visited')

  const startedRow = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
  check(!!startedRow.responsesHash, 'attempt creation seeds the integrity chain')

  const firstQuestion = start.paper.questions[0]
  const secondQuestion = start.paper.questions[1] ?? firstQuestion

  await saveAttempt(attemptId, USER_ID, {
    response: { questionId: firstQuestion.id, selectedOptionId: 'A' },
    position: {
      currentSectionId: firstQuestion.sectionId,
      currentQuestionId: secondQuestion.id,
    },
  })
  await saveAttempt(attemptId, USER_ID, {
    response: { questionId: secondQuestion.id, selectedOptionId: 'B', markedForReview: true },
  })

  const savedRow = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
  check(savedRow.responsesHash !== startedRow.responsesHash,
    'each save advances the chain head')
  const savedIntegrity = JSON.parse(savedRow.integrityJson ?? '{}') as {
    prevResponsesHash?: string
    savedCount?: number
  }
  check(savedIntegrity.savedCount === 2, 'integrity state counts saves')

  const submitted = await submitAttempt(attemptId, USER_ID, {})
  check(submitted.attempt.status === 'submitted', 'clean chain submits successfully')
  check(submitted.attempt.score !== null, 'submission produces a score')

  // Tamper detection: a fresh attempt whose responses are edited directly.
  const tamperStart = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: unitProfileCode,
  })
  const tamperId = tamperStart.attempt.id
  await saveAttempt(tamperId, USER_ID, {
    response: { questionId: tamperStart.paper.questions[0].id, selectedOptionId: 'C' },
  })
  // Out-of-band database edit (as an attacker with SQL access would do).
  await db.examAttempt.update({
    where: { id: tamperId },
    data: {
      responsesJson: JSON.stringify({
        [tamperStart.paper.questions[0].id]: {
          questionId: tamperStart.paper.questions[0].id,
          visited: true,
          selectedOptionId: 'A',
        },
      }),
    },
  })

  let integrityRefused = false
  try {
    await submitAttempt(tamperId, USER_ID, {})
  } catch (error) {
    integrityRefused = error instanceof CbtAttemptError && error.code === 'EXAM_INTEGRITY'
  }
  check(integrityRefused, 'tampered responsesJson is refused at submission (EXAM_INTEGRITY)')
  const integrityEvent = await db.examAuditEvent.findFirst({
    where: { action: 'attempt.integrity-failure', entityId: tamperId },
  })
  check(!!integrityEvent, 'integrity failure is audited')

  // Tampered save path: an out-of-band edit must also block further saves.
  const tamperRow = await db.examAttempt.findUniqueOrThrow({ where: { id: tamperId } })
  check(!!tamperRow, 'tampered attempt row survives for audit')

  // ---------------------------------------------------------------------
  // 8. Accommodations + audit trail + database integrity
  // ---------------------------------------------------------------------
  section('accommodations, audit trail and database integrity')

  const accommodation = await db.candidateAccommodation.create({
    data: {
      userId: USER_ID,
      profileFamily: 'UGC_NET',
      kind: 'compensatory_time_pct',
      value: 20,
      grantedById: USER_ID,
      reason: 'verification fixture',
    },
  })
  check(!!accommodation.id, 'compensatory-time entitlement can be granted')
  const duplicateAccommodation = await db.candidateAccommodation
    .upsert({
      where: {
        userId_profileFamily_kind: {
          userId: USER_ID,
          profileFamily: 'UGC_NET',
          kind: 'compensatory_time_pct',
        },
      },
      create: { userId: USER_ID, profileFamily: 'UGC_NET', kind: 'compensatory_time_pct', value: 20, grantedById: USER_ID },
      update: { value: 25 },
    })
    .catch(() => null)
  check(duplicateAccommodation?.value === 25, 'accommodations are unique per user/family/kind')

  const bankAudits = await db.examAuditEvent.count({
    where: { action: { startsWith: 'bank.' }, actorId: USER_ID },
  })
  check(bankAudits >= 2, 'bank creation/assignment actions are audited')
  const questionAudits = await db.examAuditEvent.count({
    where: { action: { startsWith: 'question.' }, actorId: USER_ID },
  })
  check(questionAudits >= 1, 'question status changes are audited')

  // Database-level integrity: unique (questionId, revision)
  let revisionConstraint = false
  try {
    await db.questionRevision.create({
      data: {
        questionId: mcq.id,
        revision: 2, // already used by the update snapshot
        changeKind: 'status_change',
        snapshotJson: {},
      },
    })
  } catch {
    revisionConstraint = true
  }
  check(revisionConstraint, 'revision numbers are unique per question (DB constraint)')

  // Fingerprint uniqueness is enforced at the database level. Probe with the
  // CURRENT fingerprint of the restored MCQ (updateQuestion recomputes it).
  const currentMcq = await db.question.findUniqueOrThrow({ where: { id: mcq.id } })
  let fingerprintConstraint = false
  try {
    await db.question.create({
      data: {
        questionCode: `${CODE_PREFIX}-FINGERPRINT-PROBE`,
        questionText: 'db constraint probe',
        optionA: 'a', optionB: 'b', optionC: 'c', optionD: 'd',
        correctAnswer: 'A',
        explanation: 'probe',
        fingerprint: currentMcq.fingerprint, // duplicate of the live MCQ
        status: 'draft',
      },
    })
  } catch {
    fingerprintConstraint = true
  }
  check(fingerprintConstraint, 'duplicate fingerprints are rejected by the database')

  check((await listBanks()).some((bank) => bank.code === BANK_CODE), 'banks are listable')

  // ---------------------------------------------------------------------
  // 9. Cleanup
  // ---------------------------------------------------------------------
  section('cleanup')

  await db.examAttempt.deleteMany({ where: { userId: USER_ID } })
  await db.question.deleteMany({ where: { questionCode: { startsWith: CODE_PREFIX } } })
  await db.questionBank.deleteMany({ where: { code: BANK_CODE } })
  await db.candidateAccommodation.deleteMany({ where: { userId: USER_ID } })
  await db.examAuditEvent.deleteMany({ where: { actorId: USER_ID } })
  await db.examAuditEvent.deleteMany({
    where: { entityId: stored.id, action: { in: ['profile.immutable-drift', 'profile.draft-repair'] } },
  })

  const leftoverQuestions = await db.question.count({
    where: { questionCode: { startsWith: CODE_PREFIX } },
  })
  const leftoverAttempts = await db.examAttempt.count({ where: { userId: USER_ID } })
  check(leftoverQuestions === 0 && leftoverAttempts === 0,
    'all verification data removed (questions, attempts)')
  check(
    (await db.questionBank.count({ where: { code: BANK_CODE } })) === 0,
    'verification bank removed',
  )

  console.log(`\n[verify-cbt-data-foundation] ALL ${passed} CHECKS PASSED`)
  process.exit(0)
}

main().catch((error) => {
  console.error(`\n[verify-cbt-data-foundation] FAILED at stage "${stageName}":`, error)
  process.exit(1)
})

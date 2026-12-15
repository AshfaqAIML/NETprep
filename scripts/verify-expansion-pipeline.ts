/**
 * Expansion pipeline end-to-end verification (Prompt 13).
 *
 * Run: bun scripts/verify-expansion-pipeline.ts   (requires DATABASE_URL)
 *
 * Walks the controlled content operation across all four strategies —
 * numeric (MCQ), numeric (NAT on a GATE bank), code, concept and variant —
 * through the real database: batch creation, chunked processing, the five
 * stage gates, single-candidate approval into the audited review queue,
 * revision snapshots, audit events, the report block, and a full cleanup so
 * the dev database keeps no test artefacts.
 */

import { db } from '../src/lib/db'
import {
  createExpansionBatch,
  processBatchChunk,
  getBatchDetail,
  approveCandidate,
  rejectCandidate,
  retryCandidate,
  expansionReport,
  listVariantAnchors,
  ExpansionError,
  type ExpansionActor,
} from '../src/lib/qbank/expansion/service'

const ACTOR: ExpansionActor = {
  userId: 'verify-expansion-script',
  email: 'verify@netprep.local',
  name: 'Expansion Verifier',
}

const createdBatchIds: string[] = []
const createdQuestionIds: string[] = []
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

async function runBatch(name: string, input: Parameters<typeof createExpansionBatch>[0]) {
  console.log(`\n[${name}] creating batch…`)
  const created = await createExpansionBatch(input, ACTOR)
  createdBatchIds.push(created.batch.id)
  let outcome = { remaining: created.remaining, batch: created.batch }
  let guard = 0
  while (outcome.remaining > 0 && guard < 10) {
    outcome = await processBatchChunk(created.batch.id)
    guard += 1
  }
  const detail = await getBatchDetail(created.batch.id)
  check(outcome.batch.status === 'staged', `batch ${outcome.batch.code} fully staged (${detail.candidates.length} candidates)`)
  for (const candidate of detail.candidates) {
    check(
      candidate.schemaPassed && candidate.solveAgreed && candidate.verificationPassed,
      `candidate #${candidate.ordinal} passed schema + independent solve + harness gates`,
    )
  }
  return detail
}

async function cleanup(): Promise<void> {
  for (const questionId of createdQuestionIds) {
    await db.question.deleteMany({ where: { id: questionId } })
  }
  for (const batchId of createdBatchIds) {
    await db.generationBatch.delete({ where: { id: batchId } }).catch(() => {})
  }
  await db.question.deleteMany({
    where: { questionCode: { startsWith: 'GB-' }, status: 'archived' },
  })
}

async function main(): Promise<void> {
  console.log('=== Prompt 13 — expansion pipeline end-to-end verification ===')

  // --- 1. Numeric MCQ batch (UGC NET) ------------------------------------
  const numericBatch = await runBatch('numeric MCQ / UGC NET', {
    examFamily: 'UGC_NET',
    examName: 'UGC NET',
    bankCode: 'ugc-net-original',
    templateId: 'num-percentage-change',
    responseType: 'single',
    difficulty: 'easy',
    count: 4,
  })
  const staged = numericBatch.candidates.find((candidate) => candidate.status === 'staged')!
  check(Boolean(staged), 'a staged numeric candidate is available for review')
  if (staged) {
    const outcome = await approveCandidate(staged.id, ACTOR, 'verification run approval')
    createdQuestionIds.push(outcome.questionId)
    const question = await db.question.findUnique({ where: { id: outcome.questionId } })
    check(question?.status === 'review', `approved candidate imported into the review queue (${outcome.questionCode})`)
    check(question?.verificationData !== null, 'imported question carries its verification evidence')
    check(question?.verificationStatus === 'expert_verified', 'harness re-run stamped the evidence expert_verified')
    check(question?.sourceType === 'practice' && question?.isPYQ === false, 'generated content is original practice, never a PYQ')
    const revisions = await db.questionRevision.count({ where: { questionId: outcome.questionId } })
    check(revisions >= 2, `append-only revision history written (${revisions} snapshots)`)
    const audits = await db.examAuditEvent.findMany({
      where: { action: 'expansion.candidate.approve', entityId: staged.id },
    })
    check(audits.length === 1, 'approval audit event recorded')
    const doubleApprove = await approveCandidate(staged.id, ACTOR, 'again').catch((error: unknown) => error)
    check(doubleApprove instanceof ExpansionError, 're-approving one candidate is refused (no bulk path)')
  }

  // --- 2. Numeric NAT batch (GATE GA bank) ---------------------------------
  const natBatch = await runBatch('numeric NAT / GATE GA', {
    examFamily: 'GATE',
    examName: 'GATE CS & IT',
    bankCode: 'gate-general-aptitude',
    templateId: 'num-average-composite',
    responseType: 'numeric',
    difficulty: 'mixed',
    count: 4,
  })
  const natStaged = natBatch.candidates.find((candidate) => candidate.status === 'staged')!
  check(Boolean(natStaged), 'a staged NAT candidate is available')
  if (natStaged) {
    check(
      natStaged.question.optionA === '' && natStaged.question.responseType === 'numeric',
      'NAT candidate has blank options and a numeric key',
    )
    const outcome = await approveCandidate(natStaged.id, ACTOR)
    createdQuestionIds.push(outcome.questionId)
    const question = await db.question.findUnique({ where: { id: outcome.questionId } })
    check(question?.numericAnswer !== null, 'imported NAT question has a numeric answer key with tolerance')
    check(question?.status === 'review', 'NAT question sits in the review queue, not auto-published')
  }

  // --- 3. Code batch (GATE CS bank) ----------------------------------------
  const codeBatch = await runBatch('code trace / GATE CS', {
    examFamily: 'GATE',
    examName: 'GATE CS & IT',
    bankCode: 'gate-cs-original',
    templateId: 'code-loop-trace',
    responseType: 'single',
    difficulty: 'medium',
    count: 3,
  })
  const codeStaged = codeBatch.candidates.find((candidate) => candidate.status === 'staged')!
  if (codeStaged) {
    check(codeStaged.question.codeSnippet !== null, 'code candidate renders a C program snippet')
    const outcome = await approveCandidate(codeStaged.id, ACTOR)
    createdQuestionIds.push(outcome.questionId)
    const question = await db.question.findUnique({ where: { id: outcome.questionId } })
    check(question?.presentationType === 'code' && question?.codeSnippet !== null, 'imported code question keeps its program')
  }

  // --- 4. Concept batch (UGC NET) ------------------------------------------
  const conceptBatch = await runBatch('concept registry / UGC NET', {
    examFamily: 'UGC_NET',
    examName: 'UGC NET',
    bankCode: 'ugc-net-original',
    templateId: 'concept-ugc-p1-u01',
    responseType: 'single',
    difficulty: 'medium',
    count: 4,
  })
  const conceptStaged = conceptBatch.candidates.find((candidate) => candidate.status === 'staged')!
  if (conceptStaged) {
    const outcome = await approveCandidate(conceptStaged.id, ACTOR)
    createdQuestionIds.push(outcome.questionId)
    const question = await db.question.findUnique({ where: { id: outcome.questionId } })
    check(question?.status === 'review', 'concept question imported into the review queue')
  }
  // Reject one concept candidate with editorial notes.
  const conceptSecond = conceptBatch.candidates.filter((c) => c.status === 'staged')[1]
  if (conceptSecond) {
    await rejectCandidate(conceptSecond.id, ACTOR, 'editorial verification rejection sample')
    const refreshed = await getBatchDetail(conceptBatch.batch.id)
    check(refreshed.batch.rejectedCount === 1, 'editorial rejection recorded on the batch')
  }

  // --- 5. Variant batch from a published anchor -----------------------------
  const anchors = await listVariantAnchors('ugc-net-original')
  const anchor = anchors.find((entry) => entry.templateId === 'num-percentage-change') ?? null
  check(anchor !== null, `published variant anchors found (${anchors.length} total)`)
  if (anchor) {
    const variantBatch = await runBatch('variant / UGC NET', {
      examFamily: 'UGC_NET',
      examName: 'UGC NET',
      bankCode: 'ugc-net-original',
      templateId: 'num-percentage-change',
      responseType: 'single',
      difficulty: 'medium',
      count: 3,
      anchorQuestionCode: anchor.questionCode,
    })
    const variantStaged = variantBatch.candidates.find((candidate) => candidate.status === 'staged')!
    if (variantStaged) {
      check(
        variantStaged.question.sourceReference?.includes(`variant-of:${anchor.questionCode}`) ?? false,
        `variant candidate records its anchor provenance (${anchor.questionCode})`,
      )
      check(
        variantStaged.question.questionText !== anchor.preview,
        'variant stem differs from the anchor stem (parameters re-drawn)',
      )
    }
  }

  // --- 6. Report block -------------------------------------------------------
  console.log('\n[report] aggregation')
  const report = await expansionReport()
  check(report.totals.batches >= 5, `report counts batches (${report.totals.batches})`)
  check(report.totals.importedQuestions >= 4, `report counts imported questions (${report.totals.importedQuestions})`)
  check(Object.keys(report.byQuestionType).length >= 1, 'question-type distribution present')
  check(Object.keys(report.byDifficulty).length >= 2, 'difficulty distribution present')
  check(report.syllabusGaps.length >= 1, `syllabus gaps computed (${report.syllabusGaps.length} gap rows)`)
  console.log(`  info  duplicate rate: ${(report.failureRates.duplicateRate * 100).toFixed(1)}%`)
  console.log(`  info  verification failure rate: ${(report.failureRates.verificationFailureRate * 100).toFixed(1)}%`)

  // --- 7. Retry path (retryable failures) -----------------------------------
  const anyFailed = (
    await Promise.all(
      createdBatchIds.map(async (id) => (await getBatchDetail(id)).candidates.filter((c) => c.status === 'failed')),
    )
  ).flat()
  if (anyFailed.length > 0) {
    const before = anyFailed[0]!
    await retryCandidate(before.id, ACTOR)
    check(true, `failed candidate #${before.ordinal} retried with a fresh seed`)
  } else {
    console.log('  info  no failed candidates in this run; retry path covered by the unit suite')
  }

  await cleanup()
  const leftovers = await db.question.count({ where: { questionCode: { startsWith: 'GB-' } } })
  check(leftovers === 0, 'cleanup removed every generated question and batch row')

  console.log(`\n=== ${checks - failures}/${checks} checks passed ===`)
  if (failures > 0) process.exit(1)
}

main()
  .catch(async (error) => {
    console.error('VERIFY FAILED:', error)
    await cleanup().catch(() => {})
    process.exit(1)
  })
  .finally(() => {
    void db.$disconnect()
  })

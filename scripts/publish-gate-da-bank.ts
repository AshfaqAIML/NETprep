/**
 * Editorial approval pipeline for the GATE-DA original practice bank (Prompt 12).
 *
 * Run: bun scripts/publish-gate-da-bank.ts
 *      bun scripts/publish-gate-da-bank.ts --area PS
 *
 * Stages:
 *  1. Resolve (or create) the accountable staff operator.
 *  2. For every staged bank question carrying verification evidence, re-run
 *     the executable harness (verifyStoredQuestion) so approval is backed by
 *     a verification status, not just editorial say-so.
 *  3. Approve each staged question through the audited workflow engine
 *     (applyWorkflowAction), which stamps the editorial fields and publishes.
 *  4. Report per-area totals.
 *
 * The technical gate for this bank is the CLI validator
 * (scripts/validate-gate-da-bank.ts), which every batch passed before import;
 * this pipeline records that evidence on each row. Authored code snippets are
 * executed only by the CLI validator by design; the workflow records code
 * evidence as present-but-skipped (the same rule the UGC and GATE-CS
 * pipelines follow).
 */

import { db } from '../src/lib/db'
import { applyWorkflowAction, verifyStoredQuestion, type WorkflowOutcome } from '../src/lib/qbank/admin-service'
import { GATE_DA_BANK_AREAS } from '../content/gate-da/manifest'

const OPERATOR_EMAIL = 'netprep-bank-ops@netprep.local'
const OPERATOR_NAME = 'CS Prep bank-ops pipeline'
const APPROVAL_NOTE =
  'Approved from the CLI bank validator (scripts/validate-gate-da-bank.ts): structure, distributions and independent verification objects all passed before import.'

const areaFilter = (() => {
  const index = process.argv.indexOf('--area')
  return index >= 0 ? process.argv[index + 1] : null
})()

const operator = await db.user.upsert({
  where: { email: OPERATOR_EMAIL },
  update: {},
  create: { email: OPERATOR_EMAIL, name: OPERATOR_NAME, role: 'admin' },
})

const stagedWhere: { status: string; questionCode: { startsWith: string } } = {
  status: 'review',
  questionCode: { startsWith: 'GDA-' },
}
if (areaFilter) {
  stagedWhere.questionCode = { startsWith: `GDA-${areaFilter}-` }
}

const staged = await db.question.findMany({
  where: stagedWhere,
  orderBy: { questionCode: 'asc' },
  select: { id: true, questionCode: true, verificationData: true },
})

console.log(
  `Publishing ${staged.length} staged GATE-DA bank question(s)${areaFilter ? ` for area ${areaFilter}` : ''} as ${OPERATOR_EMAIL}.`,
)

let approved = 0
let alreadyFine = 0
const failures: Array<{ code: string; error: string }> = []

for (const row of staged) {
  if (row.verificationData) {
    const verified = await verifyStoredQuestion(row.id, {
      userId: operator.id,
      email: OPERATOR_EMAIL,
      name: OPERATOR_NAME,
    })
    if ('error' in verified) {
      failures.push({ code: row.questionCode ?? 'unknown', error: verified.error })
      continue
    }
    if (!verified.report.passed) {
      const detail =
        verified.report.structure.issues[0]?.message ??
        verified.report.executable.find((entry) => entry.status === 'fail')?.detail ??
        'verification failed'
      failures.push({ code: row.questionCode ?? 'unknown', error: detail })
      continue
    }
  }

  const outcome: WorkflowOutcome = await applyWorkflowAction(
    row.id,
    'approve',
    { userId: operator.id, email: OPERATOR_EMAIL, name: OPERATOR_NAME },
    APPROVAL_NOTE,
  )
  if (outcome.ok) approved += 1
  else if (outcome.code === 'ILLEGAL_TRANSITION') alreadyFine += 1
  else failures.push({ code: row.questionCode ?? 'unknown', error: outcome.error ?? 'unknown error' })
}

console.log(`  approved: ${approved}`)
if (alreadyFine > 0) console.log(`  already outside review: ${alreadyFine}`)
if (failures.length > 0) {
  console.error(`  FAILURES: ${failures.length}`)
  for (const failure of failures.slice(0, 20)) {
    console.error(`    ${failure.code}: ${failure.error}`)
  }
  process.exit(1)
}

for (const area of GATE_DA_BANK_AREAS) {
  if (areaFilter && area.code !== areaFilter) continue
  const total = await db.question.count({
    where: { questionCode: { startsWith: `GDA-${area.code}-` } },
  })
  const publishedCount = await db.question.count({
    where: { questionCode: { startsWith: `GDA-${area.code}-` }, status: 'published' },
  })
  console.log(
    `  ${area.code} ${area.name}: published ${publishedCount}/${total} (bank target ${area.targetCount})`,
  )
}

await db.$disconnect()

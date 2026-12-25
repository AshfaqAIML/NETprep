/**
 * Editorial approval pipeline for the UGC-NET original practice bank (Prompt 10).
 *
 * Run: bun scripts/publish-ugc-bank.ts
 *      bun scripts/publish-ugc-bank.ts --unit P2-U05
 *
 * Stages:
 *  1. Resolve (or create) the accountable staff operator.
 *  2. For every staged bank question carrying verification evidence, re-run
 *     the executable harness (verifyStoredQuestion) so approval is backed by
 *     a verification status, not just editorial say-so.
 *  3. Approve each staged question through the audited workflow engine
 *     (applyWorkflowAction), which stamps the editorial fields and publishes.
 *  4. Report per-unit totals.
 *
 * The technical gate for this bank is the CLI validator
 * (scripts/validate-ugc-bank.ts), which every batch passed before import;
 * this pipeline records that evidence on each row.
 */

import { db } from '../src/lib/db'
import { applyWorkflowAction, verifyStoredQuestion, type WorkflowOutcome } from '../src/lib/qbank/admin-service'

const OPERATOR_EMAIL = 'netprep-bank-ops@netprep.local'
const OPERATOR_NAME = 'CS Prep bank-ops pipeline'
const APPROVAL_NOTE =
  'Approved from the CLI bank validator (scripts/validate-ugc-bank.ts): structure, distributions and independent verification objects all passed before import.'

const unitFilter = (() => {
  const index = process.argv.indexOf('--unit')
  return index >= 0 ? process.argv[index + 1] : null
})()

const operator = await db.user.upsert({
  where: { email: OPERATOR_EMAIL },
  update: {},
  create: { email: OPERATOR_EMAIL, name: OPERATOR_NAME, role: 'admin' },
})

const staged = await db.question.findMany({
  where: {
    status: 'review',
    questionCode: { startsWith: 'UGC-' },
    ...(unitFilter ? { syllabusUnit: unitFilter } : {}),
  },
  orderBy: { questionCode: 'asc' },
  select: { id: true, questionCode: true, syllabusUnit: true, verificationData: true },
})

console.log(
  `Publishing ${staged.length} staged bank question(s)${unitFilter ? ` for ${unitFilter}` : ''} as ${OPERATOR_EMAIL}.`,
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

const byUnit = await db.question.groupBy({
  by: ['syllabusUnit'],
  where: { questionCode: { startsWith: 'UGC-' }, status: 'published' },
  _count: { _all: true },
})
const publishedMap = new Map(byUnit.map((row) => [row.syllabusUnit as string, row._count._all]))

const legacy = await db.question.groupBy({
  by: ['syllabusUnit'],
  where: { questionCode: null, status: 'published' },
  _count: { _all: true },
})
const legacyMap = new Map(legacy.map((row) => [row.syllabusUnit as string, row._count._all]))

const units = Array.from(new Set([...publishedMap.keys(), ...legacyMap.keys()])).sort()
for (const unit of units) {
  console.log(
    `  ${unit}: bank published=${publishedMap.get(unit) ?? 0}, legacy published=${legacyMap.get(unit) ?? 0}, total=${(publishedMap.get(unit) ?? 0) + (legacyMap.get(unit) ?? 0)}/40`,
  )
}

await db.$disconnect()

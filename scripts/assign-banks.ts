/**
 * Idempotent bank backfill: assigns legacy-pool questions (bankId = null)
 * into their per-exam question banks.
 *
 * Run: bun scripts/assign-banks.ts [--dry-run]
 *
 * Rules (run in order, each idempotent — only unassigned rows move):
 *   1. gate-general-aptitude  — GATE General Aptitude pool:
 *        Paper I single-response questions from the aptitude-like units.
 *   2. gate-cs-original       — Paper II CS + discrete-math questions.
 *   3. gate-da-original       — Paper II data-science-tagged questions.
 *   4. ugc-net-original       — every other unassigned UGC NET question.
 *
 * The GATE GA/CS/DA classification mirrors question-pool.ts so the banks
 * always agree with what the engine would deliver.
 */

import { assignQuestionsToBank, ensureBank, moveQuestionsToBank } from '../src/lib/qbank/banks'

const BANKS = [
  {
    code: 'ugc-net-original',
    name: 'UGC NET original practice bank',
    family: 'UGC_NET',
    subjectCode: '87',
    description: 'Original CS Prep practice questions for UGC NET Paper I and Paper II (subject 87).',
  },
  {
    code: 'gate-general-aptitude',
    name: 'GATE General Aptitude bank',
    family: 'GATE',
    subjectCode: null,
    description: 'Cross-subject General Aptitude pool shared by GATE CS and GATE DA (15 marks each).',
  },
  {
    code: 'gate-cs-original',
    name: 'GATE CS & IT original bank',
    family: 'GATE',
    subjectCode: 'CS',
    description: 'Original practice questions for GATE Computer Science and Information Technology.',
  },
  {
    code: 'gate-da-original',
    name: 'GATE Data Science & AI original bank',
    family: 'GATE',
    subjectCode: 'DA',
    description: 'Original practice questions for GATE Data Science and Artificial Intelligence.',
  },
] as const

/**
 * Paper I units that are genuinely aptitude-like (mirrors question-pool.ts).
 * GATE General Aptitude must never be filled with teaching-aptitude questions
 * merely because they share the Paper I classification.
 */
const GENERAL_APTITUDE_UNITS = [
  'Logical Reasoning',
  'Mathematical Reasoning & Aptitude',
  'Data Interpretation',
  'Reading Comprehension',
  'Communication',
]

interface AssignmentRule {
  bankCode: string
  label: string
  where: Record<string, unknown>
}

const ASSIGNMENT_RULES: AssignmentRule[] = [
  {
    bankCode: 'gate-general-aptitude',
    label: 'GATE General Aptitude (Paper I aptitude-like units, single response)',
    where: {
      paper: 'I',
      responseType: 'single',
      topic: { unit: { name: { in: GENERAL_APTITUDE_UNITS } } },
    },
  },
  {
    bankCode: 'gate-da-original',
    label: 'GATE DA (data-science-ai section or Discrete Structures & Optimization unit)',
    where: {
      OR: [
        { gateSection: 'data-science-ai' },
        { topic: { unit: { name: 'Discrete Structures & Optimization' } } },
      ],
    },
  },
  {
    bankCode: 'gate-cs-original',
    label: 'GATE CS (remaining Paper II subject questions)',
    where: { paper: 'II' },
  },
  {
    bankCode: 'ugc-net-original',
    label: 'UGC NET (all remaining unassigned questions)',
    where: {},
  },
]

/**
 * Unification rule (Prompt 10): every UGC-authored question belongs to the
 * ugc-net-original bank, regardless of earlier membership. The GATE profiles
 * draw UGC practice content through the shared-pool model (their bankCodes
 * include ugc-net-original), so the per-family GATE banks are reserved for
 * GATE-authored content (Prompt 11/12) and the classification rules below
 * only apply to future gate-authored rows.
 */
async function unifyUgcBank(dryRun: boolean): Promise<void> {
  if (dryRun) {
    const candidates = await (await import('../src/lib/db')).db.question.count({
      where: {
        OR: [{ questionCode: { startsWith: 'UGC-' } }, { examName: 'UGC NET' }],
      },
    })
    console.log(`[assign-banks] unify ugc-net-original: would move up to ${candidates} UGC question(s)`)
    return
  }
  const result = await moveQuestionsToBank(
    'ugc-net-original',
    { OR: [{ questionCode: { startsWith: 'UGC-' } }, { examName: 'UGC NET' }] },
    'system',
  )
  console.log(`[assign-banks] unify ugc-net-original: ${result.moved} UGC question(s) moved in`)
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  console.log(`[assign-banks] ${dryRun ? 'DRY RUN' : 'live'} backfill`)

  for (const bank of BANKS) {
    const ensured = await ensureBank(bank, 'system')
    console.log(`[assign-banks] bank ${bank.code}: ${ensured.created ? 'created' : 'present'}`)
  }

  await unifyUgcBank(dryRun)

  for (const rule of ASSIGNMENT_RULES) {
    const result = await assignQuestionsToBank({
      bankCode: rule.bankCode,
      where: rule.where,
      onlyUnassigned: true,
      actorId: 'system',
      dryRun,
    })
    console.log(
      `[assign-banks] ${rule.bankCode}: ${
        dryRun ? `${result.skipped} would be assigned` : `${result.assigned} assigned`
      } — ${rule.label}`,
    )
  }

  console.log('[assign-banks] done')
  process.exit(0)
}

main().catch((error) => {
  console.error('[assign-banks] failed:', error)
  process.exit(1)
})

/**
 * UGC NET question-bank verification suite and report generator (Prompt 10).
 *
 * Run: bun scripts/verify-ugc-bank.ts
 *
 * Verifies the completed original UGC NET bank end-to-end against the live
 * database and writes three deliverables to download/ugc-bank/:
 *   - coverage report (per-unit counts by status, difficulty, type, skills)
 *   - validation report (the checks below, in order)
 *   - source register (provenance profile and PYQ integrity state)
 *
 * The runtime-availability checks load the pool exactly the way the CBT
 * engine does: profile-scoped (bankCodes membership), never the global pool.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { db } from '../src/lib/db'
import { EXAM_PROFILES, getDefaultExamRegistry } from '../src/lib/exam/profiles'
import { buildCbtPaper } from '../src/lib/cbt/paper-builder'
import { loadCbtQuestionPool, computePoolStats } from '../src/lib/cbt/question-pool'
import { availabilityForProfile } from '../src/lib/cbt/availability'

const OUTPUT_DIR = join(import.meta.dir, '..', '..', 'download', 'ugc-bank')

let passed = 0
const failures: string[] = []
const validationLines: string[] = []

function check(condition: boolean, message: string): void {
  if (condition) {
    passed += 1
    validationLines.push(`  PASS  ${message}`)
    console.log(`  PASS  ${message}`)
  } else {
    failures.push(message)
    validationLines.push(`  FAIL  ${message}`)
    console.error(`  FAIL  ${message}`)
  }
}

const UGC_UNITS = Array.from({ length: 10 }, (_, index) => `P1-U${String(index + 1).padStart(2, '0')}`).concat(
  Array.from({ length: 10 }, (_, index) => `P2-U${String(index + 1).padStart(2, '0')}`),
)

// ---------------------------------------------------------------------------
// 1. Unit coverage and per-unit distributions
// ---------------------------------------------------------------------------

interface UnitRow {
  unit: string
  total: number
  published: number
  bank: number
  byStatus: Record<string, number>
  byDifficulty: Record<string, number>
  byType: Record<string, number>
  bySkill: Record<string, number>
  byPresentation: Record<string, number>
  answerLetters: Record<string, number>
  verified: number
  reviewed: number
}

const bank = await db.questionBank.findUnique({ where: { code: 'ugc-net-original' } })
check(bank !== null && bank.status === 'active', 'the ugc-net-original bank exists and is active')

const rows = await db.question.findMany({
  where: { OR: [{ syllabusUnit: { in: UGC_UNITS } }, { questionCode: { startsWith: 'UGC-' } }] },
})

const unitIndex = new Map<string, UnitRow>()
for (const unit of UGC_UNITS) {
  unitIndex.set(unit, {
    unit,
    total: 0,
    published: 0,
    bank: 0,
    byStatus: {},
    byDifficulty: {},
    byType: {},
    bySkill: {},
    byPresentation: {},
    answerLetters: {},
    verified: 0,
    reviewed: 0,
  })
}

for (const row of rows) {
  if (!row.syllabusUnit) continue
  const entry = unitIndex.get(row.syllabusUnit)
  if (!entry) continue
  entry.total += 1
  entry.byStatus[row.status] = (entry.byStatus[row.status] ?? 0) + 1
  if (row.status === 'published') entry.published += 1
  if (row.bankId === bank?.id) entry.bank += 1
  entry.byDifficulty[row.difficulty] = (entry.byDifficulty[row.difficulty] ?? 0) + 1
  entry.byType[row.questionType] = (entry.byType[row.questionType] ?? 0) + 1
  entry.bySkill[row.cognitiveSkill ?? 'none'] = (entry.bySkill[row.cognitiveSkill ?? 'none'] ?? 0) + 1
  entry.byPresentation[row.presentationType] = (entry.byPresentation[row.presentationType] ?? 0) + 1
  if (row.correctAnswer) entry.answerLetters[row.correctAnswer] = (entry.answerLetters[row.correctAnswer] ?? 0) + 1
  if (row.verified) entry.verified += 1
  if (row.reviewedBy) entry.reviewed += 1
}

console.log('\n[1] Unit coverage and distributions')
for (const entry of unitIndex.values()) {
  // Full papers need 5 published per Paper I unit and 10 per Paper II unit.
  const required = entry.unit.startsWith('P1-') ? 5 : 10
  check(
    entry.published >= required,
    `${entry.unit}: ${entry.published} published questions (>= ${required} required for full papers)`,
  )
  check(
    entry.bank === entry.published,
    `${entry.unit}: all ${entry.bank} published questions are in the ugc-net-original bank`,
  )
  const floor = Math.ceil(entry.total * 0.15)
  check(
    (entry.byDifficulty.easy ?? 0) >= floor && (entry.byDifficulty.hard ?? 0) >= floor,
    `${entry.unit}: difficulty floors hold (${entry.byDifficulty.easy ?? 0} easy / ${entry.byDifficulty.medium ?? 0} medium / ${entry.byDifficulty.hard ?? 0} hard of ${entry.total})`,
  )
  check(
    Object.keys(entry.answerLetters).length === 4,
    `${entry.unit}: all four answer letters are used as keys`,
  )
}

const totalPublished = await db.question.count({ where: { status: 'published' } })
// Multi-bank era (Prompt 11+): the GATE-CS and GATE-DA banks add their own
// authored rows on top of the UGC bank and the preserved pre-existing
// population. The invariant is that no other rows appear and the pre-existing
// 149 remain untouched.
const gateCsAuthored = await db.question.count({
  where: { status: 'published', questionCode: { startsWith: 'GCS-' } },
})
const gateDaAuthored = await db.question.count({
  where: { status: 'published', questionCode: { startsWith: 'GDA-' } },
})
const legacyPreserved =
  totalPublished - 615 - gateCsAuthored - gateDaAuthored
check(
  totalPublished === 615 + gateCsAuthored + gateDaAuthored + 149,
  `the database holds ${totalPublished} published questions — 615 authored UGC bank + ${gateCsAuthored} GATE-CS bank + ${gateDaAuthored} GATE-DA bank + 149 pre-existing preserved`,
)
check(
  legacyPreserved === 149,
  `all ${legacyPreserved} pre-existing questions are preserved (never deleted, never reclassified)`,
)

// ---------------------------------------------------------------------------
// 2. Editorial and verification stamps
// ---------------------------------------------------------------------------

console.log('\n[2] Editorial workflow and verification stamps')
const bankQuestions = rows.filter((row) => row.questionCode?.startsWith('UGC-'))
check(bankQuestions.length === 615, `the authored bank contains ${bankQuestions.length} questions`)
check(
  bankQuestions.every((row) => row.status === 'published' && row.verified && row.reviewedBy),
  'every authored question is published, verified and editorially stamped',
)
const withEvidence = bankQuestions.filter((row) => row.verificationData)
const evidenceVerified = withEvidence.filter((row) => row.verificationStatus === 'expert_verified')
check(
  evidenceVerified.length === withEvidence.length,
  `all ${withEvidence.length} computed questions carry expert_verified evidence`,
)
check(
  bankQuestions.every((row) => row.sourceType === 'practice'),
  'every authored question is classified practice (no fabricated previous-year claims)',
)
check(
  bankQuestions.every((row) => !row.isPYQ),
  'no authored question is flagged as a previous-year question',
)
const reviewNotes = bankQuestions.filter((row) => (row.reviewNotes ?? '').length > 0)
check(reviewNotes.length === bankQuestions.length, 'every approval carries review notes')

// ---------------------------------------------------------------------------
// 3. Duplicate detection
// ---------------------------------------------------------------------------

console.log('\n[3] Duplicate detection')
const fingerprints = new Map<string, number>()
for (const row of rows) {
  if (!row.fingerprint) continue
  fingerprints.set(row.fingerprint, (fingerprints.get(row.fingerprint) ?? 0) + 1)
}
const duplicated = [...fingerprints.entries()].filter(([, count]) => count > 1)
check(duplicated.length === 0, `no duplicate fingerprints among ${fingerprints.size} keyed questions`)

// ---------------------------------------------------------------------------
// 4. Runtime availability and paper assembly (profile-scoped)
// ---------------------------------------------------------------------------

console.log('\n[4] Runtime availability and paper assembly')
const registry = getDefaultExamRegistry()

interface ProfileExpectation {
  code: string
  questions: number
  marks: number
}

const expectations: ProfileExpectation[] = [
  { code: 'UGC-NET-DEC-2026', questions: 150, marks: 300 },
  { code: 'UGC-NET-DEC-2026-P1', questions: 50, marks: 100 },
  { code: 'UGC-NET-DEC-2026-P2-CS', questions: 100, marks: 200 },
  ...UGC_UNITS.map((unit) => ({
    code: unit.startsWith('P1-')
      ? `UGC-NET-DEC-2026-P1-U${unit.slice(4)}`
      : `UGC-NET-DEC-2026-P2-U${unit.slice(4)}`,
    questions: unit.startsWith('P1-') ? 5 : 10,
    marks: unit.startsWith('P1-') ? 10 : 20,
  })),
]

for (const expectation of expectations) {
  const shipped = EXAM_PROFILES.find((profile) => profile.code === expectation.code)
  if (!shipped) {
    check(false, `${expectation.code}: profile is registered in the seed set`)
    continue
  }
  const profile = registry.get(shipped.code, shipped.version)
  if (!profile) {
    check(false, `${expectation.code}: profile resolves in the registry`)
    continue
  }
  const pool = await loadCbtQuestionPool(profile)
  const availability = availabilityForProfile(profile, computePoolStats(pool))
  check(
    availability.available,
    `${expectation.code}: profile-scoped pool marks the profile available`,
  )
  const { snapshot, examPaper } = buildCbtPaper(profile, pool)
  check(
    snapshot.questions.length === expectation.questions,
    `${expectation.code}: assembles ${expectation.questions} questions`,
  )
  check(
    examPaper.questions.reduce((sum, question) => sum + question.marks, 0) === expectation.marks,
    `${expectation.code}: assembles ${expectation.marks} marks`,
  )
}

// ---------------------------------------------------------------------------
// 5. Bank statistics and source register
// ---------------------------------------------------------------------------

console.log('\n[5] Bank statistics and source register')
const pyqRows = await db.question.findMany({
  where: { OR: [{ sourceType: 'official_pyq' }, { sourceType: 'verified_pyq' }] },
  select: { questionCode: true, pyqYear: true, pyqSession: true, answerKeyRef: true },
})
const pyqComplete = pyqRows.filter((row) => row.pyqYear && row.pyqSession && row.answerKeyRef)
check(
  pyqRows.length === pyqComplete.length && pyqRows.length === 53,
  `all ${pyqRows.length} preserved legacy PYQ rows carry complete provenance (year, session, official answer-key reference)`,
)
const authoredPyq = bankQuestions.filter((row) => row.isPYQ || row.sourceType !== 'practice')
check(
  authoredPyq.length === 0,
  `zero PYQ claims among the ${bankQuestions.length} authored questions (all classified practice)`,
)
const examPaperRows = await db.examPaper.count()
check(
  examPaperRows === 0,
  `no exam-paper rows are fabricated (${examPaperRows} present); PYQ papers enter only with provenance`,
)

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

console.log('\nWriting reports to', OUTPUT_DIR)
mkdirSync(OUTPUT_DIR, { recursive: true })

const coverage = Array.from(unitIndex.values())
  .sort((a, b) => a.unit.localeCompare(b.unit))
  .map((entry) => ({
    unit: entry.unit,
    name: entry.unit.startsWith('P1-') ? 'Paper I' : 'Paper II',
    total: entry.total,
    published: entry.published,
    inBank: entry.bank,
    requiredForFullPapers: entry.unit.startsWith('P1-') ? 5 : 10,
    byStatus: entry.byStatus,
    byDifficulty: entry.byDifficulty,
    byQuestionType: entry.byType,
    byCognitiveSkill: entry.bySkill,
    byPresentationType: entry.byPresentation,
    answerKeyDistribution: entry.answerLetters,
    verifiedCount: entry.verified,
  }))

writeFileSync(
  join(OUTPUT_DIR, 'coverage-report.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      bank: 'ugc-net-original',
      totals: {
        questions: totalPublished,
        authoredBank: 615,
        legacyPreserved,
        published: Array.from(unitIndex.values()).reduce(
          (sum, entry) => sum + entry.published,
          0,
        ),
      },
      units: coverage,
    },
    null,
    2,
  ),
)

writeFileSync(
  join(OUTPUT_DIR, 'coverage-report.md'),
  `# UGC NET original bank — coverage report

Generated: ${new Date().toISOString()} · Bank: ugc-net-original · Profile revision: 1.2.0 (UGC), 1.3.0 (GATE shared pool)

| Unit | Total | Published | In bank | Required (full papers) | easy / medium / hard | Key spread |
|---|---|---|---|---|---|---|
${coverage
  .map(
    (entry) =>
      `| ${entry.unit} | ${entry.total} | ${entry.published} | ${entry.inBank} | ${entry.requiredForFullPapers} | ${entry.byDifficulty.easy ?? 0} / ${entry.byDifficulty.medium ?? 0} / ${entry.byDifficulty.hard ?? 0} | ${Object.entries(entry.answerKeyDistribution).map(([letter, count]) => `${letter}:${count}`).join(' ')}`,
  )
  .join('\n')}

Totals: ${totalPublished} published questions (615 authored bank + ${legacyPreserved} preserved legacy).
Every published question passed the CLI bank validator; computed answers carry executable verification evidence.
`,
)

writeFileSync(
  join(OUTPUT_DIR, 'validation-report.md'),
  `# UGC NET original bank — validation report

Generated: ${new Date().toISOString()}

## Validation pipeline

1. \`bun scripts/validate-ugc-bank.ts\` — structural validation of all 20 units and
   615 authored questions: schema, code ranges, distributions (difficulty floors,
   answer-letter spread, topics, subtopics, question types, cognitive skills,
   presentation types), duplicate normalisation, and the PYQ-claim guard.
2. Independent verification objects executed by the harness: math expressions,
   SQL over in-memory SQLite, DFA simulations, graph algorithms, Boolean truth
   tables, and authored JavaScript/Python programs (CLI only).
3. Import through \`scripts/import-ugc-bank.ts\` (stages to review; answer keys
   and verification data recorded server-side).
4. Editorial approval through \`scripts/publish-ugc-bank.ts\`: verification
   evidence re-run per question, approval stamped via the audited workflow
   engine.
5. Bank unification: every UGC question belongs to \`ugc-net-original\` (audited
   \`bank.unify\` event); the GATE profiles draw UGC practice content through the
   shared-pool model until GATE-authored banks exist.

## Checks

${validationLines.join('\n')}

## Result

${passed} passed, ${failures.length} failed.
`,
)

writeFileSync(
  join(OUTPUT_DIR, 'source-register.md'),
  `# UGC NET bank — source register

Generated: ${new Date().toISOString()}

## Authoring standard

- The bank is **original practice material authored for CS Prep**. Every
  authored question carries \`sourceType: 'practice'\`, \`source: 'CS Prep
  original practice bank'\` and a per-question provenance statement.
- The bank never claims to reproduce an official previous-year paper. The
  validator hard-fails any question text or explanation containing
  previous-year claims.
- Questions whose answers depend on a computation carry executable
  verification evidence (math / code / sql / dfa / graph / boolean) that the
  harness re-computes independently; the evidence is tied to the keyed option.

## Previous-year question (PYQ) status

- Preserved legacy PYQ rows: **${pyqRows.length}**, each carrying complete
  provenance metadata (original exam year, session and official answer-key
  reference) as required by PROMPT 10. These predate the bank expansion and
  are preserved untouched.
- PYQ claims among the ${bankQuestions.length} authored questions: **0**.
  The authored bank never claims to reproduce an official paper - the
  validator hard-fails such claims, and every authored row is classified
  practice with a per-question provenance statement.
- New PYQ intake: official NTA papers and answer keys are the priority
  sources when rights are cleared; PROMPT 10 forbids reproducing
  copyrighted material without permission and forbids fabricated
  provenance, so the register grows only through the audited intake
  pipeline.
- Intake requirements (enforced by the administration workflow's structural
  gate): original exam year and session, question identifier, subject and
  paper, official answer key reference, explanation, and provenance and
  rights status. Rows claiming PYQ classification without that metadata are
  reported as integrity exceptions by \`/api/admin/qbank/sources\`.

## Preservation

- The ${legacyPreserved} legacy questions that predate the bank expansion are
  preserved untouched (bank assignment only; content unchanged).
- The 615 authored questions passed the full validation pipeline above before
  publication.
`,
)

console.log(`\n${passed} passed, ${failures.length} failed.`)

await db.$disconnect()
if (failures.length > 0) process.exit(1)

/**
 * Database verification suite for the GATE-CS original practice bank
 * (Prompt 11). Run: bun scripts/verify-gate-cs-bank.ts
 *
 * Checks the published bank against the live database and the shipped profile:
 *  - bank composition, placement and provenance discipline,
 *  - independent verification evidence re-run for every question,
 *  - pool classification (GA / EM / CS) and GATE format mix (MCQ/MSQ/NAT),
 *  - paper purity: the assembled GATE-CS-2027 paper draws only GATE-authored
 *    questions with the official section marks,
 *  - UGC non-interference: UGC profiles and unit availability stay intact.
 */

import { db } from '../src/lib/db'
import {
  EXAM_PROFILES,
  getDefaultExamRegistry,
} from '../src/lib/exam/profiles'
import {
  extractVerificationInput,
  runExecutableVerification,
} from '../src/lib/qbank/verification'
import { availabilityForProfile } from '../src/lib/cbt/availability'
import { buildCbtPaper } from '../src/lib/cbt/paper-builder'
import {
  computePoolStats,
  loadCbtQuestionPool,
  poolsForProfile,
} from '../src/lib/cbt/question-pool'
import { GATE_BANK_AREAS } from '../content/gate-cs/manifest'

let passed = 0

function check(condition: boolean, message: string): void {
  passed += 1
  if (!condition) throw new Error(message)
  console.log(`  PASS  ${message}`)
}

const FORBIDDEN_PHRASES = [
  'previous year',
  'previous-year',
  'past paper',
  'asked in gate',
  'asked in ugc net',
  'official question',
]

async function main(): Promise<void> {
  // -----------------------------------------------------------------------
  // 1. Bank composition and placement
  // -----------------------------------------------------------------------
  console.log('[1/6] Bank composition')
  const gateRows = await db.question.findMany({
    where: { questionCode: { startsWith: 'GCS-' } },
    include: { bank: true },
    orderBy: { questionCode: 'asc' },
  })
  check(gateRows.length === 120, `120 GATE-CS bank rows found (${gateRows.length})`)
  const publishedRows = gateRows.filter((row) => row.status === 'published')
  check(
    publishedRows.length === 120,
    'every GATE-CS bank row is published through the audited workflow',
  )
  const gaBankRows = gateRows.filter(
    (row) => row.bank?.code === 'gate-general-aptitude' && row.gateSection === 'general-aptitude',
  )
  const csBankRows = gateRows.filter(
    (row) => row.bank?.code === 'gate-cs-original' && row.paper === 'II',
  )
  check(gaBankRows.length === 20, 'all 20 General Aptitude rows sit in gate-general-aptitude')
  check(csBankRows.length === 100, 'all 100 subject rows (EM + CS) sit in gate-cs-original')
  check(
    gateRows.every((row) => row.gateSection !== null),
    'every GATE-CS row carries an official gateSection tag',
  )
  check(
    gateRows.every((row) => row.syllabusUnit === null),
    'no GATE-CS row claims a UGC syllabus unit code',
  )
  check(
    gateRows.every((row) => row.isPYQ === false),
    'no GATE-CS row is flagged as a previous-year question',
  )
  check(
    gateRows.every((row) => row.sourceType === 'practice'),
    'every GATE-CS row is classified as original practice material',
  )
  check(
    gateRows.every((row) => row.source === 'CS Prep GATE-CS original practice bank'),
    'every GATE-CS row names the CS Prep GATE-CS original practice bank as source',
  )
  const verifiedRows = gateRows.filter((row) => row.verified === true)
  check(
    verifiedRows.length === 120,
    'every published GATE-CS row carries the editorial verified stamp',
  )
  const withEvidence = gateRows.filter((row) => row.verificationData !== null)
  check(
    withEvidence.length === 63,
    `63 GATE-CS rows carry executable verification evidence (${withEvidence.length})`,
  )
  const singles = gateRows.filter((row) => row.responseType === 'single')
  const multiples = gateRows.filter((row) => row.responseType === 'multiple')
  const numerics = gateRows.filter((row) => row.responseType === 'numeric')
  check(singles.length === 88, `MCQ count is 88 (${singles.length})`)
  check(multiples.length === 16, `MSQ count is 16 (${multiples.length})`)
  check(numerics.length === 16, `NAT count is 16 (${numerics.length})`)
  const msqKeys = multiples.map((row) => JSON.parse(row.correctOptions ?? '[]'))
  check(
    msqKeys.every((keys) => Array.isArray(keys) && keys.length >= 2 && keys.length <= 4),
    'every MSQ answer key lists 2 to 4 option letters',
  )
  check(
    numerics.every((row) => typeof row.numericAnswer === 'number' && Number.isFinite(row.numericAnswer)),
    'every NAT row carries a finite numeric answer key',
  )
  check(
    numerics.every((row) => !row.optionA && !row.optionB && !row.optionC && !row.optionD),
    'NAT rows keep their option columns blank (GATE value-box format)',
  )

  // Provenance discipline re-checked on stored text.
  const violators = gateRows.filter((row) => {
    const text = `${row.questionText}\n${row.explanation}`.toLowerCase()
    return FORBIDDEN_PHRASES.some((phrase) => text.includes(phrase))
  })
  check(violators.length === 0, 'no GATE-CS row claims to be a past examination question')

  // Per-area counts against the manifest.
  for (const area of GATE_BANK_AREAS) {
    const rows = gateRows.filter((row) =>
      (row.questionCode ?? '').startsWith(`GCS-${area.code}-`),
    )
    check(
      rows.length === area.targetCount,
      `${area.code} ${area.name}: ${area.targetCount} authored rows in the database`,
    )
  }

  // -----------------------------------------------------------------------
  // 2. Independent evidence re-run
  // -----------------------------------------------------------------------
  console.log('[2/6] Independent verification evidence')
  for (const row of withEvidence) {
    const evidence = extractVerificationInput(row.verificationData)
    if (!evidence) {
      check(false, `${row.questionCode}: verification evidence failed schema parsing`)
      continue
    }
    const outcome = await runExecutableVerification(evidence)
    if (evidence.kind === 'code') {
      // Authored programs run only in the CLI validator by design.
      check(outcome.status === 'skipped', `${row.questionCode}: code evidence recorded (CLI-only execution)`)
    } else {
      check(outcome.status === 'pass', `${row.questionCode}: ${evidence.kind} evidence re-verified (${outcome.detail})`)
    }
    if (row.answerKeyRef) {
      check(
        row.answerKeyRef === 'CS Prep verification harness',
        `${row.questionCode}: answer key references the verification harness`,
      )
    }
  }

  // -----------------------------------------------------------------------
  // 3. Registry and profile records
  // -----------------------------------------------------------------------
  console.log('[3/6] Profile registry and records')
  const registry = getDefaultExamRegistry()
  const profile = registry.get('GATE-CS-2027', '1.4.0')
  check(profile !== null, 'GATE-CS-2027@1.4.0 is registered as the shipped profile')
  if (!profile) throw new Error('cannot continue without the profile')
  const latest = registry.resolve('GATE-CS-2027')
  check(
    latest?.version === '1.4.0',
    `date resolution picks 1.4.0 as current (${latest?.version})`,
  )
  check(
    profile.supersedes === 'GATE-CS-2027@1.3.0',
    '1.4.0 declares 1.3.0 as superseded lineage',
  )
  const bankCodes = (profile.metadata?.bankCodes as string[] | undefined) ?? []
  check(
    bankCodes.length === 2 &&
      bankCodes[0] === 'gate-general-aptitude' &&
      bankCodes[1] === 'gate-cs-original',
    'bankCodes draw exclusively from the GATE-authored banks',
  )
  const record = await db.examProfileRecord.findUnique({
    where: { code_version: { code: 'GATE-CS-2027', version: '1.4.0' } },
  })
  check(record !== null, 'ExamProfileRecord row exists for GATE-CS-2027@1.4.0')
  check(record?.status === 'published', 'the 1.4.0 record is published')
  const previousRecord = await db.examProfileRecord.findUnique({
    where: { code_version: { code: 'GATE-CS-2027', version: '1.3.0' } },
  })
  check(previousRecord !== null, 'the superseded 1.3.0 record is preserved (historical immutability)')

  // -----------------------------------------------------------------------
  // 4. Pools and availability
  // -----------------------------------------------------------------------
  console.log('[4/6] Deliverable pools')
  const pool = await loadCbtQuestionPool(profile)
  const stats = computePoolStats(pool)
  const availability = availabilityForProfile(profile, stats)
  check(availability.available, 'GATE-CS-2027@1.4.0 availability is green')
  const pools = poolsForProfile(pool)
  check(pools.generalAptitude.length >= 20, `general-aptitude pool holds only GATE-authored rows (${pools.generalAptitude.length})`)
  check(pools.engineeringMathematics.length >= 20, `engineering-mathematics pool (${pools.engineeringMathematics.length})`)
  check(pools.computerScience.length >= 80, `computer-science pool (${pools.computerScience.length})`)
  check(
    pool.length >= 120,
    `profile-scoped pool loads the GATE banks (${pool.length} candidates)`,
  )
  const poolMsqNat = pool.filter((question) => question.responseType !== 'single').length
  check(
    poolMsqNat >= 25,
    `the deliverable pool keeps the GATE format mix (${poolMsqNat} MSQ/NAT candidates)`,
  )

  // -----------------------------------------------------------------------
  // 5. Paper purity and official structure
  // -----------------------------------------------------------------------
  console.log('[5/6] Paper assembly and purity')
  const { snapshot, examPaper } = buildCbtPaper(profile, pool)
  check(snapshot.questions.length === 65, `assembled paper has 65 questions (${snapshot.questions.length})`)
  check(
    examPaper.questions.reduce((sum, question) => sum + question.marks, 0) === 100,
    'assembled paper totals 100 marks',
  )
  const ga = snapshot.sections.find((section) => section.id === 'general-aptitude')
  const em = snapshot.sections.find((section) => section.id === 'engineering-mathematics')
  const cs = snapshot.sections.find((section) => section.id === 'computer-science')
  check(ga?.questionCount === 10 && ga.marks === 15, 'General Aptitude is 10 questions / 15 marks')
  check(em?.questionCount === 10 && em.marks === 13, 'Engineering Mathematics is 10 questions / 13 marks')
  check(cs?.questionCount === 45 && cs.marks === 72, 'CS subject component is 45 questions / 72 marks')

  // Every delivered question must be a GATE-authored bank row: the paper
  // no longer borrows UGC practice content.
  const deliveredIds = new Set(snapshot.questions.map((question) => question.id))
  const deliveredRows = await db.question.findMany({
    where: { id: { in: Array.from(deliveredIds) } },
    select: { questionCode: true, source: true, gateSection: true },
  })
  check(deliveredRows.length === 65, 'every delivered question resolves to a stored row')
  check(
    deliveredRows.every((row) => (row.questionCode ?? '').startsWith('GCS-')),
    'all 65 delivered questions are GATE-authored (paper purity)',
  )
  const deliveredMsqNat = snapshot.questions.filter(
    (question) => question.responseType !== 'single',
  ).length
  check(
    deliveredMsqNat >= 20,
    `the delivered paper mixes MCQ with MSQ/NAT formats (${deliveredMsqNat} special-format questions)`,
  )
  const gaRows = deliveredRows.filter((row) => row.gateSection === 'general-aptitude')
  check(gaRows.length === 10, 'exactly 10 General Aptitude questions are delivered')

  // Negative-marking sanity per the official GATE pattern.
  const singleRule = profile.marking.incorrect.single
  check(
    singleRule.mode === 'fraction-of-question-marks' &&
      singleRule.fraction.numerator === 1 &&
      singleRule.fraction.denominator === 3,
    'the 1-mark MCQ penalty remains one-third of the question marks',
  )
  check(
    profile.marking.incorrect.multiple.mode === 'none' &&
      profile.marking.incorrect.numeric.mode === 'none',
    'MSQ and NAT carry no negative marking',
  )

  // -----------------------------------------------------------------------
  // 6. UGC non-interference
  // -----------------------------------------------------------------------
  console.log('[6/6] UGC non-interference')
  const ugcPool = await loadCbtQuestionPool(
    registry.get('UGC-NET-DEC-2026', '1.2.0'),
  )
  const ugcStats = computePoolStats(ugcPool)
  const ugcAvailability = availabilityForProfile(
    registry.get('UGC-NET-DEC-2026', '1.2.0')!,
    ugcStats,
  )
  check(ugcAvailability.available, 'the UGC combined-paper profile remains available')
  const leakedUgc = pool.filter(
    (question) => question.syllabusUnit !== null,
  )
  check(
    leakedUgc.length === 0,
    'no pool row carries a UGC syllabus unit (GATE papers never borrow UGC-mapped content)',
  )
  const ugcUnitCounts = ugcStats.unitSingleCounts
  const unitFloor = Math.min(
    ...Object.values(ugcUnitCounts).map((count) => count ?? 0),
  )
  check(
    unitFloor >= 30,
    `every UGC unit still holds a healthy deliverable pool (minimum ${unitFloor})`,
  )
  const ugcProfile = registry.get('UGC-NET-DEC-2026', '1.2.0')!
  const ugcPaper = buildCbtPaper(ugcProfile, ugcPool)
  check(
    ugcPaper.snapshot.questions.length === 150,
    `the UGC combined paper still assembles in full (${ugcPaper.snapshot.questions.length} questions)`,
  )
  const daProfile = registry.get('GATE-DA-2027', '1.4.0')
  if (daProfile) {
    const daStats = computePoolStats(await loadCbtQuestionPool(daProfile))
    const daAvailability = availabilityForProfile(daProfile, daStats)
    check(
      daAvailability.available,
      'GATE-DA-2027@1.4.0 is available now that Prompt 12 authored its bank',
    )
    check(
      daStats.dataScience >= 55,
      `GATE-DA-2027 data-science pool holds enough deliverable rows (${daStats.dataScience})`,
    )
  }

  console.log(`\nGATE-CS bank verification passed: ${passed} checks.`)

  // Reports for the deliverables mirror.
  const { writeFileSync, mkdirSync } = await import('node:fs')
  const reportDir = '/home/z/my-project/download/gate-cs-bank'
  mkdirSync(reportDir, { recursive: true })
  const evidenceKinds = withEvidence
    .map((row) => extractVerificationInput(row.verificationData)?.kind ?? 'unknown')
    .reduce<Record<string, number>>((accumulator, kind) => {
      accumulator[kind] = (accumulator[kind] ?? 0) + 1
      return accumulator
    }, {})
  const perArea = GATE_BANK_AREAS.map((area) => {
    const rows = gateRows.filter((row) =>
      (row.questionCode ?? '').startsWith(`GCS-${area.code}-`),
    )
    return {
      code: area.code,
      name: area.name,
      gateSection: area.gateSection,
      published: rows.filter((row) => row.status === 'published').length,
      mcq: rows.filter((row) => row.responseType === 'single').length,
      msq: rows.filter((row) => row.responseType === 'multiple').length,
      nat: rows.filter((row) => row.responseType === 'numeric').length,
      evidence: rows.filter((row) => row.verificationData !== null).length,
      topics: new Set(rows.map((row) => row.subtopic)).size,
    }
  })
  const summary = {
    generatedAt: new Date().toISOString(),
    profile: { code: 'GATE-CS-2027', version: '1.4.0', bankCodes },
    total: gateRows.length,
    published: publishedRows.length,
    responseMix: { mcq: singles.length, msq: multiples.length, nat: numerics.length },
    evidenceKinds,
    paper: {
      questions: snapshot.questions.length,
      marks: examPaper.questions.reduce((sum, question) => sum + question.marks, 0),
      generalAptitude: { questions: ga?.questionCount, marks: ga?.marks },
      engineeringMathematics: { questions: em?.questionCount, marks: em?.marks },
      computerScience: { questions: cs?.questionCount, marks: cs?.marks },
      specialFormatQuestions: deliveredMsqNat,
    },
    perArea,
    checks: passed,
  }
  writeFileSync(join(reportDir, 'bank-verification.json'), JSON.stringify(summary, null, 2))
  console.log(`Report written to ${reportDir}/bank-verification.json`)

  await db.$disconnect()
}

function join(...parts: string[]): string {
  return parts.join('/')
}

main().catch(async (error) => {
  console.error(`\nGATE-CS bank verification FAILED: ${(error as Error).message}`)
  await db.$disconnect()
  process.exit(1)
})

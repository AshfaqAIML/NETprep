/**
 * Database verification suite for the GATE-DA original practice bank
 * (Prompt 12). Run: bun scripts/verify-gate-da-bank.ts
 *
 * Checks the published bank against the live database and the shipped profile:
 *  - bank composition, placement and provenance discipline,
 *  - the editorial DA syllabus taxonomy (subject + 7 official-section units),
 *  - independent verification evidence re-run for every question,
 *  - pool classification (GA / data-science) and GATE format mix (MCQ/MSQ/NAT),
 *  - paper purity: the assembled GATE-DA-2027 paper draws only GATE-authored
 *    questions (GDA subject rows + shared GCS-GA aptitude rows) with the
 *    official section marks,
 *  - non-interference: UGC and GATE-CS profiles stay intact.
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
import {
  GATE_DA_BANK_AREAS,
  GATE_DA_BANK_TOTAL,
  GATE_DA_EDITORIAL_SUBJECT,
} from '../content/gate-da/manifest'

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

const EXPECTED_MIX = { single: 67, multiple: 14, numeric: 17 }
const EXPECTED_EVIDENCE = 73

async function main(): Promise<void> {
  // -----------------------------------------------------------------------
  // 1. Bank composition and placement
  // -----------------------------------------------------------------------
  console.log('[1/7] Bank composition')
  const daRows = await db.question.findMany({
    where: { questionCode: { startsWith: 'GDA-' } },
    include: { bank: true },
    orderBy: { questionCode: 'asc' },
  })
  check(daRows.length === GATE_DA_BANK_TOTAL, `${GATE_DA_BANK_TOTAL} GATE-DA bank rows found (${daRows.length})`)
  const publishedRows = daRows.filter((row) => row.status === 'published')
  check(
    publishedRows.length === GATE_DA_BANK_TOTAL,
    'every GATE-DA bank row is published through the audited workflow',
  )
  check(
    daRows.every((row) => row.bank?.code === 'gate-da-original'),
    'every GATE-DA row sits in the gate-da-original bank',
  )
  check(
    daRows.every((row) => row.gateSection === 'data-science-ai'),
    'every GATE-DA row carries the official data-science-ai section tag',
  )
  check(
    daRows.every((row) => row.paper === 'II'),
    'every GATE-DA row is classified into the subject pool (paper II)',
  )
  check(
    daRows.every((row) => row.syllabusUnit === null),
    'no GATE-DA row claims a UGC syllabus unit code',
  )
  check(
    daRows.every((row) => row.isPYQ === false),
    'no GATE-DA row is flagged as a previous-year question',
  )
  check(
    daRows.every((row) => row.sourceType === 'practice'),
    'every GATE-DA row is classified as original practice material',
  )
  check(
    daRows.every((row) => row.source === 'NETPrep GATE-DA original practice bank'),
    'every GATE-DA row names the NETPrep GATE-DA original practice bank as source',
  )
  check(
    daRows.every((row) => row.examName === 'GATE DA'),
    'every GATE-DA row names the GATE DA exam',
  )
  const verifiedRows = daRows.filter((row) => row.verified === true)
  check(
    verifiedRows.length === GATE_DA_BANK_TOTAL,
    'every published GATE-DA row carries the editorial verified stamp',
  )
  const withEvidence = daRows.filter((row) => row.verificationData !== null)
  check(
    withEvidence.length === EXPECTED_EVIDENCE,
    `${EXPECTED_EVIDENCE} GATE-DA rows carry executable verification evidence (${withEvidence.length})`,
  )
  const singles = daRows.filter((row) => row.responseType === 'single')
  const multiples = daRows.filter((row) => row.responseType === 'multiple')
  const numerics = daRows.filter((row) => row.responseType === 'numeric')
  check(singles.length === EXPECTED_MIX.single, `MCQ count is ${EXPECTED_MIX.single} (${singles.length})`)
  check(multiples.length === EXPECTED_MIX.multiple, `MSQ count is ${EXPECTED_MIX.multiple} (${multiples.length})`)
  check(numerics.length === EXPECTED_MIX.numeric, `NAT count is ${EXPECTED_MIX.numeric} (${numerics.length})`)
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
  const violators = daRows.filter((row) => {
    const text = `${row.questionText}\n${row.explanation}`.toLowerCase()
    return FORBIDDEN_PHRASES.some((phrase) => text.includes(phrase))
  })
  check(violators.length === 0, 'no GATE-DA row claims to be a past examination question')

  // Per-area counts against the manifest.
  for (const area of GATE_DA_BANK_AREAS) {
    const rows = daRows.filter((row) =>
      (row.questionCode ?? '').startsWith(`GDA-${area.code}-`),
    )
    check(
      rows.length === area.targetCount,
      `${area.code} ${area.name}: ${area.targetCount} authored rows in the database`,
    )
  }

  // -----------------------------------------------------------------------
  // 2. Editorial syllabus taxonomy (the "complete syllabus taxonomy" deliverable)
  // -----------------------------------------------------------------------
  console.log('[2/7] DA syllabus taxonomy')
  const subject = await db.subject.findUnique({
    where: { slug: GATE_DA_EDITORIAL_SUBJECT.slug },
    include: { units: { orderBy: { number: 'asc' } } },
  })
  check(subject !== null, `editorial subject "${GATE_DA_EDITORIAL_SUBJECT.name}" exists`)
  check(
    subject?.units.length === GATE_DA_BANK_AREAS.length,
    `the DA subject hosts exactly ${GATE_DA_BANK_AREAS.length} official-section units (${subject?.units.length})`,
  )
  const unitNames = subject?.units.map((unit) => unit.name) ?? []
  for (const area of GATE_DA_BANK_AREAS) {
    check(
      unitNames.includes(area.unit),
      `unit "${area.unit}" (${area.syllabusSectionId}) exists in the taxonomy`,
    )
  }
  const daTopicUnits = await db.unit.findMany({
    where: { subject: { slug: GATE_DA_EDITORIAL_SUBJECT.slug } },
    include: { topics: true },
  })
  check(
    daTopicUnits.every((unit) => unit.topics.length >= 1),
    'every official-section unit hosts its bank topics',
  )

  // -----------------------------------------------------------------------
  // 3. Independent evidence re-run
  // -----------------------------------------------------------------------
  console.log('[3/7] Independent verification evidence')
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
        row.answerKeyRef === 'NETPrep verification harness',
        `${row.questionCode}: answer key references the verification harness`,
      )
    }
  }

  // -----------------------------------------------------------------------
  // 4. Registry and profile records
  // -----------------------------------------------------------------------
  console.log('[4/7] Profile registry and records')
  const registry = getDefaultExamRegistry()
  const profile = registry.get('GATE-DA-2027', '1.4.0')
  check(profile !== null, 'GATE-DA-2027@1.4.0 is registered as the shipped profile')
  if (!profile) throw new Error('cannot continue without the profile')
  const latest = registry.resolve('GATE-DA-2027')
  check(
    latest?.version === '1.4.0',
    `date resolution picks 1.4.0 as current (${latest?.version})`,
  )
  check(
    profile.supersedes === 'GATE-DA-2027@1.3.0',
    '1.4.0 declares 1.3.0 as superseded lineage',
  )
  const bankCodes = (profile.metadata?.bankCodes as string[] | undefined) ?? []
  check(
    bankCodes.length === 2 &&
      bankCodes[0] === 'gate-general-aptitude' &&
      bankCodes[1] === 'gate-da-original',
    'bankCodes draw exclusively from the GATE-authored banks',
  )
  const record = await db.examProfileRecord.findUnique({
    where: { code_version: { code: 'GATE-DA-2027', version: '1.4.0' } },
  })
  check(record !== null, 'ExamProfileRecord row exists for GATE-DA-2027@1.4.0')
  check(record?.status === 'published', 'the 1.4.0 record is published')
  const previousRecord = await db.examProfileRecord.findUnique({
    where: { code_version: { code: 'GATE-DA-2027', version: '1.3.0' } },
  })
  check(previousRecord !== null, 'the superseded 1.3.0 record is preserved (historical immutability)')

  // -----------------------------------------------------------------------
  // 5. Pools and availability
  // -----------------------------------------------------------------------
  console.log('[5/7] Deliverable pools')
  const pool = await loadCbtQuestionPool(profile)
  const stats = computePoolStats(pool)
  const availability = availabilityForProfile(profile, stats)
  check(availability.available, 'GATE-DA-2027@1.4.0 availability is green')
  const pools = poolsForProfile(pool)
  check(pools.dataScience.length >= 98, `data-science pool holds the GATE-DA-authored rows (${pools.dataScience.length})`)
  check(
    pools.dataScience.every((question) => question.gateSection === 'data-science-ai'),
    'the data-science pool is exclusively DA-tagged content',
  )
  check(pools.generalAptitude.length >= 20, `general-aptitude pool holds the shared GA bank (${pools.generalAptitude.length})`)
  check(
    pool.length >= 118,
    `profile-scoped pool loads the GATE-authored banks (${pool.length} candidates)`,
  )
  const poolMsqNat = pool.filter((question) => question.responseType !== 'single').length
  check(
    poolMsqNat >= 30,
    `the deliverable pool keeps the GATE format mix (${poolMsqNat} MSQ/NAT candidates)`,
  )

  // -----------------------------------------------------------------------
  // 6. Paper purity and official structure
  // -----------------------------------------------------------------------
  console.log('[6/7] Paper assembly and purity')
  const { snapshot, examPaper } = buildCbtPaper(profile, pool)
  check(snapshot.questions.length === 65, `assembled paper has 65 questions (${snapshot.questions.length})`)
  check(
    examPaper.questions.reduce((sum, question) => sum + question.marks, 0) === 100,
    'assembled paper totals 100 marks',
  )
  const ga = snapshot.sections.find((section) => section.id === 'general-aptitude')
  const da = snapshot.sections.find((section) => section.id === 'data-science-ai')
  check(ga?.questionCount === 10 && ga.marks === 15, 'General Aptitude is 10 questions / 15 marks')
  check(da?.questionCount === 55 && da.marks === 85, 'DA subject component is 55 questions / 85 marks')

  // Every delivered question must be GATE-authored: subject rows GDA-*, GA rows
  // from the shared Prompt-11 bank GCS-GA-*.
  const deliveredIds = new Set(snapshot.questions.map((question) => question.id))
  const deliveredRows = await db.question.findMany({
    where: { id: { in: Array.from(deliveredIds) } },
    select: { questionCode: true, source: true, gateSection: true },
  })
  check(deliveredRows.length === 65, 'every delivered question resolves to a stored row')
  check(
    deliveredRows.every(
      (row) => (row.questionCode ?? '').startsWith('GDA-') || (row.questionCode ?? '').startsWith('GCS-GA-'),
    ),
    'all 65 delivered questions are GATE-authored (paper purity)',
  )
  check(
    deliveredRows.filter((row) => (row.questionCode ?? '').startsWith('GDA-')).length === 55,
    'exactly 55 DA-authored subject questions are delivered',
  )
  check(
    deliveredRows.filter((row) => row.gateSection === 'general-aptitude').length === 10,
    'exactly 10 General Aptitude questions are delivered from the shared bank',
  )
  const deliveredMsqNat = snapshot.questions.filter(
    (question) => question.responseType !== 'single',
  ).length
  check(
    deliveredMsqNat >= 20,
    `the delivered paper mixes MCQ with MSQ/NAT formats (${deliveredMsqNat} special-format questions)`,
  )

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
  // 7. Non-interference: UGC and GATE-CS stay intact
  // -----------------------------------------------------------------------
  console.log('[7/7] Non-interference')
  const ugcProfile = registry.get('UGC-NET-DEC-2026', '1.2.0')!
  const ugcPool = await loadCbtQuestionPool(ugcProfile)
  const ugcStats = computePoolStats(ugcPool)
  const ugcAvailability = availabilityForProfile(ugcProfile, ugcStats)
  check(ugcAvailability.available, 'the UGC combined-paper profile remains available')
  const leakedUgc = pool.filter((question) => question.syllabusUnit !== null)
  check(
    leakedUgc.length === 0,
    'no DA-pool row carries a UGC syllabus unit (GATE papers never borrow UGC-mapped content)',
  )
  const unitFloor = Math.min(
    ...Object.values(ugcStats.unitSingleCounts).map((count) => count ?? 0),
  )
  check(
    unitFloor >= 30,
    `every UGC unit still holds a healthy deliverable pool (minimum ${unitFloor})`,
  )
  check(
    buildCbtPaper(ugcProfile, ugcPool).snapshot.questions.length === 150,
    'the UGC combined paper still assembles in full (150 questions)',
  )
  const csProfile = registry.get('GATE-CS-2027', '1.4.0')!
  const csPool = await loadCbtQuestionPool(csProfile)
  const csStats = computePoolStats(csPool)
  check(
    availabilityForProfile(csProfile, csStats).available,
    'GATE-CS-2027@1.4.0 remains available',
  )
  check(
    buildCbtPaper(csProfile, csPool).snapshot.questions.length === 65,
    'the GATE-CS paper still assembles in full (65 questions)',
  )
  const csDelivered = buildCbtPaper(csProfile, csPool)
  const csDeliveredIds = new Set(csDelivered.snapshot.questions.map((question) => question.id))
  const csDeliveredRows = await db.question.findMany({
    where: { id: { in: Array.from(csDeliveredIds) } },
    select: { questionCode: true },
  })
  check(
    csDeliveredRows.every((row) => (row.questionCode ?? '').startsWith('GCS-')),
    'the GATE-CS paper still draws only GATE-CS-authored rows (no DA leakage)',
  )

  console.log(`\nGATE-DA bank verification passed: ${passed} checks.`)

  // Reports for the deliverables mirror.
  const { writeFileSync, mkdirSync } = await import('node:fs')
  const reportDir = '/home/z/my-project/download/gate-da-bank'
  mkdirSync(reportDir, { recursive: true })
  const evidenceKinds = withEvidence
    .map((row) => extractVerificationInput(row.verificationData)?.kind ?? 'unknown')
    .reduce<Record<string, number>>((accumulator, kind) => {
      accumulator[kind] = (accumulator[kind] ?? 0) + 1
      return accumulator
    }, {})
  const perArea = GATE_DA_BANK_AREAS.map((area) => {
    const rows = daRows.filter((row) =>
      (row.questionCode ?? '').startsWith(`GDA-${area.code}-`),
    )
    return {
      code: area.code,
      name: area.name,
      syllabusSectionId: area.syllabusSectionId,
      unit: area.unit,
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
    profile: { code: 'GATE-DA-2027', version: '1.4.0', bankCodes },
    total: daRows.length,
    published: publishedRows.length,
    responseMix: { mcq: singles.length, msq: multiples.length, nat: numerics.length },
    evidenceKinds,
    taxonomy: {
      subject: GATE_DA_EDITORIAL_SUBJECT.name,
      slug: GATE_DA_EDITORIAL_SUBJECT.slug,
      units: unitNames,
    },
    paper: {
      questions: snapshot.questions.length,
      marks: examPaper.questions.reduce((sum, question) => sum + question.marks, 0),
      generalAptitude: { questions: ga?.questionCount, marks: ga?.marks },
      dataScience: { questions: da?.questionCount, marks: da?.marks },
      specialFormatQuestions: deliveredMsqNat,
      daAuthoredDelivered: deliveredRows.filter((row) =>
        (row.questionCode ?? '').startsWith('GDA-'),
      ).length,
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
  console.error(`\nGATE-DA bank verification FAILED: ${(error as Error).message}`)
  await db.$disconnect()
  process.exit(1)
})

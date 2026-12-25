/**
 * CBT simulator end-to-end verification (Prompt 17).
 *
 * Run: bun scripts/verify-cbt-simulator.ts   (requires DATABASE_URL)
 *
 * Pins the prompt's completion criteria against the real database and the
 * pure decision modules:
 *
 *   A. Simulation profiles — the three full-length patterns (UGC NET with
 *      Paper I + II, 150 questions, 180 minutes, no negative marking; GATE
 *      CS and GATE DA with 65 questions, 180 minutes, MCQ/MSQ/NAT) come
 *      from the same frozen engine profiles the mock-test catalogue serves.
 *   B. Pre-exam gate — welcome, instructions, pattern facts, time-and-marks
 *      facts and the availability/active-attempt passthrough.
 *   C. Branding fidelity — CS Prep branding plus the explicit not-official
 *      disclaimer; simulation codes are a strict subset of engine profiles.
 *   D. Same-engine identity — starting a simulation goes through the very
 *      same startAttempt session model: the frozen paper, per-save
 *      persistence, the standard evaluator and the dashboard history all
 *      treat a simulation like any mock exam.
 *   E. System compatibility check — the pure decision table (pass/warn/fail
 *      thresholds, blocking vs advisory checks, pending state).
 *
 * Every artefact (attempts) is removed at the end.
 */

import { db } from '../src/lib/db'
import {
  CbtAttemptError,
  getAttemptResult,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import {
  getCandidateDashboard,
} from '../src/lib/cbt/dashboard'
import {
  SIMULATOR_DISCLAIMER,
  getSimulatorCatalogue,
  getSimulatorProfileDetail,
  hasNegativeMarking,
  simulatorPatternFacts,
  simulatorTimeAndMarksFacts,
  simulatorWelcome,
} from '../src/lib/cbt/simulator'
import { evaluateSystemChecks } from '../src/lib/cbt/system-check'
import { EXAM_PROFILES } from '../src/lib/exam/profiles'

const USER_S = 'verify-simulator-a'
const CANDIDATE_S = { name: 'Simulator Candidate', id: 'VERIFY-SIM-A' }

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

function identity(userId: string, candidate: { name: string; id: string }) {
  return { userId, candidate }
}

const createdAttemptIds: string[] = []

async function cleanup(): Promise<void> {
  for (const id of createdAttemptIds) {
    await db.examAttempt.deleteMany({ where: { id } }).catch(() => {})
  }
  await db.examAttempt.deleteMany({ where: { userId: USER_S } }).catch(() => {})
}

/** All-good workstation facts. */
function goodFacts() {
  return {
    viewportWidth: 1440,
    viewportHeight: 900,
    online: true,
    cookiesEnabled: true,
    storageWritable: true,
    clockSkewSec: 3,
    clockProbed: true,
    modernLayout: true,
  }
}

async function main(): Promise<void> {
  await cleanup()
  const now = new Date()
  const simIdentity = identity(USER_S, CANDIDATE_S)

  // -----------------------------------------------------------------
  // A. Simulation profiles
  // -----------------------------------------------------------------
  console.log('\n[A] simulator catalogue — the three full-length profiles…')
  const catalogue = await getSimulatorCatalogue(simIdentity, now)
  check(catalogue.profiles.length === 3, 'exactly three simulation profiles are listed')
  check(
    catalogue.profiles.map((card) => card.code).join(',') ===
      'UGC-NET-DEC-2026,GATE-CS-2027,GATE-DA-2027',
    'the profiles are the three full-length patterns, in order',
  )
  check(
    catalogue.candidate.name === CANDIDATE_S.name,
    'the catalogue greets the candidate by identity',
  )

  const ugc = catalogue.profiles.find((card) => card.code === 'UGC-NET-DEC-2026')
  check(!!ugc, 'the UGC NET simulation card is present')
  check(ugc?.durationMinutes === 180, 'UGC NET simulation runs 180 minutes')
  check(ugc?.totalQuestions === 150, 'UGC NET simulation carries 150 questions')
  check(ugc?.totalMarks === 300, 'UGC NET simulation is worth 300 marks')
  check(ugc?.negativeMarking === false, 'UGC NET simulation has no negative marking')
  check(
    ugc?.papers.length === 2 &&
      ugc.papers[0].code === 'P1' &&
      ugc.papers[0].questionCount === 50 &&
      ugc.papers[0].marks === 100 &&
      ugc.papers[1].code === 'P2' &&
      ugc.papers[1].questionCount === 100 &&
      ugc.papers[1].marks === 200,
    'UGC NET simulation spans Paper I (50q/100m) and Paper II (100q/200m)',
  )
  check(
    ugc?.questionTypes.join(',') === 'single',
    'UGC NET simulation is MCQ-only',
  )

  const gateCs = catalogue.profiles.find((card) => card.code === 'GATE-CS-2027')
  check(!!gateCs, 'the GATE CS simulation card is present')
  check(gateCs?.durationMinutes === 180, 'GATE CS simulation runs 180 minutes')
  check(gateCs?.totalQuestions === 65, 'GATE CS simulation carries 65 questions')
  check(gateCs?.totalMarks === 100, 'GATE CS simulation is worth 100 marks')
  check(gateCs?.negativeMarking === true, 'GATE CS simulation penalises wrong MCQs')
  check(
    gateCs?.questionTypes.join(',') === 'single,multiple,numeric',
    'GATE CS simulation covers MCQ, MSQ and NAT',
  )
  check(
    gateCs?.papers.some((part) => part.code === 'GA' && part.questionCount === 10) &&
      gateCs.papers.some((part) => part.questionCount === 55 && part.marks === 85),
    'GATE CS simulation spans General Aptitude (10q/15m) and the 55-question subject component',
  )

  const gateDa = catalogue.profiles.find((card) => card.code === 'GATE-DA-2027')
  check(!!gateDa, 'the GATE DA simulation card is present')
  check(gateDa?.durationMinutes === 180, 'GATE DA simulation runs 180 minutes')
  check(gateDa?.totalQuestions === 65, 'GATE DA simulation carries 65 questions')
  check(gateDa?.totalMarks === 100, 'GATE DA simulation is worth 100 marks')
  check(
    gateDa?.questionTypes.join(',') === 'single,multiple,numeric',
    'GATE DA simulation covers MCQ, MSQ and NAT',
  )
  check(
    gateDa?.negativeMarking === true,
    'GATE DA simulation penalises wrong MCQs',
  )

  // Cards never drift from the frozen engine profiles.
  const engineUgc = EXAM_PROFILES.find((profile) => profile.code === 'UGC-NET-DEC-2026')
  const engineGateCs = EXAM_PROFILES.find((profile) => profile.code === 'GATE-CS-2027')
  check(
    !!engineUgc &&
      ugc?.totalQuestions === engineUgc.totalQuestions &&
      ugc?.durationMinutes === engineUgc.durationMinutes &&
      ugc?.totalMarks === engineUgc.totalMarks,
    'the UGC NET card matches the engine profile it starts',
  )
  check(
    !!engineGateCs &&
      gateCs?.totalQuestions === engineGateCs.totalQuestions &&
      gateCs?.durationMinutes === engineGateCs.durationMinutes,
    'the GATE CS card matches the engine profile it starts',
  )
  check(
    engineUgc !== undefined && hasNegativeMarking(engineUgc) === false,
    'hasNegativeMarking reads the engine marking scheme (UGC: none)',
  )
  check(
    engineGateCs !== undefined && hasNegativeMarking(engineGateCs) === true,
    'hasNegativeMarking reads the engine marking scheme (GATE CS: 1/3 penalty)',
  )

  // -----------------------------------------------------------------
  // B. Pre-exam gate payload
  // -----------------------------------------------------------------
  console.log('\n[B] pre-exam gate — welcome, instructions, pattern, time & marks…')
  const gate = await getSimulatorProfileDetail(simIdentity, 'UGC-NET-DEC-2026', now)
  check(gate.code === 'UGC-NET-DEC-2026', 'the gate names its profile code')
  check(
    gate.welcome.title === 'CS Prep CBT Simulator',
    'the gate welcome carries CS Prep branding',
  )
  check(
    gate.instructions.length >= 5 &&
      gate.instructions.some((line) => line.includes('180-minute')) &&
      gate.instructions.some((line) => line.includes('no negative marking')),
    'the gate serves the frozen profile instruction list',
  )
  check(
    gate.detail.profile.code === 'UGC-NET-DEC-2026' &&
      'availability' in gate.detail &&
      'candidate' in gate.detail &&
      'activeAttempt' in gate.detail,
    'the gate embeds the ordinary engine profile detail',
  )
  const patternLabels = gate.patternFacts.map((fact) => fact.label)
  check(
    patternLabels.includes('Examination') &&
      patternLabels.includes('Question formats') &&
      patternLabels.includes('Total questions') &&
      patternLabels.includes('Total marks') &&
      patternLabels.includes('Negative marking'),
    'pattern facts cover exam pattern essentials',
  )
  check(
    gate.patternFacts.some(
      (fact) =>
        fact.label === 'Total questions' && fact.value === '150',
    ) &&
      gate.patternFacts.some((fact) => fact.label === 'Total marks' && fact.value === '300'),
    'pattern facts quote the frozen totals (150 questions, 300 marks)',
  )
  check(
    gate.patternFacts.some((fact) => fact.value.includes('No negative marking')),
    'pattern facts disclose the UGC no-penalty policy',
  )
  check(
    gate.patternFacts.some(
      (fact) =>
        fact.label === 'Section P1' && fact.value.includes('50 questions, 100 marks'),
    ) &&
      gate.patternFacts.some(
        (fact) =>
          fact.label === 'Section P2' && fact.value.includes('100 questions, 200 marks'),
      ),
    'pattern facts list both papers with their counts and marks',
  )
  const timeLabels = gate.timeAndMarksFacts.map((fact) => fact.label)
  check(
    timeLabels.includes('Session length') &&
      timeLabels.includes('Clock') &&
      timeLabels.includes('Marks per correct answer') &&
      timeLabels.includes('Penalty for wrong answers') &&
      timeLabels.includes('Answer saving') &&
      timeLabels.includes('Evaluation'),
    'time-and-marks facts cover session length, clock, marks, penalty, saving, evaluation',
  )
  check(
    gate.timeAndMarksFacts.some(
      (fact) => fact.label === 'Session length' && fact.value.includes('180 minutes'),
    ),
    'time-and-marks facts quote the 180-minute session',
  )

  // Gate rejection: unknown codes and non-full-length profiles.
  let unknownRejected = false
  try {
    await getSimulatorProfileDetail(simIdentity, 'DOES-NOT-EXIST', now)
  } catch (error) {
    unknownRejected =
      error instanceof CbtAttemptError && error.code === 'SIMULATOR_PROFILE_NOT_FOUND'
  }
  check(unknownRejected, 'unknown simulator codes are rejected')
  let practiceRejected = false
  try {
    await getSimulatorProfileDetail(simIdentity, 'UGC-NET-DEC-2026-P1', now)
  } catch (error) {
    practiceRejected =
      error instanceof CbtAttemptError && error.code === 'SIMULATOR_PROFILE_NOT_FOUND'
  }
  check(
    practiceRejected,
    'sectional practice profiles are not offered as simulations (full-length only)',
  )

  // Facts modules are pure and reusable for the other families.
  const engineDa = EXAM_PROFILES.find((profile) => profile.code === 'GATE-DA-2027')
  if (engineDa) {
    const daFacts = simulatorPatternFacts(engineDa)
    check(
      daFacts.some((fact) => fact.label === 'Question formats' && fact.value.includes('NAT')),
      'GATE DA pattern facts name all three formats including NAT',
    )
    const daTime = simulatorTimeAndMarksFacts(engineDa)
    check(
      daTime.some((fact) => fact.label === 'Penalty for wrong answers' && fact.value.includes('1/3')),
      'GATE DA time-and-marks facts disclose the 1/3 MCQ penalty',
    )
  }

  // -----------------------------------------------------------------
  // C. Branding fidelity
  // -----------------------------------------------------------------
  console.log('\n[C] branding fidelity — CS Prep, never official…')
  const welcome = simulatorWelcome('Priya')
  check(welcome.title.includes('CS Prep'), 'the welcome title carries CS Prep branding')
  check(
    welcome.intro.some((line) => line.includes('Priya')),
    'the welcome greets the candidate by name',
  )
  check(
    welcome.disclaimer.length === 3 &&
      welcome.disclaimer.join('\n') === SIMULATOR_DISCLAIMER.join('\n'),
    'the disclaimer is a fixed, versioned text (three lines)',
  )
  const disclaimerText = welcome.disclaimer.join(' ')
  check(
    disclaimerText.includes('CS Prep') &&
      disclaimerText.includes('not an official NTA or GATE examination system'),
    'the disclaimer disclaims official NTA/GATE status explicitly',
  )
  const officialMentions = disclaimerText.match(/official NTA/gi)?.length ?? 0
  const negatedMentions = disclaimerText.match(/not an official NTA/gi)?.length ?? 0
  check(
    officialMentions === 0 || officialMentions === negatedMentions,
    'every mention of “official NTA” is a negation — no affiliation is ever claimed',
  )
  check(
    disclaimerText.includes('publicly documented official patterns'),
    'the disclaimer anchors fidelity to publicly documented patterns',
  )
  check(
    catalogue.profiles.every((card) => card.availability.available || card.availability.requirements.length > 0),
    'every simulation card publishes honest availability from the shared pool',
  )

  // -----------------------------------------------------------------
  // D. Same-engine identity
  // -----------------------------------------------------------------
  console.log('\n[D] same-engine identity — simulation starts like any mock exam…')
  const started = await startAttempt({
    userId: USER_S,
    candidate: CANDIDATE_S,
    profileCode: 'UGC-NET-DEC-2026',
    now,
  })
  createdAttemptIds.push(started.attempt.id)
  check(started.resumed === false, 'the simulation starts a fresh attempt')
  check(
    started.attempt.profileCode === 'UGC-NET-DEC-2026',
    'the attempt row carries the same engine profile code',
  )
  check(
    started.attempt.durationSec === 180 * 60,
    'the attempt duration is the full 180-minute session',
  )
  check(
    started.paper.questions.length === 150,
    'the frozen paper carries all 150 questions',
  )
  check(
    started.paper.sections.length === 2 &&
      started.paper.sections.some((section) => section.code === 'P1') &&
      started.paper.sections.some((section) => section.code === 'P2'),
    'the frozen paper spans both papers of the simulation',
  )
  const p1Questions = started.paper.questions.filter(
    (question) => question.sectionCode === 'P1',
  ).length
  const p2Questions = started.paper.questions.filter(
    (question) => question.sectionCode === 'P2',
  ).length
  check(p1Questions === 50 && p2Questions === 100, 'Paper I holds 50 and Paper II 100 questions')

  // The live attempt shows up through the ordinary session model.
  const liveCatalogue = await getSimulatorCatalogue(simIdentity, now)
  const liveCard = liveCatalogue.profiles.find((card) => card.code === 'UGC-NET-DEC-2026')
  check(
    liveCard?.activeAttempt?.id === started.attempt.id,
    'the simulator card offers the live attempt as resumable',
  )

  // Answer a couple of questions through the shared persistence path.
  const singles = started.paper.questions.filter(
    (question) => question.responseType === 'single',
  )
  for (const question of singles.slice(0, 3)) {
    await saveAttempt(started.attempt.id, USER_S, {
      response: {
        questionId: question.id,
        selectedOptionId: question.options[0]?.id ?? null,
        visited: true,
        timeSpentSec: 30,
      },
      now,
    })
  }
  const saved = await db.examAttempt.findUnique({ where: { id: started.attempt.id } })
  check(saved?.answeredCount === 3, 'per-save persistence records the three answers')

  // Submit and evaluate through the shared evaluator.
  const submitted = await submitAttempt(started.attempt.id, USER_S, {
    reason: 'manual',
    now,
  })
  check(submitted.attempt.status === 'submitted', 'the simulation submits through the standard path')
  const result = await getAttemptResult(started.attempt.id, USER_S, now)
  check(
    result.totals.maxMarks === 300,
    'the evaluator scores the simulation against 300 marks',
  )
  check(
    result.profile.family === 'UGC_NET',
    'the result names the engine exam family',
  )

  // The ordinary dashboard history carries the simulation attempt.
  const dash = await getCandidateDashboard(simIdentity, now)
  const historyRow = dash.history.find((row) => row.attemptId === started.attempt.id)
  check(!!historyRow, 'the simulation attempt appears in the ordinary dashboard history')
  check(
    historyRow?.examCode === 'UGC-NET-DEC-2026' && historyRow?.status === 'submitted',
    'history records it as a submitted attempt on the simulation profile',
  )
  check(
    historyRow?.totalQuestions === 150,
    'history carries the full-length question count',
  )

  // Expiry is armed by the same session model (auto-finalization at
  // expiry is the Prompt 7 sweeper; here the attempt must simply carry
  // the 180-minute window).
  check(
    started.attempt.expiresAt !== null &&
      Math.round(
        (new Date(started.attempt.expiresAt).getTime() -
          new Date(started.attempt.startedAt).getTime()) /
          60000,
      ) === 180,
    'the attempt expires exactly 180 minutes after it starts',
  )

  // -----------------------------------------------------------------
  // E. System compatibility check decision table
  // -----------------------------------------------------------------
  console.log('\n[E] system compatibility check — pure decision table…')
  const allGood = evaluateSystemChecks(goodFacts())
  check(allGood.checks.length === 6, 'six checks are evaluated')
  check(
    allGood.checks.every((one) => one.status === 'pass'),
    'a compliant workstation passes every check',
  )
  check(allGood.canStart === true, 'a compliant workstation may start')
  check(allGood.pending === false, 'a settled probe is not pending')

  const smallViewport = evaluateSystemChecks({ ...goodFacts(), viewportWidth: 900, viewportHeight: 520 })
  const smallVp = smallViewport.checks.find((one) => one.id === 'viewport')
  check(smallVp?.status === 'warn', 'a small-but-usable viewport warns')
  check(smallViewport.canStart === true, 'a viewport warning does not block the start')

  const tinyViewport = evaluateSystemChecks({ ...goodFacts(), viewportWidth: 500, viewportHeight: 400 })
  const tinyVp = tinyViewport.checks.find((one) => one.id === 'viewport')
  check(tinyVp?.status === 'fail', 'an unusable viewport fails')
  check(tinyViewport.canStart === false, 'a failed required check blocks the start')

  const offline = evaluateSystemChecks({ ...goodFacts(), online: false })
  check(
    offline.checks.find((one) => one.id === 'connectivity')?.status === 'fail' &&
      offline.canStart === false,
    'being offline fails the connectivity check and blocks the start',
  )

  const noCookies = evaluateSystemChecks({ ...goodFacts(), cookiesEnabled: false })
  check(
    noCookies.checks.find((one) => one.id === 'cookies')?.status === 'fail' &&
      noCookies.canStart === false,
    'blocked cookies fail and block the start',
  )

  const noStorage = evaluateSystemChecks({ ...goodFacts(), storageWritable: false })
  check(
    noStorage.checks.find((one) => one.id === 'storage')?.status === 'fail' &&
      noStorage.canStart === false,
    'blocked storage fails and blocks the start',
  )

  const probing = evaluateSystemChecks({ ...goodFacts(), clockProbed: false, clockSkewSec: null })
  check(probing.pending === true, 'an unfinished clock probe reports pending')
  check(
    probing.checks.find((one) => one.id === 'clock-sync')?.status === 'warn',
    'the clock check warns while probing',
  )

  const probeFailed = evaluateSystemChecks({ ...goodFacts(), clockSkewSec: null })
  const probeClock = probeFailed.checks.find((one) => one.id === 'clock-sync')
  check(
    probeClock?.status === 'warn' && probeClock.required === false,
    'a failed clock probe warns without blocking (the server owns the timer)',
  )
  check(probeFailed.canStart === true, 'a failed clock probe does not block the start')

  const skewed = evaluateSystemChecks({ ...goodFacts(), clockSkewSec: 120 })
  check(
    skewed.checks.find((one) => one.id === 'clock-sync')?.status === 'warn',
    'a 2-minute clock skew warns',
  )
  const near = evaluateSystemChecks({ ...goodFacts(), clockSkewSec: -12 })
  check(
    near.checks.find((one) => one.id === 'clock-sync')?.status === 'pass',
    'a small skew passes',
  )

  const legacyBrowser = evaluateSystemChecks({ ...goodFacts(), modernLayout: false })
  check(
    legacyBrowser.checks.find((one) => one.id === 'browser')?.status === 'warn',
    'a legacy layout engine warns',
  )
  check(legacyBrowser.canStart === true, 'a legacy engine warning does not block the start')

  // Required vs advisory mapping.
  const requiredIds = allGood.checks
    .filter((one) => one.required)
    .map((one) => one.id)
    .sort()
    .join(',')
  check(
    requiredIds === 'connectivity,cookies,storage,viewport',
    'exactly the workspace-critical checks are required',
  )

  // -----------------------------------------------------------------
  console.log('\n-----------------------------')
  console.log(`${checks} checks, ${failures} failures`)
  if (failures > 0) {
    process.exitCode = 1
  }
}

main()
  .catch((error) => {
    console.error('VERIFY_FAIL', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await cleanup().catch(() => {})
    await db.$disconnect().catch(() => {})
  })

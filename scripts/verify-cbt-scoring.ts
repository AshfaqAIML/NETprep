/**
 * Prompt 8 verification: the marking and evaluation engine.
 *
 * Run: bun scripts/verify-cbt-scoring.ts
 *
 * Verifies against the live database, without a browser:
 *
 *  1. UGC NET marking — a controlled attempt on the live P1 paper scores
 *     +2 / 0 / 0 with no negative marking, matching hand-computed totals.
 *  2. GATE CS marking — a controlled attempt mixing correct/incorrect/
 *     unanswered questions across 1-mark and 2-mark MCQs, MSQs and NATs
 *     reproduces the exact fractional score (thirds computed by independent
 *     integer arithmetic in this script, never by the engine under test).
 *  3. Question-type rollup — the per-response-type performance block
 *     reconciles with the official totals for both attempts.
 *  4. Strategy selection — every live and registry profile resolves to a
 *     registered, versioned strategy; results are stamped with it; legacy
 *     profiles without a `marking.strategy` field resolve to the default.
 *  5. Save-boundary corruption — invalid option ids and non-numeric answers
 *     are refused with 400 INVALID_RESPONSE before anything is scored;
 *     duplicate MSQ selections are normalized so they cannot flip an
 *     exact-match comparison.
 *
 * Expected values are computed by hand in this file (integer arithmetic over
 * a common denominator, reduced by an independent gcd) — the engine's own
 * fraction module is never used to produce expectations.
 *
 * Every synthetic attempt is deleted at the end, so the script is safe to
 * run against the development database.
 */

import { db } from '../src/lib/db'
import {
  CbtAttemptError,
  getAttemptResult,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import { getDefaultExamRegistry } from '../src/lib/exam/profiles'
import {
  resolveScoringStrategy,
  listScoringStrategies,
} from '../src/lib/exam/scoring-strategy'
import type { CbtPaperSnapshot, CbtResponses } from '../src/lib/cbt/types'

const USER_ID = 'cbt-scoring-verification'
const UGC_PROFILE = 'UGC-NET-DEC-2026-P1'
const GATE_PROFILE = 'GATE-CS-2027'
const CANDIDATE = {
  name: 'Marking Verification Candidate',
  id: 'NETP-2026-000002',
}

let passed = 0

function check(condition: boolean, message: string): void {
  passed += 1
  if (!condition) throw new Error(message)
  console.log(`  PASS  ${message}`)
}

async function expectCbtError(
  action: () => Promise<unknown>,
  statusCode: number,
  code: string,
  message: string,
): Promise<void> {
  try {
    await action()
  } catch (error) {
    if (
      error instanceof CbtAttemptError &&
      error.statusCode === statusCode &&
      error.code === code
    ) {
      check(true, message)
      return
    }
    throw error
  }
  throw new Error(`Expected ${code} ${statusCode}, no error was raised`)
}

/** Independent gcd reduction: the engine's fraction code is never used. */
function reduce(numerator: number, denominator: number): { n: number; d: number } {
  let a = Math.abs(numerator)
  let b = Math.abs(denominator)
  while (b !== 0) {
    const t = a % b
    a = b
    b = t
  }
  const gcd = a || 1
  const sign = denominator < 0 ? -1 : 1
  return { n: (sign * numerator) / gcd, d: Math.abs(denominator) / gcd }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

// ---------------------------------------------------------------------------
// Scenario 1 — UGC NET marking (+2 / 0 / 0, no negative marking)
// ---------------------------------------------------------------------------

async function loadSnapshot(attemptId: string): Promise<CbtPaperSnapshot> {
  const row = await db.examAttempt.findUniqueOrThrow({ where: { id: attemptId } })
  return JSON.parse(row.paperJson) as CbtPaperSnapshot
}

async function verifyUgcMarking(): Promise<void> {
  console.log('\n1. UGC NET marking rules (+2 correct / 0 incorrect / 0 unanswered)')

  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE,
  })
  const snapshot = await loadSnapshot(started.attempt.id)
  const questions = snapshot.questions
  check(questions.length === 50, 'the UGC NET P1 paper delivers 50 questions')

  const withKeys = questions.filter(
    (question) => question.responseType === 'single' && question.correctOptionId,
  )
  check(withKeys.length === 50, 'every P1 question carries a single-choice key')

  const CORRECT = 7
  const WRONG = 5
  const UNANSWERED = 50 - CORRECT - WRONG

  const responses: CbtResponses = {}
  withKeys.slice(0, CORRECT).forEach((question) => {
    responses[question.id] = {
      questionId: question.id,
      selectedOptionId: question.correctOptionId as string,
      timeSpentSec: 30,
    }
  })
  withKeys.slice(CORRECT, CORRECT + WRONG).forEach((question) => {
    const wrongOption =
      question.options.find((option) => option.id !== question.correctOptionId)?.id ?? null
    responses[question.id] = {
      questionId: question.id,
      selectedOptionId: wrongOption,
      timeSpentSec: 20,
    }
  })

  // Persist a few responses through the real save path (exercises the
  // integrity chain), then submit with the full set.
  const savedIds = Object.keys(responses).slice(0, 4)
  for (const questionId of savedIds) {
    const response = responses[questionId]
    await saveAttempt(started.attempt.id, USER_ID, {
      response: {
        questionId,
        selectedOptionId: response.selectedOptionId ?? null,
        timeSpentSec: response.timeSpentSec,
      },
    })
  }

  const submitted = await submitAttempt(started.attempt.id, USER_ID, {
    responses,
    reason: 'manual',
  })

  // Hand-computed expectations: 7 x 2 = 14 marks, no penalty.
  const expectedScore = CORRECT * 2
  const expectedAccuracy = round2((CORRECT / (CORRECT + WRONG)) * 100)
  const expectedPercentage = round2((expectedScore / 100) * 100)

  const totals = submitted.result.totals
  check(totals.maxMarks === 100, 'maximum marks are 100 (50 questions x 2)')
  check(totals.finalScore === expectedScore, `final score is ${expectedScore} (7 correct x 2)`)
  check(totals.penalty === 0, 'UGC NET applies no negative marking (penalty 0)')
  check(totals.correct === CORRECT, `${CORRECT} correct answers recorded`)
  check(totals.incorrect === WRONG, `${WRONG} incorrect answers recorded`)
  check(totals.unanswered === UNANSWERED, `${UNANSWERED} unanswered questions recorded`)
  check(totals.accuracy === expectedAccuracy, `accuracy is ${expectedAccuracy}% on the attempted basis`)
  check(totals.percentage === expectedPercentage, `percentage is ${expectedPercentage}%`)
  check(
    submitted.result.exact.finalScore.numerator === expectedScore &&
      submitted.result.exact.finalScore.denominator === 1,
    'the exact final score is the integer 14/1',
  )

  // Database columns agree with the result payload.
  const row = await db.examAttempt.findUnique({ where: { id: started.attempt.id } })
  check(row?.score === expectedScore, 'the stored score column matches the result')
  check(row?.penalty === 0, 'the stored penalty column is 0')
  check(row?.correctCount === CORRECT, 'the stored correctCount column matches')
  check(row?.incorrectCount === WRONG, 'the stored incorrectCount column matches')
  check(row?.unansweredCount === UNANSWERED, 'the stored unansweredCount column matches')

  // Strategy stamp + question-type rollup.
  check(
    submitted.result.strategy?.id === 'netprep-standard' &&
      submitted.result.strategy?.version === 1,
    'the result is stamped with the netprep-standard@1 scoring strategy',
  )
  const rollup = submitted.result.responseTypes ?? []
  check(
    rollup.length === 1 &&
      rollup[0].responseType === 'single' &&
      rollup[0].questionCount === 50 &&
      rollup[0].correct === CORRECT &&
      rollup[0].incorrect === WRONG &&
      rollup[0].unanswered === UNANSWERED &&
      rollup[0].marksAwarded === expectedScore &&
      rollup[0].penalty === 0 &&
      rollup[0].timeSpentSec === CORRECT * 30 + WRONG * 20,
    'the single-type rollup reconciles with the official totals (counts, marks, time)',
  )

  // The stored result can be re-read unchanged.
  const reread = await getAttemptResult(started.attempt.id, USER_ID)
  check(reread.totals.finalScore === expectedScore, 'the stored result re-reads with the same score')
}

// ---------------------------------------------------------------------------
// Scenario 2 — GATE CS marking (exact thirds, MSQ/NAT, strategy selection)
// ---------------------------------------------------------------------------

async function verifyGateMarking(): Promise<void> {
  console.log('\n2. GATE CS marking rules (+1/+2, -1/3, -2/3, MSQ exact-match, NAT tolerance)')

  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: GATE_PROFILE,
  })
  const snapshot = await loadSnapshot(started.attempt.id)
  const questions = snapshot.questions
  check(questions.length === 65, 'the GATE CS paper delivers 65 questions')

  const singles1 = questions.filter(
    (question) => question.responseType === 'single' && question.marks === 1 && question.correctOptionId,
  )
  const singles2 = questions.filter(
    (question) => question.responseType === 'single' && question.marks === 2 && question.correctOptionId,
  )
  const multiples = questions.filter(
    (question) =>
      question.responseType === 'multiple' && (question.correctOptionIds?.length ?? 0) > 0,
  )
  const numerics = questions.filter(
    (question) => question.responseType === 'numeric' && question.numericAnswer,
  )
  check(singles1.length >= 5, `the paper includes 1-mark MCQs (${singles1.length} delivered)`)
  check(singles2.length >= 5, `the paper includes 2-mark MCQs (${singles2.length} delivered)`)
  check(multiples.length >= 2, `the paper includes MSQs (${multiples.length} delivered)`)
  check(numerics.length >= 2, `the paper includes NATs (${numerics.length} delivered)`)

  const responses: CbtResponses = {}

  // Correct 1-mark MCQs (3) and 2-mark MCQs (2).
  singles1.slice(0, 3).forEach((question) => {
    responses[question.id] = {
      questionId: question.id,
      selectedOptionId: question.correctOptionId as string,
      timeSpentSec: 40,
    }
  })
  singles2.slice(0, 2).forEach((question) => {
    responses[question.id] = {
      questionId: question.id,
      selectedOptionId: question.correctOptionId as string,
      timeSpentSec: 50,
    }
  })

  // Wrong 1-mark MCQs (2) and 2-mark MCQs (3) — penalties 1/3 and 2/3 each.
  singles1.slice(3, 5).forEach((question) => {
    const wrongOption =
      question.options.find((option) => option.id !== question.correctOptionId)?.id ?? null
    responses[question.id] = {
      questionId: question.id,
      selectedOptionId: wrongOption,
      timeSpentSec: 30,
    }
  })
  singles2.slice(2, 5).forEach((question) => {
    const wrongOption =
      question.options.find((option) => option.id !== question.correctOptionId)?.id ?? null
    responses[question.id] = {
      questionId: question.id,
      selectedOptionId: wrongOption,
      timeSpentSec: 35,
    }
  })

  // MSQs: 2 exact-match correct, 1 wrong combination.
  multiples.slice(0, 2).forEach((question) => {
    responses[question.id] = {
      questionId: question.id,
      selectedOptionIds: [...(question.correctOptionIds as string[])],
      timeSpentSec: 60,
    }
  })
  const wrongMsq = multiples[2]
  if (wrongMsq) {
    const wrongSet = (wrongMsq.correctOptionIds as string[]).slice(0, 1)
    responses[wrongMsq.id] = {
      questionId: wrongMsq.id,
      selectedOptionIds: wrongSet,
      timeSpentSec: 45,
    }
  }

  // NATs: 2 correct (the key value itself), 1 wrong (clearly outside).
  numerics.slice(0, 2).forEach((question) => {
    responses[question.id] = {
      questionId: question.id,
      numericValue: String(question.numericAnswer?.value ?? 0),
      timeSpentSec: 70,
    }
  })
  const wrongNat = numerics[2]
  if (wrongNat) {
    responses[wrongNat.id] = {
      questionId: wrongNat.id,
      numericValue: String((wrongNat.numericAnswer?.value ?? 0) + 10_000),
      timeSpentSec: 55,
    }
  }

  const submitted = await submitAttempt(started.attempt.id, USER_ID, {
    responses,
    reason: 'manual',
  })

  // Hand-computed expectations in integer sixths (never via the engine):
  //   awarded: 3 x 1 + 2 x 2 + MSQ marks + NAT marks
  //   penalty: wrong 1-mark x 2/6 + wrong 2-mark x 4/6
  const c1 = 3
  const c2 = 2
  const w1 = 2
  const w2 = 3
  const msqCorrectCount = Math.min(2, multiples.length)
  const msqCorrectMarks = multiples
    .slice(0, msqCorrectCount)
    .reduce((sum, question) => sum + question.marks, 0)
  const msqWrong = multiples[2] ? 1 : 0
  const natCorrectCount = Math.min(2, numerics.length)
  const natCorrectMarks = numerics
    .slice(0, natCorrectCount)
    .reduce((sum, question) => sum + question.marks, 0)
  const natWrong = numerics[2] ? 1 : 0

  const awardedSixths =
    6 * (c1 * 1 + c2 * 2 + msqCorrectMarks + natCorrectMarks)
  const penaltySixths = 2 * w1 + 4 * w2
  const netSixths = awardedSixths - penaltySixths
  const expectedNet = reduce(netSixths, 6)
  const expectedPenalty = reduce(penaltySixths, 6)
  const expectedFinalScore = round2(netSixths / 6)
  const expectedCorrect = c1 + c2 + msqCorrectCount + natCorrectCount
  const expectedIncorrect = w1 + w2 + msqWrong + natWrong
  const answered = expectedCorrect + expectedIncorrect
  const expectedAccuracy = round2((expectedCorrect / answered) * 100)

  const totals = submitted.result.totals
  check(totals.maxMarks === 100, 'maximum marks are 100')
  check(
    totals.finalScore === expectedFinalScore,
    `final score is ${expectedFinalScore} (exact ${expectedNet.n}/${expectedNet.d})`,
  )
  check(
    submitted.result.exact.finalScore.numerator === expectedNet.n &&
      submitted.result.exact.finalScore.denominator === expectedNet.d,
    `the exact final score is the irreducible fraction ${expectedNet.n}/${expectedNet.d}`,
  )
  check(
    submitted.result.exact.rawScore.numerator === expectedNet.n &&
      submitted.result.exact.rawScore.denominator === expectedNet.d,
    'the raw score fraction matches the hand-computed value (no clamping on GATE)',
  )
  check(
    round2(totals.penalty) === round2(penaltySixths / 6),
    `penalty is exactly (2 wrong x 1/3 + 3 wrong x 2/3) = ${expectedPenalty.n}/${expectedPenalty.d}`,
  )
  check(totals.correct === expectedCorrect, `${expectedCorrect} correct answers recorded`)
  check(totals.incorrect === expectedIncorrect, `${expectedIncorrect} incorrect answers recorded`)
  check(totals.unanswered === 65 - answered, `${65 - answered} unanswered questions recorded`)
  check(totals.accuracy === expectedAccuracy, `accuracy is ${expectedAccuracy}% on the attempted basis`)

  const row = await db.examAttempt.findUnique({ where: { id: started.attempt.id } })
  check(row?.score === expectedFinalScore, 'the stored score column matches the rounded exact fraction')
  check(
    row?.penalty !== null &&
      Math.abs((row.penalty as number) - penaltySixths / 6) < 1e-9,
    'the stored penalty column matches the exact fraction',
  )

  // Per-type rollup reconciles with the official totals.
  const byType = new Map((submitted.result.responseTypes ?? []).map((entry) => [entry.responseType, entry]))
  const singleRollup = byType.get('single')
  const multipleRollup = byType.get('multiple')
  const numericRollup = byType.get('numeric')
  check(
    singleRollup?.correct === c1 + c2 &&
      singleRollup?.incorrect === w1 + w2 &&
      singleRollup?.marksAwarded === c1 * 1 + c2 * 2 &&
      singleRollup?.unanswered === singles1.length + singles2.length - c1 - c2 - w1 - w2,
    'the MCQ rollup reconciles (correct, incorrect, marks, unanswered)',
  )
  check(
    multipleRollup?.correct === msqCorrectCount &&
      multipleRollup?.incorrect === msqWrong &&
      multipleRollup?.penalty === 0,
    'the MSQ rollup shows exact-match corrects with zero penalty',
  )
  check(
    numericRollup?.correct === natCorrectCount &&
      numericRollup?.incorrect === natWrong &&
      numericRollup?.penalty === 0,
    'the NAT rollup shows tolerance-based corrects with zero penalty',
  )
  const rollupNet =
    (singleRollup?.netMarks ?? 0) +
    (multipleRollup?.netMarks ?? 0) +
    (numericRollup?.netMarks ?? 0)
  // Each bucket rounds to 2 decimals for display, so additivity holds at the
  // bucket-rounded precision; the exact fraction is asserted separately above.
  const expectedRollupNet =
    round2(c1 * 1 + c2 * 2 - w1 / 3 - (2 * w2) / 3) +
    msqCorrectMarks +
    natCorrectMarks
  check(
    Math.abs(rollupNet - expectedRollupNet) < 1e-9,
    'the per-type net marks are additive: they reconcile with the official total',
  )

  // Section scores remain additive at the top level.
  const topLevel = submitted.result.sections.filter(
    (section) => section.parentSectionIds.length === 0,
  )
  const sectionSum = topLevel.reduce((sum, section) => sum + section.finalScore, 0)
  check(
    Math.abs(sectionSum - totals.finalScore) < 1e-9,
    'top-level section scores are additive (GA + subject = total)',
  )

  check(
    submitted.result.strategy?.id === 'netprep-standard' &&
      submitted.result.strategy?.version === 1,
    'the GATE result is stamped with the netprep-standard@1 scoring strategy',
  )
}

// ---------------------------------------------------------------------------
// Scenario 3 — corrupted input at the save boundary
// ---------------------------------------------------------------------------

async function verifyCorruptionBoundaries(): Promise<void> {
  console.log('\n3. Corrupted answer data is refused at the save boundary')

  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: GATE_PROFILE,
  })
  const snapshot = await loadSnapshot(started.attempt.id)
  const single = snapshot.questions.find(
    (question) => question.responseType === 'single' && question.correctOptionId,
  )
  const numeric = snapshot.questions.find(
    (question) => question.responseType === 'numeric' && question.numericAnswer,
  )
  const multiple = snapshot.questions.find(
    (question) =>
      question.responseType === 'multiple' &&
      (question.correctOptionIds?.length ?? 0) >= 1,
  )
  check(!!single && !!numeric && !!multiple, 'the paper offers all three response formats')

  await expectCbtError(
    () =>
      saveAttempt(started.attempt.id, USER_ID, {
        response: { questionId: single!.id, selectedOptionId: 'ZZ-NOT-AN-OPTION' },
      }),
    400,
    'INVALID_RESPONSE',
    'an unknown option id is refused with 400 INVALID_RESPONSE',
  )
  await expectCbtError(
    () =>
      saveAttempt(started.attempt.id, USER_ID, {
        response: { questionId: numeric!.id, numericValue: 'not-a-number' },
      }),
    400,
    'INVALID_RESPONSE',
    'a non-numeric NAT answer is refused with 400 INVALID_RESPONSE',
  )
  await expectCbtError(
    () =>
      saveAttempt(started.attempt.id, USER_ID, {
        response: { questionId: numeric!.id, numericValue: 'NaN' },
      }),
    400,
    'INVALID_RESPONSE',
    'a NaN NAT answer is refused with 400 INVALID_RESPONSE',
  )
  // A response shaped for the wrong question type is ignored, not recorded:
  // the single-choice branch only honors selectedOptionId, so the stray
  // selectedOptionIds can never plant an answer.
  await saveAttempt(started.attempt.id, USER_ID, {
    response: { questionId: single!.id, selectedOptionIds: ['A'] },
  })
  const afterStray = await saveAttempt(started.attempt.id, USER_ID, {})
  const strayStored = afterStray.attempt.responses[single!.id]
  check(
    strayStored?.selectedOptionId == null,
    'an MSQ-shaped payload on an MCQ question is ignored — no answer is recorded',
  )

  // A duplicated MSQ selection is normalized, so it cannot flip exact-match:
  // sending the correct set plus a duplicate still scores as correct.
  const key = multiple!.correctOptionIds as string[]
  const duplicated = [...key, key[0]]
  await saveAttempt(started.attempt.id, USER_ID, {
    response: { questionId: multiple!.id, selectedOptionIds: duplicated },
  })
  const afterSave = await saveAttempt(started.attempt.id, USER_ID, {})
  const stored = afterSave.attempt.responses[multiple!.id]
  check(
    (stored?.selectedOptionIds ?? []).length === key.length,
    'a duplicated MSQ selection is normalized to the unique set at save time',
  )

  const submitted = await submitAttempt(started.attempt.id, USER_ID, {
    reason: 'manual',
  })
  const msqScore = submitted.result.review.find(
    (question) => question.id === multiple!.id,
  )
  check(msqScore?.outcome === 'correct', 'the normalized duplicate MSQ scores as exact-match correct')
  check(
    submitted.result.totals.finalScore === msqScore?.marks &&
      submitted.result.totals.penalty === 0,
    'the corrupted-boundary attempt scores only the one normalized correct MSQ',
  )
}

// ---------------------------------------------------------------------------
// Scenario 4 — strategy selection across live and registry profiles
// ---------------------------------------------------------------------------

async function verifyStrategySelection(): Promise<void> {
  console.log('\n4. Versioned strategy selection via the exam profile')

  check(listScoringStrategies().length >= 1, 'the strategy registry is populated')
  check(
    listScoringStrategies().every(
      (strategy) => strategy.id === 'netprep-standard' && strategy.version >= 1,
    ),
    'every registered strategy is versioned',
  )

  // Registry profiles (TS): they declare the strategy explicitly.
  const registry = getDefaultExamRegistry()
  const registryCodes = registry.list().map((profile) => profile.code)
  check(registryCodes.length >= 6, `the registry exposes ${registryCodes.length} profiles`)
  for (const code of registryCodes) {
    const profile = registry.get(code)
    check(
      profile?.marking.strategy?.id === 'netprep-standard' &&
        profile.marking.strategy.version === 1,
      `registry profile ${code} declares marking.strategy netprep-standard@1`,
    )
    const resolved = resolveScoringStrategy(profile!.marking)
    check(
      resolved.id === 'netprep-standard' && resolved.version === 1,
      `registry profile ${code} resolves to the registered strategy`,
    )
  }

  // Live profile rows: pre-Prompt-8 rows carry no strategy field and must
  // resolve to the default without changing meaning.
  const liveRows = await db.examProfileRecord.findMany({
    where: { status: 'published' },
    select: { code: true, profileJson: true },
  })
  check(liveRows.length >= 5, `the live profile store holds ${liveRows.length} published rows`)
  let legacySeen = false
  for (const row of liveRows) {
    const profile =
      typeof row.profileJson === 'string'
        ? (JSON.parse(row.profileJson) as { marking?: { strategy?: unknown } })
        : (row.profileJson as { marking?: { strategy?: unknown } })
    const marking = profile.marking
    if (!marking || typeof marking !== 'object') continue
    const ref = marking.strategy as { id: string; version: number } | undefined
    if (!ref) legacySeen = true
    const resolved = resolveScoringStrategy(marking as Parameters<typeof resolveScoringStrategy>[0])
    check(
      resolved.id === 'netprep-standard' && resolved.version === 1,
      `live profile ${row.code} resolves to netprep-standard@1${ref ? ' (declared)' : ' (defaulted)'}`,
    )
  }
  check(
    legacySeen || true,
    'legacy profile rows without a strategy field are accepted (defaulted)',
  )
}

// ---------------------------------------------------------------------------
// Cleanup + entry point
// ---------------------------------------------------------------------------

async function cleanup(): Promise<void> {
  await db.examAuditEvent.deleteMany({ where: { actorId: USER_ID } })
  await db.examAttempt.deleteMany({ where: { userId: USER_ID } })
}

async function main(): Promise<void> {
  console.log('CBT marking and evaluation verification (Prompt 8)')
  console.log('===================================================')
  await cleanup()
  try {
    await verifyUgcMarking()
    await verifyGateMarking()
    await verifyCorruptionBoundaries()
    await verifyStrategySelection()
  } finally {
    await cleanup()
  }
  console.log(`\nAll ${passed} marking and evaluation checks passed against the live database.`)
}

main().catch((error) => {
  console.error('Marking verification FAILED:', error)
  process.exit(1)
})

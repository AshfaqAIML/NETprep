/**
 * Prompt 6 verification: the configuration-driven candidate interface.
 *
 * Run: bun scripts/verify-cbt-interface.ts
 *
 * Verifies against the live database, without a browser:
 *
 *  1. Navigation exposure — attempts started for the shipped profiles deliver
 *     the frozen interface configuration (navigation block + instructions)
 *     inside the sanitized paper, matching the engine profile values
 *     (GATE-CS: virtual calculator; UGC: no calculator).
 *  2. Sanitization — the delivered paper still carries no answer keys with
 *     the new fields present.
 *  3. Server-side navigation enforcement — synthetic attempts whose frozen
 *     snapshots carry restrictive navigation configurations:
 *       - answer-change locking (identical re-sends allowed, changes 409)
 *       - review-marking prohibition (markedForReview: true -> 409)
 *       - forward-only question navigation (backward positions 409)
 *       - section-switching prohibition (cross-section positions 409)
 *       - sequential section locking (backward sections 409, forward OK)
 *       - legacy snapshots without a navigation block stay permissive
 *  4. Expiry semantics — autoSubmitOnExpiry=false keeps the attempt in
 *     progress at zero until the candidate submits manually; the submit then
 *     finalizes with reason timer_expired.
 *
 * Every synthetic attempt is deleted at the end, so the script is safe to
 * run against the development database.
 */

import { randomUUID } from 'node:crypto'
import { db } from '../src/lib/db'
import {
  CbtAttemptError,
  heartbeat,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../src/lib/cbt/attempt'
import { computeResponsesHash } from '../src/lib/cbt/attempt-integrity'
import { EXAM_PROFILES } from '../src/lib/exam/profiles'
import type {
  CbtAttemptQuestion,
  CbtPaperNavigation,
  CbtPaperSnapshot,
} from '../src/lib/cbt/types'

// This suite drives Prompt 6 interface semantics (frozen papers,
// sanitization, navigation policy) through several deliberately unfinished
// attempts under one test user. The Prompt 19 session-concurrency rule caps
// live sessions per candidate to stop abuse — orthogonal to what is being
// verified here — so the suite lifts it for its own runs only.
process.env.CBT_SESSION_CONCURRENCY ??= '0'

const USER_ID = 'cbt-interface-verification'
const GATE_PROFILE = 'GATE-CS-2027'
const UGC_PROFILE = 'UGC-NET-DEC-2026-P1'
const CANDIDATE = {
  name: 'Interface Verification Candidate',
  id: 'NETP-2026-000000',
}

/**
 * Version of a profile as currently shipped in the code registry, so
 * synthetic snapshots pin a profile code+version the engine resolves today
 * instead of a hardcoded lineage version that may already be superseded.
 */
function resolveShippedVersion(code: string): string {
  const profile = EXAM_PROFILES.find((entry) => entry.code === code)
  if (!profile) {
    throw new Error(`Shipped profile ${code} not found for verification`)
  }
  return profile.version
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
  throw new Error(`${message}: expected ${statusCode} ${code}`)
}

async function cleanup(): Promise<void> {
  await db.examAttempt.deleteMany({ where: { userId: USER_ID } })
}

// ---------------------------------------------------------------------------
// Synthetic snapshot construction for restrictive-configuration enforcement
// ---------------------------------------------------------------------------

function syntheticQuestion(
  id: string,
  sectionId: string,
  number: number,
  correctOptionId: string,
): CbtAttemptQuestion {
  return {
    id,
    number,
    order: number - 1,
    sectionId,
    sectionCode: sectionId === 'section-a' ? 'A' : 'B',
    sectionName: sectionId === 'section-a' ? 'Section A' : 'Section B',
    sectionOrder: sectionId === 'section-a' ? 1 : 2,
    sectionNumber: 1,
    responseType: 'single',
    marks: 2,
    presentationType: 'text',
    questionText: `Synthetic verification question ${number}`,
    passage: null,
    codeSnippet: null,
    tableMarkdown: null,
    imageUrl: null,
    options: [
      { id: 'A', label: 'A', text: 'Option A' },
      { id: 'B', label: 'B', text: 'Option B' },
      { id: 'C', label: 'C', text: 'Option C' },
      { id: 'D', label: 'D', text: 'Option D' },
    ],
    correctOptionId,
    correctOptionIds: null,
    numericAnswer: null,
    explanation: 'Synthetic explanation (never delivered before submission).',
    topicName: 'Verification',
    unitName: 'Verification',
    syllabusUnit: 'V',
    syllabusUnitName: 'Verification',
    hindi: null,
    difficulty: 'easy',
    negativeMarking: { mode: 'none' },
    status: 'active',
  }
}

function syntheticSnapshot(
  navigation: CbtPaperNavigation | undefined,
): CbtPaperSnapshot {
  return {
    id: randomUUID(),
    // A real profile code/version so attempt metadata (precision,
    // sanitization) resolves; the synthetic questions below drive the
    // verification behaviour, not this profile's content.
    profileCode: 'GATE-CS-2027',
    profileVersion: resolveShippedVersion('GATE-CS-2027'),
    profileName: 'Interface Verification Paper',
    profileFamily: 'GATE',
    subjectName: null,
    generatedAt: new Date().toISOString(),
    language: { default: 'en', available: ['en'], bilingual: false },
    ...(navigation ? { navigation } : {}),
    instructions: ['Synthetic verification instructions.'],
    sections: [
      {
        id: 'section-a',
        code: 'A',
        name: 'Section A',
        kind: 'custom',
        order: 1,
        marks: 4,
        questionCount: 2,
        parentIds: [],
        parentNames: [],
      },
      {
        id: 'section-b',
        code: 'B',
        name: 'Section B',
        kind: 'custom',
        order: 2,
        marks: 4,
        questionCount: 2,
        parentIds: [],
        parentNames: [],
      },
    ],
    questions: [
      syntheticQuestion('q1', 'section-a', 1, 'A'),
      syntheticQuestion('q2', 'section-a', 2, 'B'),
      syntheticQuestion('q3', 'section-b', 3, 'C'),
      syntheticQuestion('q4', 'section-b', 4, 'D'),
    ],
  } as CbtPaperSnapshot
}

const PERMISSIVE_NAVIGATION: CbtPaperNavigation = {
  allowBackwardNavigation: true,
  allowSectionSwitching: true,
  allowReviewMarking: true,
  allowAnswerChange: true,
  autoSubmitOnExpiry: true,
  sectionLocking: 'none',
  showQuestionPalette: true,
  showSectionTimer: false,
  questionOrder: 'fixed',
  optionOrder: 'fixed',
  calculator: 'none',
  display: { fontScaling: true, highContrast: true },
}

async function createSyntheticAttempt(
  navigation: CbtPaperNavigation | undefined,
  options: { expiresAt?: Date } = {},
): Promise<string> {
  const snapshot = syntheticSnapshot(navigation)
  const attemptId = randomUUID()
  const now = new Date()
  const expiresAt =
    options.expiresAt ?? new Date(now.getTime() + 60 * 60 * 1000)
  const initialResponses = {
    q1: { questionId: 'q1', visited: true },
  }
  const hash = computeResponsesHash(initialResponses, null, attemptId)

  await db.examAttempt.create({
    data: {
      id: attemptId,
      userId: USER_ID,
      profileCode: snapshot.profileCode,
      profileVersion: snapshot.profileVersion,
      profileName: snapshot.profileName,
      profileFamily: snapshot.profileFamily,
      subjectName: null,
      candidateName: CANDIDATE.name,
      candidateId: CANDIDATE.id,
      status: 'in_progress',
      startedAt: now,
      expiresAt,
      acknowledgedAt: now,
      durationSec: 3600,
      paperJson: JSON.stringify(snapshot),
      responsesJson: JSON.stringify(initialResponses),
      responsesHash: hash,
      integrityJson: JSON.stringify({
        prevResponsesHash: 'genesis',
        savedCount: 0,
        heartbeatGaps: 0,
      }),
      currentSectionId: 'section-a',
      currentQuestionId: 'q1',
      totalQuestions: 4,
      answeredCount: 0,
      markedCount: 0,
      visitedCount: 1,
      maxMarks: 8,
      lastHeartbeatAt: now,
      lastSavedAt: now,
    },
  })
  return attemptId
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

async function verifyNavigationExposure(): Promise<void> {
  console.log('\n[1/4] Navigation configuration exposure (shipped profiles)')

  const gate = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: GATE_PROFILE,
  })
  check(
    gate.paper.navigation?.calculator === 'virtual',
    'GATE-CS papers deliver navigation.calculator = virtual (GC-14)',
  )
  check(
    gate.paper.navigation?.allowBackwardNavigation === true,
    'GATE-CS papers allow backward navigation as configured',
  )
  check(
    gate.paper.navigation?.showQuestionPalette === true,
    'GATE-CS papers show the question palette as configured',
  )
  check(
    gate.paper.navigation?.display.fontScaling === true &&
      gate.paper.navigation?.display.highContrast === true,
    'GATE-CS papers expose the accessibility display capabilities',
  )
  check(
    (gate.paper.instructions?.length ?? 0) > 0,
    'GATE-CS papers carry the candidate instructions',
  )

  const delivered = JSON.stringify(gate.paper)
  check(!delivered.includes('"correctOptionId"'), 'the delivered paper omits correctOptionId')
  check(!delivered.includes('"correctOptionIds"'), 'the delivered paper omits correctOptionIds')
  check(!delivered.includes('"numericAnswer"'), 'the delivered paper omits numericAnswer')
  check(!delivered.includes('"explanation"'), 'the delivered paper omits explanations')

  const stored = await db.examAttempt.findUnique({ where: { id: gate.attempt.id } })
  check(stored !== null, 'the GATE attempt row was stored')
  if (stored) {
    const snapshot = JSON.parse(stored.paperJson) as CbtPaperSnapshot
    check(
      snapshot.navigation?.calculator === 'virtual',
      'the frozen GATE snapshot carries the navigation block',
    )
    check(
      (snapshot.instructions?.length ?? 0) > 0,
      'the frozen GATE snapshot carries the instructions',
    )
  }

  const ugc = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE,
  })
  check(
    ugc.paper.navigation?.calculator === 'none',
    'UGC NET papers deliver navigation.calculator = none',
  )
  check(
    (ugc.paper.instructions?.length ?? 0) > 0,
    'UGC NET papers carry the candidate instructions',
  )
  check(
    ugc.paper.navigation?.display.fontScaling === true,
    'UGC NET papers expose the display capabilities',
  )
}

async function verifyNavigationEnforcement(): Promise<void> {
  console.log('\n[2/4] Server-side navigation enforcement (synthetic snapshots)')

  // --- Answer-change locking -------------------------------------------
  const lockedAnswers = await createSyntheticAttempt({
    ...PERMISSIVE_NAVIGATION,
    allowAnswerChange: false,
  })
  await saveAttempt(lockedAnswers, USER_ID, {
    response: { questionId: 'q1', selectedOptionId: 'A', visited: true },
  })
  check(true, 'the first answer saves under answer-change locking')
  await saveAttempt(lockedAnswers, USER_ID, {
    response: { questionId: 'q1', selectedOptionId: 'A', visited: true },
  })
  check(true, 're-sending the identical answer stays allowed (autosave safety)')
  await expectCbtError(
    () =>
      saveAttempt(lockedAnswers, USER_ID, {
        response: { questionId: 'q1', selectedOptionId: 'B' },
      }),
    409,
    'NAVIGATION_RESTRICTED',
    'changing the saved answer is rejected with 409 NAVIGATION_RESTRICTED',
  )
  await saveAttempt(lockedAnswers, USER_ID, {
    response: { questionId: 'q1', markedForReview: true },
  })
  check(true, 'flag-only patches stay allowed under answer-change locking')

  // --- Review-marking prohibition --------------------------------------
  const noReview = await createSyntheticAttempt({
    ...PERMISSIVE_NAVIGATION,
    allowReviewMarking: false,
  })
  await expectCbtError(
    () =>
      saveAttempt(noReview, USER_ID, {
        response: { questionId: 'q1', markedForReview: true },
      }),
    409,
    'NAVIGATION_RESTRICTED',
    'marking for review is rejected when the configuration disables it',
  )
  await saveAttempt(noReview, USER_ID, {
    response: { questionId: 'q1', markedForReview: false },
  })
  check(true, 'explicitly unmarking stays allowed')

  // --- Forward-only navigation -----------------------------------------
  const forwardOnly = await createSyntheticAttempt({
    ...PERMISSIVE_NAVIGATION,
    allowBackwardNavigation: false,
  })
  await saveAttempt(forwardOnly, USER_ID, {
    position: { currentSectionId: 'section-a', currentQuestionId: 'q2' },
  })
  check(true, 'forward moves are allowed')
  await expectCbtError(
    () =>
      saveAttempt(forwardOnly, USER_ID, {
        position: { currentSectionId: 'section-a', currentQuestionId: 'q1' },
      }),
    409,
    'NAVIGATION_RESTRICTED',
    'backward moves are rejected under forward-only navigation',
  )

  // --- Section switching prohibition ------------------------------------
  const noSectionSwitch = await createSyntheticAttempt({
    ...PERMISSIVE_NAVIGATION,
    allowSectionSwitching: false,
  })
  await expectCbtError(
    () =>
      saveAttempt(noSectionSwitch, USER_ID, {
        position: { currentSectionId: 'section-b', currentQuestionId: 'q3' },
      }),
    409,
    'NAVIGATION_RESTRICTED',
    'cross-section moves are rejected when section switching is disabled',
  )
  await saveAttempt(noSectionSwitch, USER_ID, {
    position: { currentSectionId: 'section-a', currentQuestionId: 'q2' },
  })
  check(true, 'same-section moves stay allowed without section switching')

  // --- Sequential section locking ---------------------------------------
  const sequential = await createSyntheticAttempt({
    ...PERMISSIVE_NAVIGATION,
    sectionLocking: 'sequential',
  })
  await saveAttempt(sequential, USER_ID, {
    position: { currentSectionId: 'section-b', currentQuestionId: 'q3' },
  })
  check(true, 'moving forward to a later section is allowed')
  await expectCbtError(
    () =>
      saveAttempt(sequential, USER_ID, {
        position: { currentSectionId: 'section-a', currentQuestionId: 'q1' },
      }),
    409,
    'NAVIGATION_RESTRICTED',
    'returning to an earlier section is rejected under sequential locking',
  )

  // --- Legacy snapshot: no navigation block ------------------------------
  const legacy = await createSyntheticAttempt(undefined)
  await saveAttempt(legacy, USER_ID, {
    response: { questionId: 'q1', selectedOptionId: 'A' },
  })
  await saveAttempt(legacy, USER_ID, {
    response: { questionId: 'q1', selectedOptionId: 'B' },
  })
  await saveAttempt(legacy, USER_ID, {
    response: { questionId: 'q1', markedForReview: true },
  })
  await saveAttempt(legacy, USER_ID, {
    position: { currentSectionId: 'section-a', currentQuestionId: 'q1' },
  })
  check(
    true,
    'legacy snapshots without a navigation block stay fully permissive',
  )
}

async function verifyExpirySemantics(): Promise<void> {
  console.log('\n[3/4] Expiry semantics (autoSubmitOnExpiry = false)')

  // A real attempt, frozen under the shipped profile, whose stored
  // navigation block is then edited to disable auto-submission — the same
  // state an attempt started under a restrictive profile would have.
  const manual = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE,
  })
  const manualId = manual.attempt.id
  const manualRow = await db.examAttempt.findUniqueOrThrow({ where: { id: manualId } })
  const manualSnapshot = JSON.parse(manualRow.paperJson) as CbtPaperSnapshot
  manualSnapshot.navigation = {
    ...(manualSnapshot.navigation as CbtPaperNavigation),
    autoSubmitOnExpiry: false,
  }
  const expired = new Date(Date.now() - 1000)
  await db.examAttempt.update({
    where: { id: manualId },
    data: {
      paperJson: JSON.stringify(manualSnapshot),
      expiresAt: expired,
    },
  })

  // Save at zero: no-op, state unchanged, still in progress.
  const afterSave = await saveAttempt(manualId, USER_ID, {
    response: {
      questionId: manual.paper.questions[1].id,
      selectedOptionId: 'A',
      visited: true,
    },
  })
  check(
    afterSave.attempt.status === 'in_progress',
    'at zero without auto-submit, a save is refused without an error state',
  )
  check(
    afterSave.attempt.remainingSec === 0,
    'the remaining time reads zero at expiry',
  )

  const beat = await heartbeat(manualId, USER_ID)
  check(
    beat.status === 'in_progress' && beat.remainingSec === 0,
    'a heartbeat at zero does not auto-finalize without auto-submit',
  )

  // The candidate then confirms manually.
  const submitted = await submitAttempt(manualId, USER_ID, {
    reason: 'timer_expired',
  })
  check(
    submitted.attempt.status === 'submitted' &&
      submitted.attempt.submittedReason === 'timer_expired',
    'the manual confirmation at zero finalizes with reason timer_expired',
  )
  check(
    submitted.result.totals.questionCount === manual.paper.questions.length,
    'the manual confirmation scores the full paper',
  )

  // Contrast: auto-submit remains the default behaviour.
  const auto = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE,
  })
  await db.examAttempt.update({
    where: { id: auto.attempt.id },
    data: { expiresAt: expired },
  })
  const autoBeat = await heartbeat(auto.attempt.id, USER_ID)
  check(
    autoBeat.status === 'submitted' &&
      autoBeat.submittedReason === 'timer_expired',
    'with auto-submit enabled, the heartbeat at zero finalizes as before',
  )
}

async function verifyPaletteStateSemantics(): Promise<void> {
  console.log('\n[4/4] Five response states through the save API')

  const attempt = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE,
  })
  const attemptId = attempt.attempt.id
  const [q1, q2, q3, q4] = attempt.paper.questions

  const save = (questionId: string, body: Record<string, unknown>) =>
    saveAttempt(attemptId, USER_ID, { response: { questionId, ...body } })

  await save(q1.id, { selectedOptionId: 'A', visited: true })
  await save(q2.id, { visited: true })
  await save(q3.id, { markedForReview: true, visited: true })
  await save(q4.id, { selectedOptionId: 'D', markedForReview: true, visited: true })

  const final = await saveAttempt(attemptId, USER_ID, {
    position: { currentSectionId: q4.sectionId, currentQuestionId: q4.id },
  })
  check(final.attempt.counts.answered === 1, 'the answered count reflects one saved answer')
  check(final.attempt.counts.notAnswered === 1, 'visited-but-unanswered counts as not answered')
  check(final.attempt.counts.marked === 1, 'marked-without-answer counts as marked')
  check(
    final.attempt.counts.answeredMarked === 1,
    'answered-and-marked is its own state (UG-24)',
  )
  check(final.attempt.counts.notVisited === attempt.paper.questions.length - 4, 'the unvisited count excludes the four touched questions')

  const submitted = await submitAttempt(attemptId, USER_ID, { reason: 'manual' })
  check(
    submitted.result.totals.answered === 2,
    'the submit merges the answer states into the score (2 answered)',
  )
  check(
    submitted.result.review.find((entry) => entry.id === q4.id)?.answered === true,
    'an answered-and-marked question is evaluated as answered (UG-25)',
  )
  check(
    submitted.result.review.find((entry) => entry.id === q3.id)?.answered === false,
    'a marked-only question is not evaluated as answered (UG-23)',
  )
}

async function main(): Promise<void> {
  await cleanup()
  await verifyNavigationExposure()
  await verifyNavigationEnforcement()
  await verifyExpirySemantics()
  await verifyPaletteStateSemantics()
  await cleanup()
  console.log(
    `\nAll ${passed} CBT interface checks passed against the live database.\n`,
  )
}

main()
  .catch((error) => {
    console.error(`\nFAILED after ${passed} checks:`, error)
    process.exitCode = 1
    return cleanup()
  })
  .then(() => db.$disconnect())

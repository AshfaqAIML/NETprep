/**
 * Prompt 7 verification: the server-authoritative session lifecycle.
 *
 * Run: bun scripts/verify-cbt-session.ts
 *
 * Verifies against the live database, without a browser:
 *
 *  1. Autosave acknowledgements — every acknowledged save returns a strictly
 *     increasing saveSeq that matches the integrity chain's savedCount, is
 *     stable across reads, and is not advanced by heartbeats.
 *  2. Heartbeat telemetry — a beat arriving after a >90 s gap is recorded
 *     in the integrity state (never punitive), and the next save still
 *     verifies the chain with the gap preserved.
 *  3. Optimistic concurrency — a save whose baseSaveSeq predates the stored
 *     sequence (a stale tab or a replayed request) is refused with
 *     409 STALE_SAVE_SEQ and leaves the stored state unchanged; saves with
 *     the current sequence, or without one (legacy clients), are accepted.
 *  4. Automatic finalization sweeper — expired attempts finalize without
 *     the candidate (auto-submit at zero; past-grace abandonment for
 *     configurations that wait for manual confirmation; in-grace attempts
 *     stay open and their manual submission still works), the sweep is
 *     idempotent, untouched for non-expired rows, and resilient: a corrupt
 *     snapshot and a tampered response chain are counted as failed and
 *     audited without aborting the sweep.
 *  5. Refresh and resume — starting again resumes the same attempt with
 *     the saved answers and the latest acknowledgement.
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
  sweepExpiredAttempts,
} from '../src/lib/cbt/attempt'
import { computeResponsesHash } from '../src/lib/cbt/attempt-integrity'
import type {
  CbtPaperNavigation,
  CbtPaperSnapshot,
} from '../src/lib/cbt/types'

const USER_ID = 'cbt-session-verification'
const GATE_PROFILE = 'GATE-CS-2027'
const CANDIDATE = {
  name: 'Session Verification Candidate',
  id: 'NETP-2026-000001',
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
  await db.examAuditEvent.deleteMany({ where: { actorId: USER_ID } })
  await db.examAttempt.deleteMany({ where: { userId: USER_ID } })
}

// ---------------------------------------------------------------------------
// Sweep fixtures — a real frozen paper as the template
// ---------------------------------------------------------------------------

const UGC_PROFILE = 'UGC-NET-DEC-2026-P1'

interface SweepTemplate {
  profileCode: string
  profileVersion: string
  profileName: string
  profileFamily: string
  subjectName: string | null
  paperJson: string
  firstQuestionId: string
  firstSectionId: string
  totalQuestions: number
  maxMarks: number
}

/**
 * Sweeper fixtures must be scorable, so they carry a real frozen paper: one
 * real attempt is started under the shipped UGC profile, its snapshot is
 * captured as the template, and the template row is deleted again — the
 * fixtures below are database rows carrying the same real paper (the same
 * technique the Prompt 6 interface suite uses for expiry semantics, where
 * only the frozen navigation block is edited).
 */
async function loadSweepTemplate(): Promise<SweepTemplate> {
  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE,
  })
  const row = await db.examAttempt.findUniqueOrThrow({
    where: { id: started.attempt.id },
  })
  const snapshot = JSON.parse(row.paperJson) as CbtPaperSnapshot
  const template: SweepTemplate = {
    profileCode: row.profileCode,
    profileVersion: row.profileVersion,
    profileName: row.profileName,
    profileFamily: row.profileFamily,
    subjectName: row.subjectName,
    paperJson: row.paperJson,
    firstQuestionId: snapshot.questions[0].id,
    firstSectionId: snapshot.questions[0].sectionId,
    totalQuestions: snapshot.questions.length,
    maxMarks: row.maxMarks,
  }
  await db.examAttempt.delete({ where: { id: started.attempt.id } })
  return template
}

interface FixtureOptions {
  expiresAt?: Date
  autoSubmitOnExpiry?: boolean
  corruptPaper?: boolean
  tamperResponses?: boolean
}

async function createSweepFixture(
  template: SweepTemplate,
  options: FixtureOptions = {},
): Promise<string> {
  const attemptId = randomUUID()
  const now = new Date()
  const expiresAt =
    options.expiresAt ?? new Date(now.getTime() + 60 * 60 * 1000)

  let paperJson = template.paperJson
  if (options.autoSubmitOnExpiry !== undefined) {
    const snapshot = JSON.parse(template.paperJson) as CbtPaperSnapshot
    snapshot.navigation = {
      ...(snapshot.navigation as CbtPaperNavigation),
      autoSubmitOnExpiry: options.autoSubmitOnExpiry,
    }
    paperJson = JSON.stringify(snapshot)
  }
  if (options.corruptPaper) paperJson = 'not-a-snapshot'

  const initialResponses = {
    [template.firstQuestionId]: {
      questionId: template.firstQuestionId,
      visited: true,
    },
  }
  const hash = computeResponsesHash(initialResponses, null, attemptId)

  await db.examAttempt.create({
    data: {
      id: attemptId,
      userId: USER_ID,
      profileCode: template.profileCode,
      profileVersion: template.profileVersion,
      profileName: template.profileName,
      profileFamily: template.profileFamily,
      subjectName: template.subjectName,
      candidateName: CANDIDATE.name,
      candidateId: CANDIDATE.id,
      status: 'in_progress',
      startedAt: now,
      expiresAt,
      acknowledgedAt: now,
      durationSec: 3600,
      paperJson,
      responsesJson: JSON.stringify(initialResponses),
      responsesHash: hash,
      integrityJson: JSON.stringify({
        prevResponsesHash: 'genesis',
        savedCount: 0,
        heartbeatGaps: 0,
      }),
      currentSectionId: template.firstSectionId,
      currentQuestionId: template.firstQuestionId,
      totalQuestions: template.totalQuestions,
      answeredCount: 0,
      markedCount: 0,
      visitedCount: 1,
      maxMarks: template.maxMarks,
      lastHeartbeatAt: now,
      lastSavedAt: now,
    },
  })

  if (options.tamperResponses) {
    // A direct database edit of the responses without recomputing the
    // chain head — the tampering the integrity check must refuse.
    await db.examAttempt.update({
      where: { id: attemptId },
      data: {
        responsesJson: JSON.stringify({
          [template.firstQuestionId]: {
            questionId: template.firstQuestionId,
            visited: true,
            selectedOptionId: 'A',
          },
        }),
      },
    })
  }

  return attemptId
}

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60 * 1000)
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000)
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

async function verifySaveAcknowledgements(): Promise<{
  attemptId: string
  questionId: string
  optionId: string
}> {
  console.log('\n[1/5] Autosave acknowledgements (saveSeq)')

  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: GATE_PROFILE,
  })
  check(
    started.attempt.saveSeq === 0,
    'a fresh attempt acknowledges zero saves (saveSeq 0)',
  )
  const question = started.paper.questions[0]
  const optionId = question.options[0].id

  const first = await saveAttempt(started.attempt.id, USER_ID, {
    response: { questionId: question.id, selectedOptionId: optionId },
  })
  check(
    first.attempt.saveSeq === 1,
    'the first save is acknowledged with saveSeq 1',
  )

  const second = await saveAttempt(started.attempt.id, USER_ID, {
    response: { questionId: question.id, selectedOptionId: optionId },
  })
  check(
    second.attempt.saveSeq === 2,
    'the next acknowledgement is strictly greater (saveSeq 2)',
  )

  const row = await db.examAttempt.findUnique({
    where: { id: started.attempt.id },
    select: { integrityJson: true },
  })
  const integrity = row?.integrityJson
    ? (JSON.parse(row.integrityJson) as { savedCount: number })
    : null
  check(
    integrity?.savedCount === 2,
    'saveSeq matches the integrity chain savedCount (2)',
  )

  const reread = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: GATE_PROFILE,
  })
  check(
    reread.attempt.id === started.attempt.id && reread.resumed,
    're-entering the attempt resumes the same live session',
  )
  check(
    reread.attempt.saveSeq === 2,
    'the payload read carries the latest acknowledgement without drift',
  )

  const beat = await heartbeat(started.attempt.id, USER_ID)
  check(
    beat.status === 'in_progress',
    'a heartbeat succeeds on a live attempt',
  )
  const afterBeat = await saveAttempt(started.attempt.id, USER_ID, {
    response: { questionId: question.id, selectedOptionId: optionId },
  })
  check(
    afterBeat.attempt.saveSeq === 3,
    'heartbeats do not advance saveSeq (the next save is 3)',
  )

  return { attemptId: started.attempt.id, questionId: question.id, optionId }
}

async function verifyHeartbeatTelemetry(attemptId: string): Promise<void> {
  console.log('\n[2/5] Heartbeat gap telemetry')

  const row = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { startedAt: true, integrityJson: true },
  })
  if (!row) throw new Error('attempt disappeared')

  const gapState = (await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { integrityJson: true },
  }))?.integrityJson
  const before = gapState
    ? (JSON.parse(gapState) as { heartbeatGaps: number }).heartbeatGaps
    : 0

  // A beat shortly after the previous activity records no gap.
  await heartbeat(attemptId, USER_ID, new Date(row.startedAt.getTime() + 5_000))
  const mid = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { integrityJson: true },
  })
  const midGaps = mid?.integrityJson
    ? (JSON.parse(mid.integrityJson) as { heartbeatGaps: number }).heartbeatGaps
    : 0
  check(
    midGaps === before,
    'a beat 5 seconds after the previous one records no gap',
  )

  // A beat arriving after a >90 s silence records exactly one gap.
  await heartbeat(attemptId, USER_ID, new Date(row.startedAt.getTime() + 10 * 60_000))
  const after = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { integrityJson: true },
  })
  const afterState = after?.integrityJson
    ? (JSON.parse(after.integrityJson) as {
        heartbeatGaps: number
        savedCount: number
      })
    : null
  check(
    afterState?.heartbeatGaps === before + 1,
    'a beat after a 10-minute silence records exactly one heartbeat gap',
  )

  // The next save still verifies the chain, with the gap preserved.
  const snapshotRow = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { paperJson: true },
  })
  const snapshot = JSON.parse(snapshotRow?.paperJson ?? '{}') as {
    questions?: Array<{ id: string; options?: Array<{ id: string }> }>
  }
  const firstQuestion = snapshot.questions?.[0]
  if (!firstQuestion?.options?.[0]) throw new Error('snapshot has no questions')
  const saved = await saveAttempt(attemptId, USER_ID, {
    response: {
      questionId: firstQuestion.id,
      selectedOptionId: firstQuestion.options[0].id,
    },
  })
  const final = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { integrityJson: true },
  })
  const finalState = final?.integrityJson
    ? (JSON.parse(final.integrityJson) as {
        heartbeatGaps: number
        savedCount: number
      })
    : null
  check(
    finalState !== null &&
      finalState.heartbeatGaps === before + 1 &&
      finalState.savedCount >= 3,
    'the next save still verifies the chain and preserves the gap counter',
  )
}

async function verifyOptimisticConcurrency(attemptId: string): Promise<void> {
  console.log('\n[3/5] Optimistic concurrency (stale-tab overwrite prevention)')

  const current = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { responsesJson: true, integrityJson: true, paperJson: true },
  })
  const storedSeq = current?.integrityJson
    ? (JSON.parse(current.integrityJson) as { savedCount: number }).savedCount
    : 0
  const snapshot = JSON.parse(current?.paperJson ?? '{}') as {
    questions?: Array<{ id: string; options?: Array<{ id: string }> }>
  }
  const firstQuestion = snapshot.questions?.[0]
  if (!firstQuestion?.options?.[0]) throw new Error('snapshot has no questions')
  const patch = {
    response: {
      questionId: firstQuestion.id,
      selectedOptionId: firstQuestion.options[0].id,
    },
  }

  const accepted = await saveAttempt(attemptId, USER_ID, {
    ...patch,
    baseSaveSeq: storedSeq,
  })
  check(
    accepted.attempt.saveSeq === storedSeq + 1,
    'a save carrying the current baseSaveSeq is accepted',
  )

  await expectCbtError(
    () =>
      saveAttempt(attemptId, USER_ID, {
        ...patch,
        baseSaveSeq: storedSeq,
      }),
    409,
    'STALE_SAVE_SEQ',
    'a save carrying a stale baseSaveSeq is refused with 409 STALE_SAVE_SEQ',
  )

  const after = await db.examAttempt.findUnique({
    where: { id: attemptId },
    select: { responsesJson: true, integrityJson: true },
  })
  check(
    after?.responsesJson === current?.responsesJson,
    'the refused save leaves the stored responses unchanged',
  )
  const afterSeq = after?.integrityJson
    ? (JSON.parse(after.integrityJson) as { savedCount: number }).savedCount
    : -1
  check(
    afterSeq === storedSeq + 1,
    'the refusal does not advance the stored save sequence',
  )

  const legacy = await saveAttempt(attemptId, USER_ID, patch)
  check(
    legacy.attempt.saveSeq === storedSeq + 2,
    'a legacy save without baseSaveSeq is accepted (backward compatible)',
  )

  // Close the live attempt so later phases start a fresh session.
  const closed = await submitAttempt(attemptId, USER_ID, { reason: 'manual' })
  check(
    closed.attempt.status === 'submitted' &&
      closed.attempt.submittedReason === 'manual',
    'the live attempt finalizes manually with a scored result',
  )
}

async function verifySweeper(): Promise<void> {
  console.log('\n[4/5] Automatic finalization sweeper')

  // Baseline: expired in-progress rows that are not ours would inflate the
  // summary counts; the suites clean up after themselves, so record it.
  const baselineRows = await db.examAttempt.count({
    where: { status: 'in_progress', expiresAt: { lte: new Date() } },
  })
  check(
    baselineRows === 0,
    'no foreign expired attempts exist before the sweep fixtures are created',
  )

  const template = await loadSweepTemplate()

  // Fixture 1: expired, auto-submit (default) — must finalize at zero.
  const autoSubmitId = await createSweepFixture(template, {
    expiresAt: minutesAgo(5),
  })

  // Fixture 2: expired, autoSubmitOnExpiry=false, inside the 24 h grace.
  const graceId = await createSweepFixture(template, {
    autoSubmitOnExpiry: false,
    expiresAt: minutesAgo(30),
  })

  // Fixture 3: expired, autoSubmitOnExpiry=false, past the grace.
  const abandonedId = await createSweepFixture(template, {
    autoSubmitOnExpiry: false,
    expiresAt: hoursAgo(25),
  })

  // Fixture 4: corrupt snapshot — must be counted failed, not fatal.
  const corruptId = await createSweepFixture(template, {
    expiresAt: minutesAgo(6),
    corruptPaper: true,
  })

  // Fixture 5: tampered responses — chain verification must refuse, audited.
  const tamperedId = await createSweepFixture(template, {
    expiresAt: minutesAgo(7),
    tamperResponses: true,
  })

  // Fixture 6: live attempt — must be untouched.
  const liveId = await createSweepFixture(template)

  const summary = await sweepExpiredAttempts()
  check(summary.scanned === 5, 'the sweep scanned the five expired attempts')
  check(
    summary.finalized === 2,
    'two expired attempts finalized (auto-submit at zero, past-grace abandonment)',
  )
  check(
    summary.awaitingConfirmation === 1,
    'the in-grace no-auto-submit attempt awaits candidate confirmation',
  )
  check(
    summary.failed === 2,
    'the corrupt snapshot and the tampered chain are both counted as failed',
  )

  const autoSubmitRow = await db.examAttempt.findUnique({
    where: { id: autoSubmitId },
  })
  check(
    autoSubmitRow?.status === 'submitted' &&
      autoSubmitRow.submittedReason === 'timer_expired',
    'an expired auto-submit attempt is finalized with reason timer_expired',
  )
  check(
    autoSubmitRow !== null &&
      autoSubmitRow.resultJson !== null &&
      autoSubmitRow.score !== null,
    'the finalized attempt stores a scored result',
  )

  const again = await sweepExpiredAttempts()
  check(
    again.scanned === 3 &&
      again.finalized === 0 &&
      again.awaitingConfirmation === 1 &&
      again.failed === 2,
    're-running the sweep is idempotent (nothing new finalizes; the unresolved rows are re-classified)',
  )

  const liveRow = await db.examAttempt.findUnique({ where: { id: liveId } })
  check(
    liveRow?.status === 'in_progress',
    'a non-expired in-progress attempt is untouched by the sweep',
  )

  // The in-grace attempt: the clock has ended it (saves are no-ops) but the
  // candidate may still confirm the final submission manually.
  const graceRow = await db.examAttempt.findUnique({ where: { id: graceId } })
  check(
    graceRow?.status === 'in_progress',
    'an in-grace no-auto-submit attempt stays in progress after the sweep',
  )
  const noOpSave = await saveAttempt(graceId, USER_ID, {
    response: { questionId: template.firstQuestionId, visited: true },
  })
  check(
    noOpSave.attempt.status === 'in_progress' &&
      noOpSave.attempt.remainingSec === 0,
    'saves on a clock-expired attempt remain harmless no-ops (time reads zero)',
  )
  const graceAnswers = JSON.parse(
    (await db.examAttempt.findUnique({ where: { id: graceId } }))?.responsesJson ??
      '{}',
  ) as Record<string, { selectedOptionId?: string }>
  check(
    graceAnswers[template.firstQuestionId]?.selectedOptionId === undefined,
    'the no-op save did not persist new answer material after expiry',
  )
  const manual = await submitAttempt(graceId, USER_ID, { reason: 'manual' })
  check(
    manual.attempt.submittedReason === 'timer_expired',
    'manual confirmation after expiry finalizes with reason timer_expired',
  )

  const abandonedRow = await db.examAttempt.findUnique({
    where: { id: abandonedId },
  })
  check(
    abandonedRow?.status === 'submitted' &&
      abandonedRow.submittedReason === 'timer_expired',
    'a no-auto-submit attempt past the 24 h grace is finalized as abandoned',
  )

  const corruptRow = await db.examAttempt.findUnique({ where: { id: corruptId } })
  check(
    corruptRow?.status === 'in_progress',
    'the corrupt-snapshot row is left in progress (operator follow-up), not finalized',
  )

  const liveSubmit = await submitAttempt(liveId, USER_ID, { reason: 'manual' })
  check(
    liveSubmit.attempt.status === 'submitted',
    'a live attempt remains submittable after a sweep',
  )

  const tamperedRow = await db.examAttempt.findUnique({ where: { id: tamperedId } })
  check(
    tamperedRow?.status === 'in_progress',
    'the tampered-chain row is refused finalization and stays in progress',
  )
  const audit = await db.examAuditEvent.findFirst({
    where: { entityId: tamperedId, action: 'attempt.integrity-failure' },
  })
  check(
    audit !== null,
    'the tampered-chain finalization attempt is recorded as an integrity audit event',
  )
}

async function verifyRefreshResume(): Promise<void> {
  console.log('\n[5/5] Refresh and resume')

  const started = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: GATE_PROFILE,
  })
  const question = started.paper.questions[0]
  await saveAttempt(started.attempt.id, USER_ID, {
    response: {
      questionId: question.id,
      selectedOptionId: question.options[0].id,
    },
  })

  // A "browser refresh" is simply reading the attempt again.
  const resumed = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: GATE_PROFILE,
  })
  check(
    resumed.attempt.id === started.attempt.id && resumed.resumed === true,
    'a refresh resumes the same attempt instead of creating a duplicate',
  )
  const answer = resumed.attempt.responses[question.id]
  check(
    answer?.selectedOptionId === question.options[0].id,
    'the resumed attempt carries the saved answer',
  )
  check(
    resumed.attempt.saveSeq === 1,
    'the resumed attempt carries the latest save acknowledgement (saveSeq 1)',
  )
}

async function main(): Promise<void> {
  console.log('CBT session lifecycle verification (Prompt 7)')
  console.log('================================================')
  await cleanup()
  try {
    const { attemptId } = await verifySaveAcknowledgements()
    await verifyHeartbeatTelemetry(attemptId)
    await verifyOptimisticConcurrency(attemptId)
    await verifySweeper()
    await verifyRefreshResume()
  } finally {
    await cleanup()
  }
  console.log(
    `\nAll ${passed} session lifecycle checks passed against the live database.`,
  )
}

main().catch((error) => {
  console.error('Session lifecycle verification FAILED:', error)
  process.exit(1)
})

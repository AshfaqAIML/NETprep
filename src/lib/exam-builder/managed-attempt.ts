/**
 * Candidate-side delivery of managed examinations (Prompt 14).
 *
 * Starting an attempt on an admin-built exam enforces every delivery control
 * (availability window, registration, attempt limit, visibility), allocates
 * the paper from the FROZEN snapshot with controlled randomization, records
 * the allocated question ids and versions, and freezes the paper into the
 * attempt exactly like a profile-driven paper — so a candidate refreshing
 * the page resumes the same paper and later blueprint or content edits can
 * never change a live attempt.
 */

import { randomUUID } from 'node:crypto'
import type { ExamDefinition as ExamDefinitionRow } from '@prisma/client'
import { db } from '@/lib/db'
import { getDefaultExamRegistry } from '../exam/profiles'
import { recordExamAudit } from '../cbt/audit'
import {
  assertSessionConcurrency,
  CbtAttemptError,
  resolveCompensatoryTime,
  getAttemptPayload,
} from '../cbt/attempt'
import { computeResponsesHash } from '../cbt/attempt-integrity'
import { buildCbtPaperFromAssignments } from '../cbt/paper-builder'
import { loadCbtQuestionPool } from '../cbt/question-pool'
import type {
  CbtCandidate,
  CbtManagedExamCard,
  CbtResponses,
  CbtStartResponse,
} from '../cbt/types'
import { mulberry32 } from '../qbank/expansion/rng'
import {
  MANAGED_EXAM_MODE_LABELS,
  type ExamBlueprint,
  type ManagedExamMode,
} from './blueprint'
import {
  allocateManagedExam,
  blueprintRequirements,
  seedFromString,
} from './allocation'
import { deriveProfileForManagedExam } from './derived-profile'
import { resultReleaseState } from './release-policy'
import {
  availabilityState,
  countManagedAttempts,
  registrationWindowOpen,
} from './managed-exams'

// ---------------------------------------------------------------------------
// Lookup
// ---------------------------------------------------------------------------

export async function findManagedExamByCode(code: string): Promise<ExamDefinitionRow | null> {
  return db.examDefinition.findUnique({ where: { code } })
}

function snapshotBlueprintOrThrow(row: ExamDefinitionRow): ExamBlueprint {
  if (!row.snapshotJson) {
    throw new CbtAttemptError(
      409,
      'EXAM_NOT_PUBLISHED',
      `Examination ${row.title} is not open for attempts`,
    )
  }
  return JSON.parse(row.snapshotJson) as ExamBlueprint
}

export { snapshotBlueprintOrThrow }

// ---------------------------------------------------------------------------
// Candidate cards + detail
// ---------------------------------------------------------------------------

function startBlockedReason(
  row: ExamDefinitionRow,
  registered: boolean,
  attemptsUsed: number,
  now: Date,
): string | null {
  const state = availabilityState(row, now)
  if (state === 'upcoming') {
    return `Opens ${row.availabilityStart?.toISOString() ?? 'later'}`
  }
  if (state === 'closed') {
    return 'This examination is closed'
  }
  if (row.registrationRequired && !registered) {
    return 'Registration required before starting'
  }
  if (row.attemptLimit !== null && attemptsUsed >= row.attemptLimit) {
    return `Attempt limit reached (${row.attemptLimit})`
  }
  return null
}

export async function managedExamCardFor(
  row: ExamDefinitionRow,
  userId: string,
  now: Date = new Date(),
): Promise<CbtManagedExamCard> {
  const state = availabilityState(row, now)
  const [registration, attemptsUsed] = await Promise.all([
    db.examRegistration.findUnique({
      where: { examDefinitionId_userId: { examDefinitionId: row.id, userId } },
      select: { id: true },
    }),
    countManagedAttempts(userId, row.id),
  ])
  const blockedReason = startBlockedReason(row, registration !== null, attemptsUsed, now)
  return {
    code: row.code,
    title: row.title,
    description: row.description,
    mode: row.mode,
    modeLabel: MANAGED_EXAM_MODE_LABELS[row.mode as ManagedExamMode] ?? row.mode,
    family: row.family,
    state: state === 'hidden' ? 'upcoming' : state,
    availabilityStart: row.availabilityStart?.toISOString() ?? null,
    availabilityEnd: row.availabilityEnd?.toISOString() ?? null,
    registration: {
      required: row.registrationRequired,
      open: registrationWindowOpen(row, now),
      registered: registration !== null,
      start: row.registrationStart?.toISOString() ?? null,
      end: row.registrationEnd?.toISOString() ?? null,
    },
    attemptLimit: row.attemptLimit,
    attemptsUsed,
    resultRelease: row.resultRelease,
    resultsPending: !resultReleaseState(row, now).released,
    startable: blockedReason === null,
    blockedReason,
    visibility: row.visibility,
  }
}

export async function managedExamCards(
  userId: string,
  now: Date = new Date(),
): Promise<CbtManagedExamCard[]> {
  const rows = await db.examDefinition.findMany({
    where: { status: { in: ['published', 'scheduled'] }, visibility: 'public' },
    orderBy: { availabilityStart: 'asc' },
  })
  const cards: CbtManagedExamCard[] = []
  for (const row of rows) {
    if (availabilityState(row, now) === 'hidden') continue
    cards.push(await managedExamCardFor(row, userId, now))
  }
  return cards
}

/**
 * Candidate-facing detail assembly lives in cbt/catalogue.ts (it reuses the
 * profile summarizer); the pieces it needs are exported from here.
 */

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

export async function registerForManagedExam(
  userId: string,
  candidate: CbtCandidate,
  code: string,
  now: Date = new Date(),
): Promise<CbtManagedExamCard> {
  const row = await findManagedExamByCode(code)
  if (!row) {
    throw new CbtAttemptError(404, 'EXAM_NOT_FOUND', `Examination ${code} was not found`)
  }
  const state = availabilityState(row, now)
  if (state === 'hidden') {
    throw new CbtAttemptError(404, 'EXAM_NOT_FOUND', `Examination ${code} was not found`)
  }
  if (!row.registrationRequired && !row.registrationStart && !row.registrationEnd) {
    throw new CbtAttemptError(
      409,
      'REGISTRATION_NOT_REQUIRED',
      `${row.title} does not use registration`,
    )
  }
  if (!registrationWindowOpen(row, now)) {
    throw new CbtAttemptError(
      423,
      'REGISTRATION_CLOSED',
      `Registration for ${row.title} is not open right now`,
    )
  }

  const registration = await db.examRegistration.upsert({
    where: { examDefinitionId_userId: { examDefinitionId: row.id, userId } },
    create: { examDefinitionId: row.id, userId },
    update: {},
  })

  await recordExamAudit({
    actorId: userId,
    action: 'managed_exam.register',
    entityType: 'ExamRegistration',
    entityId: registration.id,
    payload: { examCode: row.code, candidateName: candidate.name },
  })

  return managedExamCardFor(row, userId, now)
}

// ---------------------------------------------------------------------------
// Attempt start
// ---------------------------------------------------------------------------

export interface StartManagedAttemptInput {
  userId: string
  candidate: CbtCandidate
  examCode: string
  now?: Date
  /** Resolved by the route for visibility=staff exams. */
  isStaff?: boolean
}

async function createManagedAttemptRow(
  input: StartManagedAttemptInput,
  row: ExamDefinitionRow,
  now: Date,
): Promise<{ attemptId: string }> {
  const blueprint = snapshotBlueprintOrThrow(row)
  const base =
    getDefaultExamRegistry().get(blueprint.baseProfileCode, row.baseProfileVersion ?? undefined) ??
    getDefaultExamRegistry().get(blueprint.baseProfileCode)
  if (!base) {
    throw new CbtAttemptError(
      503,
      'BASE_PROFILE_UNAVAILABLE',
      `The base profile for ${row.title} is unavailable`,
    )
  }

  const derived = deriveProfileForManagedExam({
    code: row.code,
    title: row.title,
    blueprintVersion: row.blueprintVersion,
    blueprint,
    base,
  })
  const pool = await loadCbtQuestionPool(derived)
  const report = blueprintRequirements(blueprint, pool)
  if (!report.available) {
    throw new CbtAttemptError(
      409,
      'CONTENT_UNAVAILABLE',
      `Content for ${row.title} is currently unavailable`,
    )
  }

  const attemptId = randomUUID()
  // Controlled randomization: a stable seed serves every candidate the same
  // paper; per-attempt seeds vary the paper while the frozen snapshot keeps
  // each candidate stable across refreshes.
  const seed = blueprint.randomization.perAttemptSeed
    ? seedFromString(`${row.id}:${attemptId}`)
    : (blueprint.randomization.seed ?? seedFromString(row.id))

  let snapshot
  let allocation
  try {
    allocation = allocateManagedExam(blueprint, pool, seed)
    const built = buildCbtPaperFromAssignments(derived, allocation.assignments, {
      paperId: `${row.code}-${attemptId}`,
      generatedAt: now.toISOString(),
    })
    snapshot = built.snapshot
    if (blueprint.randomization.optionOrder === 'seeded') {
      const shuffleRng = mulberry32((seed ^ 0x5eed_0000) >>> 0)
      for (const question of snapshot.questions) {
        shuffleRng.shuffle(question.options)
      }
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'CbtContentError') {
      throw new CbtAttemptError(409, 'CONTENT_UNAVAILABLE', error.message)
    }
    if (error instanceof Error && error.name === 'ManagedAllocationError') {
      throw new CbtAttemptError(409, 'CONTENT_UNAVAILABLE', error.message)
    }
    throw error
  }

  const first = snapshot.questions[0]
  const initialResponses: CbtResponses = first
    ? { [first.id]: { questionId: first.id, visited: true } }
    : {}
  const appliedAccommodation = await resolveCompensatoryTime(derived, input.userId)
  const extraSec = appliedAccommodation.compensatorySec
  const expiresAt = new Date(
    now.getTime() + (derived.durationMinutes * 60 + extraSec) * 1000,
  )

  await db.examAttempt.create({
    data: {
      id: attemptId,
      userId: input.userId,
      profileCode: derived.code,
      profileVersion: derived.version,
      profileName: derived.name,
      profileFamily: derived.family,
      candidateName: input.candidate.name,
      candidateId: input.candidate.id,
      status: 'in_progress',
      startedAt: now,
      expiresAt,
      acknowledgedAt: now,
      durationSec: derived.durationMinutes * 60 + extraSec,
      // Prompt 22: snapshot the authorized grants behind any extra time so
      // managed attempts explain their clock the same way profile attempts do.
      accommodationApplied:
        appliedAccommodation.compensatorySec > 0 ? appliedAccommodation : undefined,
      paperJson: JSON.stringify(snapshot),
      responsesJson: JSON.stringify(initialResponses),
      responsesHash: computeResponsesHash(initialResponses, null, attemptId),
      integrityJson: JSON.stringify({
        prevResponsesHash: 'genesis',
        savedCount: 0,
        heartbeatGaps: 0,
      }),
      currentSectionId: first?.sectionId ?? null,
      currentQuestionId: first?.id ?? null,
      totalQuestions: snapshot.questions.length,
      answeredCount: 0,
      markedCount: 0,
      visitedCount: first ? 1 : 0,
      maxMarks: derived.totalMarks,
      lastHeartbeatAt: now,
      lastSavedAt: now,
      examDefinitionId: row.id,
      allocationJson: JSON.stringify(allocation.records),
    },
  })

  await recordExamAudit({
    actorId: input.userId,
    action: 'managed_exam.attempt_start',
    entityType: 'ExamAttempt',
    entityId: attemptId,
    payload: {
      examCode: row.code,
      blueprintVersion: row.blueprintVersion,
      seed,
      perAttemptSeed: blueprint.randomization.perAttemptSeed,
      questionCount: snapshot.questions.length,
      duplicateCount: allocation.duplicateCount,
    },
  })

  return { attemptId }
}

export async function startManagedAttempt(
  input: StartManagedAttemptInput,
): Promise<CbtStartResponse | null> {
  const now = input.now ?? new Date()
  const row = await findManagedExamByCode(input.examCode)
  if (!row) return null // not a managed exam — caller falls back to profiles

  const state = availabilityState(row, now)
  if (state === 'hidden') {
    throw new CbtAttemptError(404, 'EXAM_NOT_FOUND', `Examination ${input.examCode} was not found`)
  }
  if (row.visibility === 'staff' && input.isStaff !== true) {
    throw new CbtAttemptError(403, 'STAFF_ONLY', 'This examination is staff-only')
  }
  if (state === 'upcoming') {
    throw new CbtAttemptError(
      423,
      'EXAM_NOT_OPEN',
      `${row.title} opens ${row.availabilityStart?.toISOString() ?? 'later'}`,
    )
  }
  if (state === 'closed') {
    throw new CbtAttemptError(423, 'EXAM_CLOSED', `${row.title} is closed`)
  }

  // Resume first (Prompt 14 §Question allocation): a candidate refreshing
  // the page must receive the very same paper — an in-progress attempt
  // bypasses every new-start gate below (registration, attempt limit).
  const existing = await db.examAttempt.findFirst({
    where: { userId: input.userId, examDefinitionId: row.id, status: 'in_progress' },
    orderBy: { startedAt: 'desc' },
  })
  if (existing) {
    const payload = await getAttemptPayload(existing.id, input.userId, now)
    return { ...payload, resumed: true }
  }

  // New-start gate (Prompt 19): concurrency cap across all live sessions.
  await assertSessionConcurrency(input.userId)

  if (row.registrationRequired) {
    const registration = await db.examRegistration.findUnique({
      where: { examDefinitionId_userId: { examDefinitionId: row.id, userId: input.userId } },
      select: { id: true },
    })
    if (!registration) {
      throw new CbtAttemptError(
        423,
        'REGISTRATION_REQUIRED',
        `Register for ${row.title} before starting`,
      )
    }
  }
  if (row.attemptLimit !== null) {
    const used = await countManagedAttempts(input.userId, row.id)
    if (used >= row.attemptLimit) {
      throw new CbtAttemptError(
        429,
        'ATTEMPT_LIMIT_REACHED',
        `You have used all ${row.attemptLimit} attempts for ${row.title}`,
      )
    }
  }

  const { attemptId } = await createManagedAttemptRow(input, row, now)
  const payload = await getAttemptPayload(attemptId, input.userId, now)
  return { ...payload, resumed: false }
}

/**
 * CBT attempt lifecycle.
 *
 * Timing is always derived from the server's stored `expiresAt`; the client
 * countdown is only a display of that value. Every read and mutation finalizes
 * an expired attempt before returning, and finalization is idempotent.
 */

import type { ExamAttempt as ExamAttemptRow } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { getDefaultExamRegistry } from '../exam/profiles'
import { scoreExam } from '../exam/scoring'
import { ugcUnitByCode } from '../exam/ugc-units'
import type {
  CbtAppliedAccommodation,
  CbtSubmittedReason,
  CbtAttemptCounts,
  CbtAttemptPayload,
  CbtAttemptQuestion,
  CbtAttemptState,
  CbtCandidate,
  CbtHeartbeatResponse,
  CbtHindiContent,
  CbtPaperPerformance,
  CbtPaperSnapshot,
  CbtResponse,
  CbtResponses,
  CbtResult,
  CbtReviewQuestion,
  CbtSaveResponse,
  CbtSanitizedPaper,
  CbtSanitizedQuestion,
  CbtStartResponse,
  CbtSubmitResponse,
  CbtUnitPerformance,
} from './types'
import type {
  ExamPaper,
  ExamProfile,
  ExamScoreResult,
} from '../exam/types'
import { availabilityForProfile } from './availability'
import {
  isResultReleased,
  resultPendingMessage,
} from '../exam-builder/release-policy'
import { deriveProfileForManagedExam } from '../exam-builder/derived-profile'
import type { ExamBlueprint } from '../exam-builder/blueprint'
import { buildCbtPaper, numericPrecision } from './paper-builder'
import { computePoolStats, loadCbtQuestionPoolCached, poolBankSignature } from './question-pool'
import { enqueueResultBackfill } from './jobs-core'
import { cbtLogger } from './logger'
import { cbtMetrics } from './metrics'
import {
  advanceResponsesChain,
  computeResponsesHash,
  parseIntegrityState,
  reportIntegrityFailure,
  verifyResponsesChain,
} from './attempt-integrity'
import {
  canChangeAnswer,
  canMarkForReview,
  canNavigateToQuestion,
  navigationForSnapshot,
} from './navigation'

export class CbtAttemptError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(statusCode: number, code: string, message: string) {
    super(message)
    this.name = 'CbtAttemptError'
    this.statusCode = statusCode
    this.code = code
  }
}

const log = cbtLogger('cbt.attempt')

/** Concurrency retries for a save that lost the compare-and-set race. */
const SAVE_CONCURRENCY_RETRIES = 3

// ---------------------------------------------------------------------------
// Session concurrency rule (Prompt 19 — abuse prevention)
// ---------------------------------------------------------------------------

export const DEFAULT_SESSION_CONCURRENCY = 3

/** CBT_SESSION_CONCURRENCY: max live in_progress attempts (0 disables). */
export function sessionConcurrencyLimit(): number {
  const raw = Number.parseInt(process.env.CBT_SESSION_CONCURRENCY ?? '', 10)
  if (!Number.isFinite(raw) || raw < 0) return DEFAULT_SESSION_CONCURRENCY
  return raw
}

/**
 * Enforce the concurrency cap before a NEW attempt is created. Resuming an
 * existing attempt never passes through this gate. Per-examination attempt
 * limits for managed exams remain governed by each exam's own controls.
 */
export async function assertSessionConcurrency(userId: string): Promise<void> {
  const limit = sessionConcurrencyLimit()
  if (limit <= 0) return

  const active = await db.examAttempt.count({
    where: { userId, status: 'in_progress' },
  })

  if (active >= limit) {
    throw new CbtAttemptError(
      409,
      'SESSION_CONCURRENCY',
      `You already have ${active} live examination session${active === 1 ? '' : 's'} (limit ${limit}). Finish or submit one before starting another.`,
    )
  }
}

export interface StartAttemptInput {
  userId: string
  candidate: CbtCandidate
  profileCode: string
  now?: Date
}

export interface SaveAttemptInput {
  response?: {
    questionId: string
    selectedOptionId?: string | null
    selectedOptionIds?: string[] | null
    numericValue?: string | number | null
    markedForReview?: boolean
    visited?: boolean
    timeSpentSec?: number
  }
  position?: {
    currentSectionId: string
    currentQuestionId: string
  }
  /**
   * Prompt 7 — optimistic concurrency: the last save sequence the client
   * has an acknowledgement for. When provided and older than the stored
   * sequence, the write comes from a stale tab (or a replayed request) and
   * is refused so it cannot overwrite a newer tab's answers. Omitted by
   * legacy clients and the resume path.
   */
  baseSaveSeq?: number
}

export interface SubmitAttemptInput {
  responses?: CbtResponses
  reason?: CbtSubmittedReason
}

function hasOwn(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function resolveProfile(code: string, version?: string): ExamProfile {
  const profile = getDefaultExamRegistry().get(code, version)
  if (!profile) {
    throw new CbtAttemptError(
      500,
      'PROFILE_UNAVAILABLE',
      `Examination profile ${code}${version ? ` version ${version}` : ''} is not available`,
    )
  }
  return profile
}

/**
 * Resolve the profile an attempt runs under. Profile-driven attempts resolve
 * from the registry as before; managed attempts (Prompt 14) are not
 * registered — their delivery profile is rebuilt from the exam's FROZEN
 * snapshot and the captured base-profile version, so marking, navigation and
 * result rules stay exactly what the published configuration declared.
 */
export async function resolveAttemptProfile(
  code: string,
  version?: string,
  examDefinitionId?: string | null,
): Promise<ExamProfile> {
  const registry = getDefaultExamRegistry()
  const registered = registry.get(code, version)
  if (registered) return registered

  if (examDefinitionId) {
    const exam = await db.examDefinition.findUnique({ where: { id: examDefinitionId } })
    if (exam?.snapshotJson) {
      let blueprint: ExamBlueprint | null = null
      try {
        blueprint = JSON.parse(exam.snapshotJson) as ExamBlueprint
      } catch {
        blueprint = null
      }
      const base = blueprint
        ? registry.get(blueprint.baseProfileCode, exam.baseProfileVersion ?? undefined) ??
          registry.get(blueprint.baseProfileCode)
        : null
      if (base && blueprint) {
        return deriveProfileForManagedExam({
          code: exam.code,
          title: exam.title,
          blueprintVersion: exam.blueprintVersion,
          blueprint,
          base,
        })
      }
    }
  }

  throw new CbtAttemptError(
    500,
    'PROFILE_UNAVAILABLE',
    `Examination profile ${code}${version ? ` version ${version}` : ''} is not available`,
  )
}

export function parseSnapshot(row: ExamAttemptRow): CbtPaperSnapshot {
  try {
    const parsed = JSON.parse(row.paperJson) as CbtPaperSnapshot
    if (!parsed || !Array.isArray(parsed.questions) || !Array.isArray(parsed.sections)) {
      throw new Error('invalid snapshot shape')
    }
    return parsed
  } catch {
    throw new CbtAttemptError(
      500,
      'PAPER_SNAPSHOT_CORRUPT',
      'The stored paper snapshot for this attempt is unreadable',
    )
  }
}

export function parseResponses(row: ExamAttemptRow): CbtResponses {
  try {
    const parsed = JSON.parse(row.responsesJson || '{}') as CbtResponses
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed
  } catch {
    return {}
  }
}

function parseResult(row: ExamAttemptRow): CbtResult | null {
  if (!row.resultJson) return null
  try {
    return JSON.parse(row.resultJson) as CbtResult
  } catch {
    return null
  }
}

export function examPaperFromSnapshot(snapshot: CbtPaperSnapshot): ExamPaper {
  return {
    id: snapshot.id,
    profileCode: snapshot.profileCode,
    profileVersion: snapshot.profileVersion,
    questions: snapshot.questions.map((question) => ({
      id: question.id,
      sectionId: question.sectionId,
      responseType: question.responseType,
      marks: question.marks,
      presentationType: question.presentationType,
      correctOptionId: question.correctOptionId ?? null,
      correctOptionIds: question.correctOptionIds ?? null,
      numericAnswer: question.numericAnswer ?? null,
      status: question.status,
    })),
  }
}

function answerIsPresent(question: CbtAttemptQuestion, response: CbtResponse | null): boolean {
  if (!response) return false
  if (question.responseType === 'single') {
    return typeof response.selectedOptionId === 'string' && response.selectedOptionId.trim() !== ''
  }
  if (question.responseType === 'multiple') {
    return (
      Array.isArray(response.selectedOptionIds) &&
      response.selectedOptionIds.some((id) => typeof id === 'string' && id.trim() !== '')
    )
  }
  if (response.numericValue === null || response.numericValue === undefined) return false
  if (typeof response.numericValue === 'string') {
    return response.numericValue.trim() !== ''
  }
  return Number.isFinite(response.numericValue)
}

function isVisited(question: CbtAttemptQuestion, response: CbtResponse | null): boolean {
  return (
    response?.visited === true ||
    response?.markedForReview === true ||
    answerIsPresent(question, response)
  )
}

export function countAttempt(
  snapshot: CbtPaperSnapshot,
  responses: CbtResponses,
): CbtAttemptCounts {
  let answered = 0
  let notAnswered = 0
  let marked = 0
  let answeredMarked = 0
  let visited = 0

  for (const question of snapshot.questions) {
    const response = responses[question.id] ?? null
    const questionVisited = isVisited(question, response)
    if (questionVisited) visited += 1
    const answeredQuestion = answerIsPresent(question, response)
    const markedQuestion = response?.markedForReview === true

    if (answeredQuestion && markedQuestion) answeredMarked += 1
    else if (answeredQuestion) answered += 1
    else if (markedQuestion) marked += 1
    else if (questionVisited) notAnswered += 1
  }

  return {
    total: snapshot.questions.length,
    answered,
    notAnswered,
    marked,
    answeredMarked,
    visited,
    notVisited: snapshot.questions.length - visited,
  }
}

function clampTimeSpent(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.min(86_400, Math.round(value))
}

function normalizeOption(value: unknown): string {
  if (typeof value !== 'string') {
    throw new CbtAttemptError(400, 'INVALID_RESPONSE', 'Option id must be a string')
  }
  return value.trim().toUpperCase()
}

function normalizeResponse(
  question: CbtAttemptQuestion,
  incoming: SaveAttemptInput['response'] | CbtResponse,
  existing: CbtResponse | null,
): CbtResponse | null {
  if (!incoming) return existing
  const response: CbtResponse = {
    ...(existing ?? {}),
    questionId: question.id,
  }
  const optionIds = new Set(question.options.map((option) => option.id))

  if (question.responseType === 'single') {
    if (hasOwn(incoming, 'selectedOptionId')) {
      const value = incoming.selectedOptionId
      if (value === null || value === undefined || value === '') {
        response.selectedOptionId = null
      } else {
        const normalized = normalizeOption(value)
        if (!optionIds.has(normalized)) {
          throw new CbtAttemptError(
            400,
            'INVALID_RESPONSE',
            `Question ${question.id} does not have option ${normalized}`,
          )
        }
        response.selectedOptionId = normalized
      }
      response.selectedOptionIds = null
      response.numericValue = null
    }
  } else if (question.responseType === 'multiple') {
    if (hasOwn(incoming, 'selectedOptionIds')) {
      const value = incoming.selectedOptionIds
      if (value === null || value === undefined) {
        response.selectedOptionIds = []
      } else if (!Array.isArray(value)) {
        throw new CbtAttemptError(
          400,
          'INVALID_RESPONSE',
          `Question ${question.id} expects an array of option ids`,
        )
      } else {
        const normalized = Array.from(
          new Set(value.map((option) => normalizeOption(option))),
        ).sort()
        for (const option of normalized) {
          if (!optionIds.has(option)) {
            throw new CbtAttemptError(
              400,
              'INVALID_RESPONSE',
              `Question ${question.id} does not have option ${option}`,
            )
          }
        }
        response.selectedOptionIds = normalized
      }
      response.selectedOptionId = null
      response.numericValue = null
    }
  } else {
    if (hasOwn(incoming, 'numericValue')) {
      const value = incoming.numericValue
      if (value === null || value === undefined || value === '') {
        response.numericValue = null
      } else {
        const text = typeof value === 'number' ? String(value) : String(value).trim()
        if (text.length === 0 || text.length > 32 || !Number.isFinite(Number(text))) {
          throw new CbtAttemptError(
            400,
            'INVALID_RESPONSE',
            `Question ${question.id} expects a finite numeric answer`,
          )
        }
        response.numericValue = text
      }
      response.selectedOptionId = null
      response.selectedOptionIds = null
    }
  }

  if (hasOwn(incoming, 'markedForReview')) {
    response.markedForReview = incoming.markedForReview === true
  }
  if (hasOwn(incoming, 'visited')) {
    response.visited = incoming.visited === true
  }
  if (hasOwn(incoming, 'timeSpentSec')) {
    response.timeSpentSec = clampTimeSpent(incoming.timeSpentSec)
  }

  if (answerIsPresent(question, response)) response.visited = true

  const empty =
    !answerIsPresent(question, response) &&
    response.markedForReview !== true &&
    response.visited !== true &&
    (response.timeSpentSec ?? 0) === 0
  return empty ? null : response
}

function validatePosition(
  snapshot: CbtPaperSnapshot,
  position: NonNullable<SaveAttemptInput['position']>,
): { currentSectionId: string; currentQuestionId: string } {
  const section = snapshot.sections.find((entry) => entry.id === position.currentSectionId)
  if (!section) {
    throw new CbtAttemptError(
      400,
      'INVALID_POSITION',
      `Unknown section ${position.currentSectionId}`,
    )
  }
  const question = snapshot.questions.find(
    (entry) => entry.id === position.currentQuestionId,
  )
  if (!question) {
    throw new CbtAttemptError(
      400,
      'INVALID_POSITION',
      `Unknown question ${position.currentQuestionId}`,
    )
  }
  return {
    currentSectionId: question.sectionId,
    currentQuestionId: question.id,
  }
}

function mergeResponses(
  snapshot: CbtPaperSnapshot,
  existing: CbtResponses,
  incoming: CbtResponses,
): CbtResponses {
  const questions = new Map(snapshot.questions.map((question) => [question.id, question]))
  const merged: CbtResponses = { ...existing }
  for (const [questionId, response] of Object.entries(incoming)) {
    const question = questions.get(questionId)
    if (!question) {
      throw new CbtAttemptError(
        400,
        'INVALID_RESPONSE',
        `Question ${questionId} is not part of this attempt`,
      )
    }
    const normalized = normalizeResponse(question, response, merged[questionId] ?? null)
    if (normalized) merged[questionId] = normalized
    else delete merged[questionId]
  }
  return merged
}

/** Explanation is revealed only after submission. */
function sanitizeHindi(hindi: CbtHindiContent): CbtHindiContent {
  const sanitized = { ...hindi }
  delete sanitized.explanation
  return sanitized
}

function sanitizePaper(
  snapshot: CbtPaperSnapshot,
  profile: ExamProfile,
): CbtSanitizedPaper {
  const questions: CbtSanitizedQuestion[] = snapshot.questions.map((question) => ({
    id: question.id,
    number: question.number,
    order: question.order,
    sectionId: question.sectionId,
    sectionCode: question.sectionCode,
    sectionName: question.sectionName,
    sectionOrder: question.sectionOrder,
    sectionNumber: question.sectionNumber,
    responseType: question.responseType,
    marks: question.marks,
    presentationType: question.presentationType,
    questionText: question.questionText,
    passage: question.passage,
    codeSnippet: question.codeSnippet,
    tableMarkdown: question.tableMarkdown,
    imageUrl: question.imageUrl,
    options: question.options,
    topicName: question.topicName,
    unitName: question.unitName,
    syllabusUnit: question.syllabusUnit,
    syllabusUnitName: question.syllabusUnitName,
    hindi: question.hindi ? sanitizeHindi(question.hindi) : null,
    difficulty: question.difficulty,
    negativeMarking: question.negativeMarking,
    numericPrecision: numericPrecision(profile, question),
  }))

  return {
    id: snapshot.id,
    profileCode: snapshot.profileCode,
    profileVersion: snapshot.profileVersion,
    profileName: snapshot.profileName,
    profileFamily: snapshot.profileFamily,
    subjectName: snapshot.subjectName,
    generatedAt: snapshot.generatedAt,
    language: snapshot.language,
    navigation: snapshot.navigation,
    instructions: snapshot.instructions,
    sections: snapshot.sections,
    questions,
  }
}

function remainingSeconds(
  row: Pick<ExamAttemptRow, 'status' | 'expiresAt'>,
  now: Date,
): number {
  if (row.status !== 'in_progress') return 0
  return Math.max(0, Math.ceil((row.expiresAt.getTime() - now.getTime()) / 1000))
}

/**
 * A heartbeat longer than this gap after the previous one is recorded in the
 * integrity telemetry (Prompt 7 session lifecycle). Browser sleep,
 * hibernation and connection loss all produce gaps; the counter is audit
 * telemetry only and is never punitive on a practice platform. Three times
 * the 30-second client cadence tolerates one or two lost beats.
 */
export const CBT_HEARTBEAT_GAP_MS = 90_000

function attemptState(
  row: ExamAttemptRow,
  snapshot: CbtPaperSnapshot,
  responses: CbtResponses,
  now: Date,
): CbtAttemptState {
  return {
    id: row.id,
    status: row.status as CbtAttemptState['status'],
    profileCode: row.profileCode,
    profileVersion: row.profileVersion,
    profileName: row.profileName,
    profileFamily: row.profileFamily as CbtAttemptState['profileFamily'],
    subjectName: row.subjectName,
    candidate: { name: row.candidateName, id: row.candidateId },
    startedAt: row.startedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    serverNow: now.toISOString(),
    remainingSec: remainingSeconds(row, now),
    durationSec: row.durationSec,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    submittedReason: (row.submittedReason as CbtSubmittedReason | null) ?? null,
    currentSectionId: row.currentSectionId,
    currentQuestionId: row.currentQuestionId,
    totalQuestions: row.totalQuestions,
    counts: countAttempt(snapshot, responses),
    responses,
    lastSavedAt: row.lastSavedAt.toISOString(),
    lastHeartbeatAt: row.lastHeartbeatAt.toISOString(),
    saveSeq: parseIntegrityState(row.integrityJson)?.savedCount ?? 0,
    score: row.status === 'submitted' ? row.score : null,
    accommodation: parseAppliedAccommodation(row.accommodationApplied),
    maxMarks: row.maxMarks,
    resultAvailable: row.status === 'submitted' && row.resultJson !== null,
  }
}

function performanceForQuestions(
  questions: CbtReviewQuestion[],
  identity: { id: string; code: string; name: string },
): CbtPaperPerformance {
  let answered = 0
  let correct = 0
  let incorrect = 0
  let unanswered = 0
  let marksAwarded = 0
  let penalty = 0
  let finalScore = 0
  let maxMarks = 0
  let timeSpentSec = 0

  for (const question of questions) {
    if (question.answered) answered += 1
    if (question.outcome === 'correct') correct += 1
    else if (question.outcome === 'incorrect') incorrect += 1
    else if (question.outcome === 'unanswered') unanswered += 1
    marksAwarded += question.marksAwarded
    penalty += question.penalty
    finalScore += question.netMarks
    maxMarks += question.marks
    timeSpentSec += question.timeSpentSec
  }

  return {
    ...identity,
    questionCount: questions.length,
    answered,
    correct,
    incorrect,
    unanswered,
    marksAwarded,
    penalty,
    finalScore,
    maxMarks,
    accuracy: answered > 0 ? correct / answered : 0,
    timeSpentSec,
  }
}

function paperPerformances(
  snapshot: CbtPaperSnapshot,
  review: CbtReviewQuestion[],
): CbtPaperPerformance[] {
  return snapshot.sections
    .filter((section) => section.kind === 'paper')
    .map((section) =>
      performanceForQuestions(
        review.filter((question) => question.sectionId === section.id),
        { id: section.id, code: section.code, name: section.name },
      ),
    )
}

function unitPerformances(review: CbtReviewQuestion[]): CbtUnitPerformance[] {
  const groups = new Map<string, CbtReviewQuestion[]>()
  for (const question of review) {
    if (!question.syllabusUnit) continue
    const list = groups.get(question.syllabusUnit) ?? []
    list.push(question)
    groups.set(question.syllabusUnit, list)
  }

  const units: CbtUnitPerformance[] = []
  for (const [code, questions] of groups) {
    const unit = ugcUnitByCode(code)
    if (!unit) continue
    units.push({
      ...performanceForQuestions(questions, {
        id: unit.code,
        code: unit.code,
        name: unit.name,
      }),
      paper: unit.paper,
      unitCode: unit.code,
      unitName: unit.name,
      unitOrder: unit.order,
    })
  }

  return units.sort((left, right) => {
    if (left.paper !== right.paper) return left.paper === 'I' ? -1 : 1
    return left.unitOrder - right.unitOrder
  })
}

export function buildResult(
  row: ExamAttemptRow,
  profile: ExamProfile,
  snapshot: CbtPaperSnapshot,
  responses: CbtResponses,
  score: ExamScoreResult,
  submittedAt: Date,
  reason: CbtSubmittedReason,
): CbtResult {
  const scoreByQuestion = new Map(score.questions.map((entry) => [entry.questionId, entry]))
  const review: CbtReviewQuestion[] = snapshot.questions.map((question) => {
    const questionScore = scoreByQuestion.get(question.id)
    if (!questionScore) {
      throw new CbtAttemptError(
        500,
        'SCORE_INCOMPLETE',
        `Question ${question.id} was not scored`,
      )
    }
    const response = responses[question.id] ?? null
    return {
      id: question.id,
      number: question.number,
      sectionId: question.sectionId,
      sectionCode: question.sectionCode,
      sectionName: question.sectionName,
      responseType: question.responseType,
      marks: question.marks,
      presentationType: question.presentationType,
      questionText: question.questionText,
      passage: question.passage,
      codeSnippet: question.codeSnippet,
      tableMarkdown: question.tableMarkdown,
      imageUrl: question.imageUrl,
      options: question.options,
      correctOptionId: question.correctOptionId ?? null,
      correctOptionIds: question.correctOptionIds ?? null,
      numericAnswer: question.numericAnswer ?? null,
      numericPrecision: numericPrecision(profile, question),
      explanation: question.explanation,
      topicId: question.topicId ?? null,
      topicName: question.topicName,
      unitName: question.unitName,
      syllabusUnit: question.syllabusUnit,
      syllabusUnitName: question.syllabusUnitName,
      hindi: question.hindi,
      difficulty: question.difficulty,
      isPYQ: question.isPYQ ?? null,
      pyqYear: question.pyqYear ?? null,
      response,
      outcome: questionScore.outcome,
      marksAwarded: questionScore.marksAwarded,
      penalty: questionScore.penalty,
      netMarks: questionScore.netMarks,
      answered: questionScore.answered,
      markedForReview: questionScore.markedForReview,
      timeSpentSec: questionScore.timeSpentSec,
    }
  })

  const timeSpentSec = Math.max(
    0,
    Math.min(
      row.durationSec,
      Math.round((submittedAt.getTime() - row.startedAt.getTime()) / 1000),
    ),
  )

  return {
    attemptId: row.id,
    profile: {
      id: profile.id,
      code: profile.code,
      name: profile.name,
      version: profile.version,
      family: profile.family,
    },
    candidate: { name: row.candidateName, id: row.candidateId },
    submittedAt: submittedAt.toISOString(),
    submittedReason: reason,
    durationSec: row.durationSec,
    timeSpentSec,
    language: snapshot.language,
    strategy: score.strategy,
    totals: score.totals,
    sections: score.sections,
    responseTypes: score.responseTypes,
    papers: paperPerformances(snapshot, review),
    units: unitPerformances(review),
    exact: score.exact,
    review,
  }
}

async function loadAttemptRow(
  attemptId: string,
  userId: string,
): Promise<ExamAttemptRow> {
  const row = await db.examAttempt.findFirst({ where: { id: attemptId, userId } })
  if (!row) {
    throw new CbtAttemptError(404, 'ATTEMPT_NOT_FOUND', 'Examination attempt not found')
  }
  return row
}

async function finalizeWithResponses(
  row: ExamAttemptRow,
  reason: CbtSubmittedReason,
  responses: CbtResponses,
  now: Date,
): Promise<ExamAttemptRow> {
  if (row.status === 'submitted') return row

  const verification = verifyResponsesChain({
    attemptId: row.id,
    responses: parseResponses(row),
    storedHash: row.responsesHash,
    integrityRaw: row.integrityJson,
  })
  if (!verification.ok) {
    await reportIntegrityFailure(row.id, row.userId)
    throw new CbtAttemptError(
      409,
      'EXAM_INTEGRITY',
      'The saved responses for this attempt failed the integrity check and cannot be submitted',
    )
  }

  const profile = await resolveAttemptProfile(
    row.profileCode,
    row.profileVersion,
    row.examDefinitionId,
  )
  const snapshot = parseSnapshot(row)
  const score = scoreExam(profile, examPaperFromSnapshot(snapshot), responses, {
    now,
  })
  const submittedAt =
    reason === 'timer_expired'
      ? new Date(Math.min(now.getTime(), row.expiresAt.getTime()))
      : now
  const result = buildResult(row, profile, snapshot, responses, score, submittedAt, reason)
  const counts = countAttempt(snapshot, responses)
  const markedCount =
    counts.marked + counts.answeredMarked

  const updated = await db.examAttempt.updateMany({
    where: { id: row.id, status: 'in_progress' },
    data: {
      status: 'submitted',
      submittedAt,
      submittedReason: reason,
      responsesJson: JSON.stringify(responses),
      responsesHash: computeResponsesHash(responses, row.responsesHash, row.id),
      integrityJson: JSON.stringify({
        ...(JSON.parse(row.integrityJson ?? '{}') as Record<string, unknown>),
        prevResponsesHash: row.responsesHash ?? 'genesis',
      }),
      resultJson: JSON.stringify(result),
      score: score.totals.finalScore,
      maxMarks: score.totals.maxMarks,
      correctCount: score.totals.correct,
      incorrectCount: score.totals.incorrect,
      unansweredCount: score.totals.unanswered,
      penalty: score.totals.penalty,
      answeredCount: counts.answered + counts.answeredMarked,
      markedCount,
      visitedCount: counts.visited,
      lastSavedAt: submittedAt,
      lastHeartbeatAt: now,
    },
  })

  if (updated.count === 0) {
    // Lost the compare-and-set race: another submit or the sweeper already
    // finalized this attempt. Re-read so the caller observes the winner.
    return loadAttemptRow(row.id, row.userId)
  }
  log.info('attempt.finalized', {
    attemptId: row.id,
    reason,
    score: score.totals.finalScore,
    answered: counts.answered + counts.answeredMarked,
  })
  return loadAttemptRow(row.id, row.userId)
}

async function finalizeExpired(row: ExamAttemptRow, now: Date): Promise<ExamAttemptRow> {
  if (row.status !== 'in_progress' || now.getTime() < row.expiresAt.getTime()) {
    return row
  }
  // Prompt 6: profiles may disable auto-submission at timer zero. The
  // server clock still ends the examination (writes are refused, remaining
  // time reads zero), but the stored attempt waits for the candidate's
  // manual submission.
  const navigation = navigationForSnapshot(parseSnapshot(row))
  if (!navigation.autoSubmitOnExpiry) {
    return row
  }
  return finalizeWithResponses(row, 'timer_expired', parseResponses(row), now)
}

async function payloadForRow(
  row: ExamAttemptRow,
  now: Date,
): Promise<CbtAttemptPayload> {
  const profile = await resolveAttemptProfile(
    row.profileCode,
    row.profileVersion,
    row.examDefinitionId,
  )
  const snapshot = parseSnapshot(row)
  const responses = parseResponses(row)
  return {
    attempt: attemptState(row, snapshot, responses, now),
    paper: sanitizePaper(snapshot, profile),
  }
}

export async function getAttemptPayload(
  attemptId: string,
  userId: string,
  now: Date = new Date(),
): Promise<CbtAttemptPayload> {
  let row = await loadAttemptRow(attemptId, userId)
  row = await finalizeExpired(row, now)
  return await payloadForRow(row, now)
}

/**
 * Compensatory time granted to a candidate for one profile (Prompt 5).
 *
 * The entitlement lives in CandidateAccommodation rows; how it may be applied
 * is declared by the profile's `accessibility.compensatoryTime` policy:
 *
 * - unsupported -> no extra time regardless of grants;
 * - percent basis -> `compensatory_time_pct` grants apply, capped at maxPercent;
 * - minutes basis -> `compensatory_time_min` grants apply;
 * - scribe/screen-reader grants never affect timing.
 *
 * Grants scoped to the profile's family or to all families (null) both apply.
 *
 * Prompt 22: the resolver also returns the exact grants that contributed, so
 * `startAttempt` can snapshot them into `ExamAttempt.accommodationApplied`
 * (explaining the attempt's timing post-hoc) without a second query.
 */
export interface CompensatoryGrantSnapshot {
  kind: string
  value: number
  profileFamily: string | null
}

export interface CompensatoryTimeApplication {
  compensatorySec: number
  grants: CompensatoryGrantSnapshot[]
}

export async function resolveCompensatoryTime(
  profile: ExamProfile,
  userId: string,
): Promise<CompensatoryTimeApplication> {
  const policy = profile.accessibility?.compensatoryTime
  if (!policy?.supported) return { compensatorySec: 0, grants: [] }

  const grants = await db.candidateAccommodation.findMany({
    where: {
      userId,
      status: 'active',
      OR: [{ profileFamily: profile.family }, { profileFamily: null }],
    },
  })

  let extraSec = 0
  const applied: CompensatoryGrantSnapshot[] = []
  for (const grant of grants) {
    if (grant.kind === 'compensatory_time_pct' && policy.basis === 'percent') {
      const cap = policy.maxPercent
      const percent = cap === null ? grant.value : Math.min(grant.value, cap)
      const seconds = Math.round((profile.durationMinutes * 60 * percent) / 100)
      extraSec += seconds
      applied.push({
        kind: grant.kind,
        value: grant.value,
        profileFamily: grant.profileFamily,
      })
    } else if (
      grant.kind === 'compensatory_time_min' &&
      policy.basis === 'minutes'
    ) {
      const seconds = Math.round(grant.value * 60)
      extraSec += seconds
      applied.push({
        kind: grant.kind,
        value: grant.value,
        profileFamily: grant.profileFamily,
      })
    }
  }
  return { compensatorySec: extraSec, grants: applied }
}

/** Seconds of authorized compensatory time for one candidate + profile. */
export async function compensatoryTimeSec(
  profile: ExamProfile,
  userId: string,
): Promise<number> {
  return (await resolveCompensatoryTime(profile, userId)).compensatorySec
}

/**
 * Parse the `accommodationApplied` snapshot of an attempt row (Prompt 22).
 * Rows written before the snapshot existed, or with an unexpected shape,
 * resolve to `null` — the clock then simply equals `durationSec`.
 */
export function parseAppliedAccommodation(
  raw: ExamAttemptRow['accommodationApplied'],
): CbtAppliedAccommodation | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const compensatorySec =
    typeof record.compensatorySec === 'number' && Number.isFinite(record.compensatorySec)
      ? Math.max(0, Math.round(record.compensatorySec))
      : 0
  const grants = Array.isArray(record.grants)
    ? record.grants.filter(
        (grant): grant is CompensatoryGrantSnapshot =>
          Boolean(grant) &&
          typeof grant === 'object' &&
          typeof (grant as Record<string, unknown>).kind === 'string' &&
          typeof (grant as Record<string, unknown>).value === 'number',
      )
    : []
  if (compensatorySec <= 0 && grants.length === 0) return null
  return { compensatorySec, grants }
}

export async function startAttempt(
  input: StartAttemptInput,
): Promise<CbtStartResponse> {
  const now = input.now ?? new Date()
  const profile = resolveProfile(input.profileCode)
  if (profile.status !== 'published') {
    throw new CbtAttemptError(
      409,
      'PROFILE_NOT_PUBLISHED',
      `Examination profile ${profile.code} is not open for attempts`,
    )
  }

  const existing = await db.examAttempt.findFirst({
    where: {
      userId: input.userId,
      profileCode: profile.code,
      status: 'in_progress',
    },
    orderBy: { startedAt: 'desc' },
  })

  if (existing) {
    const refreshed = await finalizeExpired(existing, now)
    if (refreshed.status === 'in_progress') {
      return { ...(await payloadForRow(refreshed, now)), resumed: true }
    }
  }

  // New-start gates (Prompt 19): concurrency cap across all live sessions.
  await assertSessionConcurrency(input.userId)

  // Cached pool (Prompt 20): paper allocation reads the published bank
  // through the metadata cache — a burst of 5 000 starts triggers at most one
  // full-bank query per TTL window instead of 5 000. The frozen paper is
  // still written per attempt, so cache staleness never mutates a live exam.
  const pool = await loadCbtQuestionPoolCached(profile)
  const availability = availabilityForProfile(profile, computePoolStats(pool))
  if (!availability.available) {
    throw new CbtAttemptError(
      409,
      'CONTENT_UNAVAILABLE',
      availability.note ?? `Content for ${profile.code} is not available`,
    )
  }

  const { snapshot } = buildCbtPaper(profile, pool)
  const first = snapshot.questions[0]
  const initialResponses: CbtResponses = first
    ? { [first.id]: { questionId: first.id, visited: true } }
    : {}
  // Accessibility: granted compensatory time extends the server-authoritative
  // deadline (and durationSec) according to the profile's policy. The applied
  // grants are snapshotted onto the attempt row (Prompt 22) so the duration is
  // explainable post-hoc and the runner can label it for the candidate.
  const appliedAccommodation = await resolveCompensatoryTime(profile, input.userId)
  const extraSec = appliedAccommodation.compensatorySec
  const expiresAt = new Date(
    now.getTime() + (profile.durationMinutes * 60 + extraSec) * 1000,
  )
  const attemptId = randomUUID()
  const initialHash = computeResponsesHash(initialResponses, null, attemptId)

  const row = await db.examAttempt.create({
    data: {
      id: attemptId,
      userId: input.userId,
      profileCode: profile.code,
      profileVersion: profile.version,
      profileName: profile.name,
      profileFamily: profile.family,
      subjectName: profile.subjectName,
      candidateName: input.candidate.name,
      candidateId: input.candidate.id,
      status: 'in_progress',
      startedAt: now,
      expiresAt,
      acknowledgedAt: now,
      durationSec: profile.durationMinutes * 60 + extraSec,
      // Snapshot of the authorized grants that produced any extra time.
      // Only written when extra time was actually granted — a null value
      // means the clock equals the profile's base duration (Prompt 22).
      accommodationApplied:
        appliedAccommodation.compensatorySec > 0 ? appliedAccommodation : undefined,
      paperJson: JSON.stringify(snapshot),
      responsesJson: JSON.stringify(initialResponses),
      responsesHash: initialHash,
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
      maxMarks: profile.totalMarks,
      lastHeartbeatAt: now,
      lastSavedAt: now,
    },
  })

  return { ...(await payloadForRow(row, now)), resumed: false }
}

async function saveAttemptOnce(
  attemptId: string,
  userId: string,
  input: SaveAttemptInput,
  now: Date = new Date(),
): Promise<{
  conflict: boolean
  row: ExamAttemptRow
  state: CbtAttemptState
  snapshot: CbtPaperSnapshot
  responses: CbtResponses
}> {
  let row = await loadAttemptRow(attemptId, userId)
  if (row.status === 'submitted') {
    const snapshot = parseSnapshot(row)
    const responses = parseResponses(row)
    return {
      conflict: false,
      row,
      state: attemptState(row, snapshot, responses, now),
      snapshot,
      responses,
    }
  }
  if (now.getTime() >= row.expiresAt.getTime()) {
    row = await finalizeExpired(row, now)
    const snapshot = parseSnapshot(row)
    const responses = parseResponses(row)
    return {
      conflict: false,
      row,
      state: attemptState(row, snapshot, responses, now),
      snapshot,
      responses,
    }
  }

  const profile = await resolveAttemptProfile(
    row.profileCode,
    row.profileVersion,
    row.examDefinitionId,
  )
  const snapshot = parseSnapshot(row)
  const questions = new Map(snapshot.questions.map((question) => [question.id, question]))
  let responses = parseResponses(row)

  // Optimistic concurrency (Prompt 7): a save whose base sequence predates
  // the stored one comes from a stale tab or a replayed request; refusing
  // it prevents the older tab from overwriting a newer tab's answers.
  const storedSaveSeq = parseIntegrityState(row.integrityJson)?.savedCount ?? 0
  if (
    typeof input.baseSaveSeq === 'number' &&
    Number.isFinite(input.baseSaveSeq) &&
    input.baseSaveSeq >= 0 &&
    input.baseSaveSeq < storedSaveSeq
  ) {
    throw new CbtAttemptError(
      409,
      'STALE_SAVE_SEQ',
      'This session was updated elsewhere; reload the examination to continue from the saved answers',
    )
  }

  // Interface configuration frozen with the paper drives server-side
  // enforcement (Prompt 6). Legacy snapshots without a block resolve to the
  // permissive defaults, so existing attempts are unaffected.
  const navigation = navigationForSnapshot(snapshot)

  if (input.response) {
    const question = questions.get(input.response.questionId)
    if (!question) {
      throw new CbtAttemptError(
        400,
        'INVALID_RESPONSE',
        `Question ${input.response.questionId} is not part of this attempt`,
      )
    }

    if (
      !canChangeAnswer(navigation, responses[question.id] ?? null, input.response)
        .allowed
    ) {
      throw new CbtAttemptError(
        409,
        'NAVIGATION_RESTRICTED',
        `This examination configuration does not allow changing the saved answer for question ${question.number}`,
      )
    }

    if (
      !canMarkForReview(
        navigation,
        input.response.markedForReview === true,
      )
    ) {
      throw new CbtAttemptError(
        409,
        'NAVIGATION_RESTRICTED',
        'This examination configuration does not allow marking questions for review',
      )
    }

    const normalized = normalizeResponse(
      question,
      input.response,
      responses[question.id] ?? null,
    )
    if (normalized) responses[question.id] = normalized
    else delete responses[question.id]
  }

  let currentSectionId = row.currentSectionId
  let currentQuestionId = row.currentQuestionId
  if (input.position) {
    const position = validatePosition(snapshot, input.position)
    // validatePosition guarantees both ids exist in the snapshot.
    const to = questions.get(position.currentQuestionId)
    if (currentQuestionId && to) {
      const from = questions.get(currentQuestionId)
      const decision = canNavigateToQuestion(
        navigation,
        snapshot.sections,
        from
          ? { id: from.id, sectionId: from.sectionId, number: from.number }
          : null,
        { id: to.id, sectionId: to.sectionId, number: to.number },
      )
      if (!decision.allowed) {
        const reasons: Record<string, string> = {
          'backward-navigation-disabled':
            'This examination configuration does not allow navigating back to earlier questions',
          'section-switching-disabled':
            'This examination configuration does not allow switching between sections',
          'section-locked':
            'This examination configuration does not allow returning to an earlier section',
        }
        throw new CbtAttemptError(
          409,
          'NAVIGATION_RESTRICTED',
          reasons[decision.denial ?? ''] ?? 'This navigation is not allowed by the examination configuration',
        )
      }
    }
    currentSectionId = position.currentSectionId
    currentQuestionId = position.currentQuestionId
  }

  if (currentQuestionId) {
    const current = questions.get(currentQuestionId)
    if (current) {
      const existing = responses[current.id] ?? { questionId: current.id }
      responses[current.id] = { ...existing, questionId: current.id, visited: true }
    }
  }

  const counts = countAttempt(snapshot, responses)
  const markedCount = counts.marked + counts.answeredMarked

  let chain: { responsesHash: string; integrityJson: string }
  try {
    chain = advanceResponsesChain({
      attemptId: row.id,
      storedResponses: parseResponses(row),
      responses,
      storedHash: row.responsesHash,
      integrityRaw: row.integrityJson,
    })
  } catch {
    await reportIntegrityFailure(row.id, userId)
    throw new CbtAttemptError(
      409,
      'EXAM_INTEGRITY',
      'The saved responses failed the integrity check; the examination state was not changed',
    )
  }

  // Controlled concurrent writes (Prompt 20): the write is a compare-and-set
  // on the integrity chain hash. Two overlapping saves read the same base
  // sequence; without the guard both would acknowledge different states
  // with the same savedSeq and one acknowledged answer would be silently
  // lost. With the guard, exactly one write lands; the loser retries against
  // the fresh row (where the Prompt 7 stale-sequence protocol resolves it).
  const updated = await db.examAttempt.updateMany({
    where: {
      id: row.id,
      status: 'in_progress',
      // null (legacy rows before the integrity chain) matches IS NULL.
      responsesHash: row.responsesHash,
    },
    data: {
      responsesJson: JSON.stringify(responses),
      responsesHash: chain.responsesHash,
      integrityJson: chain.integrityJson,
      currentSectionId,
      currentQuestionId,
      answeredCount: counts.answered + counts.answeredMarked,
      markedCount,
      visitedCount: counts.visited,
      lastSavedAt: now,
      lastHeartbeatAt: now,
    },
  })

  if (updated.count === 0) {
    return {
      conflict: true,
      row,
      state: attemptState(row, snapshot, parseResponses(row), now),
      snapshot,
      responses,
    }
  }

  // Reflect the write locally (updateMany returns no row): the
  // acknowledgement must report the sequence this save actually produced,
  // not the pre-write state — the client tracks the acked saveSeq as its
  // next base sequence.
  const reflected: ExamAttemptRow = {
    ...row,
    responsesJson: JSON.stringify(responses),
    responsesHash: chain.responsesHash,
    integrityJson: chain.integrityJson,
    currentSectionId,
    currentQuestionId,
    answeredCount: counts.answered + counts.answeredMarked,
    markedCount,
    visitedCount: counts.visited,
    lastSavedAt: now,
    lastHeartbeatAt: now,
  }
  log.debug('attempt.saved', { attemptId: row.id, saveSeq: parseIntegrityState(chain.integrityJson)?.savedCount ?? null })

  return {
    conflict: false,
    row: reflected,
    state: attemptState(reflected, snapshot, responses, now),
    snapshot,
    responses,
  }
}

interface SaveOutcome {
  conflict: boolean
  row: ExamAttemptRow
  state: CbtAttemptState
  snapshot: CbtPaperSnapshot
  responses: CbtResponses
}

/**
 * The shared autosave engine: CAS + bounded retries + honest conflict
 * resolution. Used by both response shapes — the slim candidate envelope
 * (`saveCandidateResponse`) and the full payload (`saveAttempt`, kept for
 * the v1 portable API whose documented contract includes the paper).
 */
async function runSaveWithRetries(
  attemptId: string,
  userId: string,
  input: SaveAttemptInput,
  now: Date,
): Promise<SaveOutcome> {
  for (let round = 1; round <= SAVE_CONCURRENCY_RETRIES; round += 1) {
    const outcome = await saveAttemptOnce(attemptId, userId, input, now)
    if (!outcome.conflict) return outcome
    cbtMetrics().incr('cbt:save:cas-conflict')
    log.debug('attempt.save-conflict-retry', { attemptId, round })
  }

  // Three CAS losses in a row means genuine multi-writer contention.
  // Resolve it honestly instead of guessing: a stale base sequence reports
  // the stale-tab error the client already knows how to handle; anything
  // else is a retryable conflict.
  const row = await loadAttemptRow(attemptId, userId)
  const storedSaveSeq = parseIntegrityState(row.integrityJson)?.savedCount ?? 0
  if (
    typeof input.baseSaveSeq === 'number' &&
    Number.isFinite(input.baseSaveSeq) &&
    input.baseSaveSeq >= 0 &&
    input.baseSaveSeq < storedSaveSeq
  ) {
    throw new CbtAttemptError(
      409,
      'STALE_SAVE_SEQ',
      'This session was updated elsewhere; reload the examination to continue from the saved answers',
    )
  }
  throw new CbtAttemptError(
    503,
    'SAVE_CONFLICT',
    'The examination state changed repeatedly while saving; retry the save',
  )
}

/**
 * Autosave a response or a position change (candidate interface shape).
 *
 * Prompt 20: the autosave response carries ONLY the acknowledged attempt
 * state (~1.5 KB) — the candidate's client already holds the frozen paper
 * it was started with, so re-sending the ~60-100 KB paper on every save
 * was pure serialization cost on the hottest write path. The paper still
 * travels on every navigation read (GET) and after every stale-session
 * resync, so no client can ever run a stale paper.
 */
export async function saveCandidateResponse(
  attemptId: string,
  userId: string,
  input: SaveAttemptInput,
  now: Date = new Date(),
): Promise<CbtSaveResponse> {
  const outcome = await runSaveWithRetries(attemptId, userId, input, now)
  return { attempt: outcome.state }
}

/**
 * Autosave with the full `{ attempt, paper }` payload. Kept for the v1
 * portable API (Prompt 18) whose documented contract embeds the paper in
 * save responses, and for service-level callers that rely on it.
 */
export async function saveAttempt(
  attemptId: string,
  userId: string,
  input: SaveAttemptInput,
  now: Date = new Date(),
): Promise<CbtAttemptPayload> {
  const outcome = await runSaveWithRetries(attemptId, userId, input, now)
  return payloadForRow(outcome.row, now)
}

export async function submitAttempt(
  attemptId: string,
  userId: string,
  input: SubmitAttemptInput = {},
  now: Date = new Date(),
): Promise<CbtSubmitResponse> {
  let row = await loadAttemptRow(attemptId, userId)

  if (row.status === 'submitted') {
    const result = parseResult(row)
    if (!result) {
      // Failed result generation (Prompt 20): the stored result did not
      // survive (corrupt or missing). Queue a repair instead of failing
      // forever — the candidate gets a clear error now and a working result
      // after the retryable job lands.
      await enqueueResultBackfill(row.id).catch(() => undefined)
      throw new CbtAttemptError(
        409,
        'RESULT_UNAVAILABLE',
        'This attempt is submitted but its result is unavailable',
      )
    }
    return {
      attempt: attemptState(row, parseSnapshot(row), parseResponses(row), now),
      result,
    }
  }

  if (now.getTime() >= row.expiresAt.getTime()) {
    row = await finalizeExpired(row, now)
    // With autoSubmitOnExpiry disabled the row is still in progress here:
    // the clock has ended the examination, and this call is the
    // candidate's manual confirmation.
    if (row.status !== 'submitted') {
      row = await finalizeWithResponses(
        row,
        'timer_expired',
        parseResponses(row),
        now,
      )
    }
    const result = parseResult(row)
    if (!result) {
      await enqueueResultBackfill(row.id).catch(() => undefined)
      throw new CbtAttemptError(500, 'RESULT_UNAVAILABLE', 'The result could not be stored')
    }
    return {
      attempt: attemptState(row, parseSnapshot(row), parseResponses(row), now),
      result,
    }
  }

  const snapshot = parseSnapshot(row)
  let responses = parseResponses(row)
  if (input.responses) {
    responses = mergeResponses(snapshot, responses, input.responses)
  }

  const reason: CbtSubmittedReason = input.reason === 'timer_expired'
    ? 'timer_expired'
    : 'manual'
  row = await finalizeWithResponses(row, reason, responses, now)
  const result = parseResult(row)
  if (!result) {
    await enqueueResultBackfill(row.id).catch(() => undefined)
    throw new CbtAttemptError(500, 'RESULT_UNAVAILABLE', 'The result could not be stored')
  }
  log.info('attempt.submitted', {
    attemptId: row.id,
    userId,
    reason,
    score: row.score,
    answered: row.answeredCount,
  })
  return {
    attempt: attemptState(row, parseSnapshot(row), parseResponses(row), now),
    result,
  }
}

/**
 * Regenerate and store a submitted attempt's result (job handler for
 * `result_backfill`, Prompt 20 — failed result generation must heal).
 *
 * The repair is conservative: it only runs for `submitted` rows whose stored
 * result does not parse, verifies the stored responses against their
 * integrity chain exactly like a live submission, recomputes the score from
 * the frozen snapshot and stores the result atomically behind a
 * status CAS. An in-progress attempt needs no backfill (its read paths
 * finalize it); a tampered chain is NOT auto-repaired — it throws so the
 * job retries and finally dead-letters for human inspection.
 *
 * @returns true when a result is present and parses after the call.
 */
export async function backfillAttemptResult(
  attemptId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const row = await db.examAttempt.findUnique({ where: { id: attemptId } })
  if (!row) return false
  if (row.status !== 'submitted') return false
  if (parseResult(row)) return true

  const verification = verifyResponsesChain({
    attemptId: row.id,
    responses: parseResponses(row),
    storedHash: row.responsesHash,
    integrityRaw: row.integrityJson,
  })
  if (!verification.ok) {
    throw new CbtAttemptError(
      409,
      'EXAM_INTEGRITY',
      `The stored responses of attempt ${attemptId} fail the integrity chain; refusing to auto-repair`,
    )
  }

  const profile = await resolveAttemptProfile(
    row.profileCode,
    row.profileVersion,
    row.examDefinitionId,
  )
  const snapshot = parseSnapshot(row)
  const responses = parseResponses(row)
  const submittedAt = row.submittedAt ?? now
  const reason: CbtSubmittedReason = (row.submittedReason as CbtSubmittedReason | null) ?? 'manual'
  const score = scoreExam(profile, examPaperFromSnapshot(snapshot), responses, {
    now: submittedAt,
  })
  const result = buildResult(row, profile, snapshot, responses, score, submittedAt, reason)
  const counts = countAttempt(snapshot, responses)

  const updated = await db.examAttempt.updateMany({
    where: { id: row.id, status: 'submitted' },
    data: {
      resultJson: JSON.stringify(result),
      score: score.totals.finalScore,
      maxMarks: score.totals.maxMarks,
      correctCount: score.totals.correct,
      incorrectCount: score.totals.incorrect,
      unansweredCount: score.totals.unanswered,
      penalty: score.totals.penalty,
      answeredCount: counts.answered + counts.answeredMarked,
      markedCount: counts.marked + counts.answeredMarked,
      visitedCount: counts.visited,
    },
  })
  log.info('attempt.result-backfilled', {
    attemptId: row.id,
    repaired: updated.count > 0,
    score: score.totals.finalScore,
  })
  if (updated.count === 0) {
    // Someone changed the row between read and write — the next retry
    // re-evaluates from scratch.
    throw new Error(`Backfill for attempt ${attemptId} lost its write race; retrying`)
  }
  return true
}

export async function heartbeat(
  attemptId: string,
  userId: string,
  now: Date = new Date(),
): Promise<CbtHeartbeatResponse> {
  let row = await loadAttemptRow(attemptId, userId)
  if (row.status === 'in_progress' && now.getTime() >= row.expiresAt.getTime()) {
    row = await finalizeExpired(row, now)
  } else if (row.status === 'in_progress') {
    // Session telemetry (Prompt 7): a gap longer than CBT_HEARTBEAT_GAP_MS
    // since the previous heartbeat is counted inside the same update, so
    // the telemetry never races a concurrent save. Legacy rows without an
    // integrity chain are skipped until their next save backfills it.
    // Prompt 20: the update is guarded on the last-seen heartbeat (CAS),
    // so two racing beats cannot count the same gap twice — the loser
    // simply refreshes nothing (audit-only telemetry, best effort).
    const gapMs = now.getTime() - row.lastHeartbeatAt.getTime()
    const integrity = parseIntegrityState(row.integrityJson)
    const noteGap = gapMs > CBT_HEARTBEAT_GAP_MS && integrity !== null
    const nextIntegrity =
      noteGap && integrity
        ? JSON.stringify({ ...integrity, heartbeatGaps: integrity.heartbeatGaps + 1 })
        : row.integrityJson
    const beat = await db.examAttempt.updateMany({
      where: {
        id: row.id,
        status: 'in_progress',
        lastHeartbeatAt: row.lastHeartbeatAt,
      },
      data: {
        lastHeartbeatAt: now,
        ...(nextIntegrity !== row.integrityJson ? { integrityJson: nextIntegrity } : {}),
      },
    })
    if (beat.count > 0) {
      // Common path: reflect the write locally — no extra query per beat.
      row = { ...row, lastHeartbeatAt: now, integrityJson: nextIntegrity }
    } else {
      // CAS lost (a concurrent beat/save/finalize advanced the row) — one
      // re-read keeps the status reply truthful.
      const refreshed = await db.examAttempt.findUnique({ where: { id: row.id } })
      if (refreshed) row = refreshed
    }
  }

  return {
    serverNow: now.toISOString(),
    remainingSec: remainingSeconds(row, now),
    status: row.status as CbtHeartbeatResponse['status'],
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    submittedReason: (row.submittedReason as CbtSubmittedReason | null) ?? null,
    resultAvailable: row.status === 'submitted' && row.resultJson !== null,
  }
}

export async function getAttemptResult(
  attemptId: string,
  userId: string,
  now: Date = new Date(),
): Promise<CbtResult> {
  let row = await loadAttemptRow(attemptId, userId)
  if (row.status === 'in_progress' && now.getTime() >= row.expiresAt.getTime()) {
    row = await finalizeExpired(row, now)
  }
  if (row.status !== 'submitted') {
    throw new CbtAttemptError(
      409,
      'ATTEMPT_IN_PROGRESS',
      'The result is available only after the attempt is submitted',
    )
  }
  // Managed examinations may withhold results behind an admin release policy
  // (Prompt 14): `manual` waits for the release action, `scheduled` for the
  // configured instant. Profile-driven attempts release immediately.
  if (row.examDefinitionId) {
    const exam = await db.examDefinition.findUnique({
      where: { id: row.examDefinitionId },
      select: {
        title: true,
        resultRelease: true,
        resultReleaseAt: true,
        resultsReleasedAt: true,
      },
    })
    if (exam && !isResultReleased(exam, now)) {
      throw new CbtAttemptError(
        423,
        'RESULT_PENDING',
        resultPendingMessage(exam, now),
      )
    }
  }
  const result = parseResult(row)
  if (!result) {
    // Queue the repair job (Prompt 20): a damaged stored result must not
    // require a human to notice — the retryable queue regenerates it.
    await enqueueResultBackfill(row.id).catch(() => undefined)
    throw new CbtAttemptError(
      409,
      'RESULT_UNAVAILABLE',
      'The stored result for this attempt is unavailable',
    )
  }
  return result
}

export interface ActiveAttemptSummary {
  id: string
  status: CbtAttemptState['status']
  startedAt: string
  expiresAt: string
  remainingSec: number
  submittedAt: string | null
  submittedReason: CbtSubmittedReason | null
  score: number | null
  maxMarks: number | null
}

/** The fields `activeAttemptSummary` reads — deliberately free of the wide paperJson column. */
export type CbtActiveAttemptRow = Pick<
  ExamAttemptRow,
  | 'id' | 'profileCode' | 'status' | 'startedAt' | 'expiresAt' | 'submittedAt'
  | 'submittedReason' | 'score' | 'maxMarks'
>

export function activeAttemptSummary(
  row: CbtActiveAttemptRow,
  now: Date = new Date(),
): ActiveAttemptSummary {
  return {
    id: row.id,
    status: row.status as ActiveAttemptSummary['status'],
    startedAt: row.startedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    remainingSec: remainingSeconds(row, now),
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    submittedReason: (row.submittedReason as CbtSubmittedReason | null) ?? null,
    score: row.status === 'submitted' ? row.score : null,
    maxMarks: row.maxMarks,
  }
}

export async function listActiveAttempts(
  userId: string,
  now: Date = new Date(),
): Promise<Record<string, ActiveAttemptSummary>> {
  // Prompt 20 query efficiency: the catalogue calls this on every load, and
  // the old full-row query dragged the wide frozen paper along for every
  // live attempt. The slim select plus the new [userId, status, startedAt]
  // index serves the hot path; the full row loads lazily only for rows that
  // actually expired and need finalization.
  const rows = await db.examAttempt.findMany({
    where: { userId, status: 'in_progress' },
    orderBy: { startedAt: 'desc' },
    select: {
      id: true,
      profileCode: true,
      status: true,
      startedAt: true,
      expiresAt: true,
      submittedAt: true,
      submittedReason: true,
      score: true,
      maxMarks: true,
    },
  })
  const active: Record<string, ActiveAttemptSummary> = {}
  for (const row of rows) {
    if (now.getTime() >= row.expiresAt.getTime()) {
      // Expiry finalization needs the frozen paper (it drives the
      // auto-submit-on-expiry policy), so reload the full row. A row that
      // fails to finalize must not break the whole catalogue.
      try {
        const full = await loadAttemptRow(row.id, userId)
        const refreshed = await finalizeExpired(full, now)
        if (refreshed.status === 'in_progress' && !active[refreshed.profileCode]) {
          active[refreshed.profileCode] = activeAttemptSummary(refreshed, now)
        }
      } catch {
        log.warn('attempt.expiry-finalize-failed', { attemptId: row.id, userId })
      }
      continue
    }
    if (!active[row.profileCode]) {
      active[row.profileCode] = activeAttemptSummary(row, now)
    }
  }
  return active
}

/**
 * How long an attempt whose configuration disables auto-submission may wait
 * for the candidate's manual confirmation after the clock reached zero
 * before the sweeper finalizes it as abandoned (Prompt 7).
 *
 * This is a uniform platform policy, not an exam-specific rule: it applies
 * identically to every profile and never overrides the frozen configuration
 * of a live session — it only bounds how long a dead session can stay open.
 */
export const EXPIRY_CONFIRMATION_GRACE_MS = 24 * 60 * 60 * 1000

export interface SweepSummary {
  /** Expired `in_progress` rows examined by this sweep. */
  scanned: number
  /** Rows this sweep finalized (auto-submit at zero, or past the grace). */
  finalized: number
  /** `autoSubmitOnExpiry: false` rows inside the confirmation grace. */
  awaitingConfirmation: number
  /** Rows the sweep could not finalize (damaged snapshot / failed chain). */
  failed: number
}

/**
 * Automatic-finalization resilience (Prompt 7).
 *
 * Every read and mutation of a single attempt already finalizes it when its
 * clock has run out, but that lazy path only helps candidates who return.
 * This sweeper closes the remaining gap for the whole table — the candidate
 * may never open the browser again:
 *
 * - `autoSubmitOnExpiry: true` (the default) — finalize at expiry, exactly
 *   like the lazy path, with reason `timer_expired`;
 * - `autoSubmitOnExpiry: false` — leave the attempt inside the confirmation
 *   grace (the candidate may still be staring at the confirmation dialog);
 *   once the grace has passed the row is finalized as `timer_expired`.
 *
 * Finalization itself is the same idempotent compare-and-set used by the
 * lazy path, so re-running the sweep (or racing a returning candidate)
 * is safe: the winner finalizes, the loser observes `submitted`.
 *
 * A row that fails to finalize — a corrupt snapshot, or a response state
 * that no longer matches its integrity chain — is counted in `failed` and
 * skipped: one damaged row must never abort the sweep. Integrity failures
 * are audited inside the finalizer exactly as on the interactive path.
 * Nothing here relies on browser JavaScript or in-memory state; the
 * scheduled caller (cron endpoint / CLI) only needs the database.
 */
export async function sweepExpiredAttempts(
  input: { now?: Date; limit?: number } = {},
): Promise<SweepSummary> {
  const now = input.now ?? new Date()
  const limit = Math.max(1, Math.min(input.limit ?? 200, 1000))

  const expired = await db.examAttempt.findMany({
    where: { status: 'in_progress', expiresAt: { lte: now } },
    orderBy: { expiresAt: 'asc' },
    take: limit,
  })

  const summary: SweepSummary = {
    scanned: expired.length,
    finalized: 0,
    awaitingConfirmation: 0,
    failed: 0,
  }

  for (const row of expired) {
    try {
      const navigation = navigationForSnapshot(parseSnapshot(row))
      const pastGrace =
        now.getTime() - row.expiresAt.getTime() >= EXPIRY_CONFIRMATION_GRACE_MS
      if (navigation.autoSubmitOnExpiry || pastGrace) {
        await finalizeWithResponses(row, 'timer_expired', parseResponses(row), now)
        summary.finalized += 1
      } else {
        summary.awaitingConfirmation += 1
      }
    } catch {
      summary.failed += 1
    }
  }

  return summary
}

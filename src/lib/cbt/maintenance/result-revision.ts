/**
 * Auditable result revisions (Prompt 26 / doc 38 §5).
 *
 * "Do not retrospectively recalculate candidate results when an examination
 *  profile or question is edited. Any authorized correction must produce a
 *  separately auditable result revision."
 *
 * This module is the ONLY sanctioned way to correct a submitted result:
 *
 *   - corrections are explicit and enumerated (a revised answer key for a
 *     specific question, or a dropped question), never "re-run everything";
 *   - the recomputation replays the candidate's FROZEN responses against
 *     the FROZEN paper snapshot (with only the corrected entries applied)
 *     using the same server-side scoring engine that scored the original
 *     attempt, resolved against the historical profile version;
 *   - the original `ExamAttempt` row is NEVER written: before / after /
 *     delta are persisted as a new `ResultRevision` row (revisionNo is
 *     per-attempt and monotonically increasing), and every authorization
 *     is written to the examination audit trail;
 *   - consumers (result analytics, dashboards) keep reading the original
 *     result until a release decision explicitly says otherwise — the
 *     revision is a separate, auditable view, not a replacement.
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '../audit'
import { recordToProfile } from '../profile-store'
import {
  parseResponses,
  parseSnapshot,
  resolveAttemptProfile,
} from '../attempt'
import { examPaperFromSnapshot } from '../attempt'
import { scoreExam } from '@/lib/exam/scoring'
import type { ExamPaper, ExamQuestion, ExamProfile } from '@/lib/exam/types'
import {
  MaintenanceError,
  assertMaintenanceActor,
  type MaintenanceActor,
} from './types'

export const answerKeyCorrectionSchema = z
  .object({
    kind: z.literal('answer_key'),
    questionId: z.string().min(1),
    correctOptionId: z.string().optional(),
    correctOptionIds: z.array(z.string()).optional(),
    numericAnswer: z
      .object({
        value: z.number(),
        tolerance: z.number().optional(),
        toleranceMode: z.enum(['absolute', 'relative', 'none']).optional(),
        precision: z.number().int().optional(),
      })
      .optional(),
  })
  .refine(
    (entry) =>
      entry.correctOptionId !== undefined ||
      entry.correctOptionIds !== undefined ||
      entry.numericAnswer !== undefined,
    { message: 'An answer-key correction must provide a revised key' },
  )

export const droppedQuestionCorrectionSchema = z.object({
  kind: z.literal('drop_question'),
  questionId: z.string().min(1),
  reason: z.string().min(3).max(500),
})

export const resultRevisionSchema = z.object({
  attemptId: z.string().min(1),
  reason: z.string().min(10).max(2000),
  corrections: z
    .array(z.union([answerKeyCorrectionSchema, droppedQuestionCorrectionSchema]))
    .min(1)
    .max(50),
})

export type ResultRevisionInput = z.infer<typeof resultRevisionSchema>
export type Correction = z.infer<typeof resultRevisionSchema>['corrections'][number]

interface AttemptLike {
  id: string
  userId: string
  profileCode: string
  profileVersion: string
  examDefinitionId: string | null
  status: string
  resultJson: string | null
  paperJson: string
  responsesJson: string
  score: number
  maxMarks: number
  correctCount: number
  incorrectCount: number
  unansweredCount: number
  penalty: number
}

/**
 * Resolve the HISTORICAL profile an attempt was scored under: the exact
 * persisted profile version first (a retired row stays readable forever —
 * historical preservation), the registry/definition fallback second.
 */
async function resolveHistoricalProfile(row: AttemptLike): Promise<ExamProfile> {
  const record = await db.examProfileRecord.findUnique({
    where: { code_version: { code: row.profileCode, version: row.profileVersion } },
  })
  if (record) {
    try {
      return recordToProfile({
        id: record.id,
        code: record.code,
        version: record.version,
        family: record.family,
        status: record.status,
        subjectCode: record.subjectCode,
        examYear: record.examYear,
        session: record.session,
        publishedAt: record.publishedAt,
        effectiveFrom: record.effectiveFrom,
        effectiveTo: record.effectiveTo,
        supersedes: record.supersedes,
        profileJson: record.profileJson,
        checksum: record.checksum,
        source: record.source,
        createdById: record.createdById,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      })
    } catch {
      // fall through to the registry resolution below
    }
  }
  return resolveAttemptProfile(row.profileCode, row.profileVersion, row.examDefinitionId)
}

/** Apply the enumerated corrections to a CLONE of the frozen paper. */
function applyCorrections(paper: ExamPaper, corrections: Correction[]): ExamPaper {
  const corrected: ExamPaper = JSON.parse(JSON.stringify(paper)) as ExamPaper
  for (const correction of corrections) {
    const question = corrected.questions.find((entry) => entry.id === correction.questionId)
    if (!question) {
      throw new MaintenanceError(
        400,
        'QUESTION_NOT_IN_PAPER',
        `Question ${correction.questionId} is not part of this attempt's frozen paper`,
      )
    }
    if (correction.kind === 'drop_question') {
      question.status = 'dropped'
      continue
    }
    applyAnswerKeyCorrection(question, correction)
  }
  return corrected
}

function applyAnswerKeyCorrection(
  question: ExamQuestion,
  correction: Extract<Correction, { kind: 'answer_key' }>,
): void {
  if (question.status === 'dropped') {
    throw new MaintenanceError(
      409,
      'QUESTION_DROPPED',
      `Question ${question.id} is already dropped and cannot have its key revised`,
    )
  }
  if (correction.correctOptionId !== undefined) {
    if (question.responseType !== 'single') {
      throw new MaintenanceError(
        400,
        'KEY_TYPE_MISMATCH',
        `Question ${question.id} is not a single-response question`,
      )
    }
    question.correctOptionId = correction.correctOptionId
  }
  if (correction.correctOptionIds !== undefined) {
    if (question.responseType !== 'multiple') {
      throw new MaintenanceError(
        400,
        'KEY_TYPE_MISMATCH',
        `Question ${question.id} is not a multiple-response question`,
      )
    }
    question.correctOptionIds = [...correction.correctOptionIds]
  }
  if (correction.numericAnswer !== undefined) {
    if (question.responseType !== 'numeric') {
      throw new MaintenanceError(
        400,
        'KEY_TYPE_MISMATCH',
        `Question ${question.id} is not a numeric-response question`,
      )
    }
    question.numericAnswer = { ...(question.numericAnswer ?? {}), ...correction.numericAnswer }
  }
}

function outcomeByQuestion(storedResult: unknown): Map<string, string> {
  const map = new Map<string, string>()
  // CbtResult.review entries key the question by `id`; accept `questionId`
  // as well so hand-assembled stored results still diff correctly.
  const review = (
    storedResult as { review?: Array<{ id?: string; questionId?: string; outcome: string }> } | null
  )?.review
  if (Array.isArray(review)) {
    for (const entry of review) {
      const questionId = entry?.questionId ?? entry?.id
      if (questionId) map.set(questionId, entry.outcome)
    }
  }
  return map
}

/**
 * Authorize a correction of a submitted result. Returns the persisted
 * revision; the ExamAttempt row itself is untouched (the harness asserts
 * this by comparing the row before/after).
 */
export async function authorizeResultRevision(
  input: unknown,
  actor: MaintenanceActor,
): Promise<{
  id: string
  revisionNo: number
  scoreDelta: number
}> {
  assertMaintenanceActor(actor)
  const parsed = resultRevisionSchema.parse(input)

  const attempt = await db.examAttempt.findUnique({ where: { id: parsed.attemptId } })
  if (!attempt) {
    throw new MaintenanceError(404, 'ATTEMPT_NOT_FOUND', 'Examination attempt not found')
  }
  if (attempt.status !== 'submitted' || !attempt.resultJson) {
    throw new MaintenanceError(
      409,
      'ATTEMPT_NOT_SUBMITTED',
      'Result revisions can only be authorized for submitted attempts',
    )
  }
  const existingRevisions = await db.resultRevision.count({ where: { attemptId: attempt.id } })

  const profile = await resolveHistoricalProfile(attempt)
  const snapshot = parseSnapshot(attempt)
  const frozenPaper = examPaperFromSnapshot(snapshot)
  const responses = parseResponses(attempt)

  const correctedPaper = applyCorrections(frozenPaper, parsed.corrections)
  const score = scoreExam(profile, correctedPaper, responses, { now: new Date() })

  let beforeResult: unknown = null
  try {
    beforeResult = JSON.parse(attempt.resultJson)
  } catch {
    beforeResult = null
  }

  const beforeOutcomes = outcomeByQuestion(beforeResult)
  const changedQuestions = score.questions
    .map((questionScore) => ({
      questionId: questionScore.questionId,
      outcomeBefore: beforeOutcomes.get(questionScore.questionId) ?? null,
      outcomeAfter: questionScore.outcome,
      netMarksAfter: questionScore.netMarks,
      correction: parsed.corrections.find(
        (entry) => entry.questionId === questionScore.questionId,
      )?.kind ?? null,
    }))
    .filter((entry) => entry.outcomeBefore !== entry.outcomeAfter)

  const beforeTotals = {
    finalScore: attempt.score,
    maxMarks: attempt.maxMarks,
    correct: attempt.correctCount,
    incorrect: attempt.incorrectCount,
    unanswered: attempt.unansweredCount,
    penalty: attempt.penalty,
  }
  const afterTotals = {
    finalScore: score.totals.finalScore,
    maxMarks: score.totals.maxMarks,
    correct: score.totals.correct,
    incorrect: score.totals.incorrect,
    unanswered: score.totals.unanswered,
    penalty: score.totals.penalty,
  }
  const scoreDelta = +(afterTotals.finalScore - beforeTotals.finalScore).toFixed(4)

  const revision = await db.resultRevision.create({
    data: {
      attemptId: attempt.id,
      revisionNo: existingRevisions + 1,
      reason: parsed.reason,
      authorizedById: actor.id,
      correctionJson: parsed.corrections,
      beforeJson: { totals: beforeTotals, storedResult: beforeResult },
      afterJson: {
        totals: afterTotals,
        sections: score.sections.map((section) => ({
          sectionId: section.sectionId,
          sectionCode: section.sectionCode,
          finalScore: section.finalScore,
          maxMarks: section.maxMarks,
        })),
        calculatedAt: score.calculatedAt,
      },
      deltaJson: {
        scoreDelta,
        changedQuestions,
        corrections: parsed.corrections.length,
      },
    },
  })

  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.result.revise',
    entityType: 'ResultRevision',
    entityId: revision.id,
    payload: {
      attemptId: attempt.id,
      revisionNo: revision.revisionNo,
      scoreDelta,
      corrections: parsed.corrections.map((entry) => ({
        kind: entry.kind,
        questionId: entry.questionId,
      })),
    },
  })

  return { id: revision.id, revisionNo: revision.revisionNo, scoreDelta }
}

/** All revisions of one attempt, oldest first. */
export async function listResultRevisions(attemptId: string) {
  return db.resultRevision.findMany({
    where: { attemptId },
    orderBy: { revisionNo: 'asc' },
  })
}

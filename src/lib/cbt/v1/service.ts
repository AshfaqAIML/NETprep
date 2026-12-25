/**
 * Portable CBT v1 service facade (Prompt 18).
 *
 * Thin, validated facades over the production services the CS Prep
 * in-app flow already uses — catalogue, attempt/session lifecycle, results,
 * history and question-bank administration. The facade exists to give the
 * versioned API one place where its request contracts (zod schemas) live,
 * and to prove that the v1 surface and the in-app surface run the same
 * engine: nothing here reimplements session, evaluation or persistence
 * logic, it only delegates.
 */

import { z } from 'zod'
import {
  getAttemptPayload,
  saveAttempt,
  startAttempt,
  submitAttempt,
} from '../attempt'
import type { CbtStartResponse, CbtSubmitResponse } from '../types'

/* ------------------------------------------------------------------ */
/* Request schemas                                                    */
/* ------------------------------------------------------------------ */

export const sessionCreateSchema = z.object({
  /** The examination's start code (profile code or MX-... managed code). */
  examCode: z.string().min(1).max(80),
})

export const responseSaveSchema = z
  .object({
    questionId: z.string().min(1),
    /** MCQ answer: exactly one option id. */
    selectedOptionId: z.string().nullable().optional(),
    /** MSQ answer: the selected option ids. */
    selectedOptionIds: z.array(z.string()).nullable().optional(),
    /** NAT answer: the typed value. */
    numericValue: z.union([z.string(), z.number()]).nullable().optional(),
    /** Whether the question was visited. */
    visited: z.boolean().optional(),
    /** Seconds spent on the question (telemetry). */
    timeSpentSec: z.number().int().min(0).max(60 * 60 * 4).optional(),
  })
  .refine(
    (value) =>
      value.selectedOptionId !== undefined ||
      value.selectedOptionIds !== undefined ||
      value.numericValue !== undefined ||
      value.visited !== undefined ||
      value.timeSpentSec !== undefined,
    { message: 'A response must carry an answer field, a visit flag or time telemetry' },
  )

export const flagQuestionSchema = z.object({
  questionId: z.string().min(1),
  markedForReview: z.boolean(),
})

export const sessionSubmitSchema = z.object({
  reason: z.enum(['manual', 'timer_expired']).optional(),
})

export const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
})

export const questionCreateSchema = z.object({
  bankCode: z.string().min(1),
  question: z.record(z.string(), z.unknown()),
})

export const questionUpdateSchema = z.object({
  patch: z.record(z.string(), z.unknown()),
  changeNotes: z.string().max(2000).optional(),
})

export const questionWorkflowSchema = z.object({
  action: z.enum(['submit-review', 'approve', 'reject', 'reset', 'archive', 'restore']),
  notes: z.string().max(2000).optional(),
})

/* ------------------------------------------------------------------ */
/* Session lifecycle facades                                          */
/* ------------------------------------------------------------------ */

/** Create (or resume) a session for an examination, as the engine does. */
export async function createSession(
  userId: string,
  candidate: { name: string; id: string },
  examCode: string,
): Promise<CbtStartResponse> {
  return startAttempt({ userId, candidate, profileCode: examCode })
}

/** Retrieve a session's live state (attempt state, no paper). */
export async function getSession(
  userId: string,
  sessionId: string,
): Promise<Awaited<ReturnType<typeof getAttemptPayload>>> {
  return getAttemptPayload(sessionId, userId)
}

/** Persist one response patch. */
export async function saveResponse(
  userId: string,
  sessionId: string,
  input: z.infer<typeof responseSaveSchema>,
): Promise<Awaited<ReturnType<typeof getAttemptPayload>>> {
  return saveAttempt(sessionId, userId, {
    response: {
      questionId: input.questionId,
      ...(input.selectedOptionId !== undefined
        ? { selectedOptionId: input.selectedOptionId }
        : {}),
      ...(input.selectedOptionIds !== undefined
        ? { selectedOptionIds: input.selectedOptionIds }
        : {}),
      ...(input.numericValue !== undefined ? { numericValue: input.numericValue } : {}),
      ...(input.visited !== undefined ? { visited: input.visited } : {}),
      ...(input.timeSpentSec !== undefined ? { timeSpentSec: input.timeSpentSec } : {}),
    },
  })
}

/** Set or clear the review flag on one question. */
export async function flagQuestion(
  userId: string,
  sessionId: string,
  input: z.infer<typeof flagQuestionSchema>,
): Promise<Awaited<ReturnType<typeof getAttemptPayload>>> {
  return saveAttempt(sessionId, userId, {
    response: {
      questionId: input.questionId,
      markedForReview: input.markedForReview,
      visited: true,
    },
  })
}

/** Submit a session. */
export async function submitSession(
  userId: string,
  sessionId: string,
  reason: 'manual' | 'timer_expired',
): Promise<CbtSubmitResponse> {
  return submitAttempt(sessionId, userId, { reason })
}

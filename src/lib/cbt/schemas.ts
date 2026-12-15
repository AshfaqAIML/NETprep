/**
 * Input-validation schemas for candidate-facing CBT payloads (Prompt 19).
 *
 * These zod schemas run ahead of the attempt services inside the guarded
 * routes: every field is type-checked, bounded in size and stripped of
 * unknown keys, so malformed or oversized requests are rejected with a
 * 400 before any domain logic runs. The services keep their own defensive
 * checks; the schemas are the transport-layer contract.
 */

import { z } from 'zod'
import { DEFECT_CATEGORIES } from './result-analytics'

const id64 = z.string().min(1).max(64)

const responseShape = z.object({
  questionId: id64,
  selectedOptionId: z.string().max(64).nullable().optional(),
  selectedOptionIds: z.array(z.string().max(64)).max(64).nullable().optional(),
  numericValue: z.union([z.string().max(64), z.number()]).nullable().optional(),
  markedForReview: z.boolean().optional(),
  visited: z.boolean().optional(),
  timeSpentSec: z.number().int().min(0).max(86_400).optional(),
})

export const cbtStartSchema = z.object({
  profileCode: z.string().trim().min(1).max(64),
})

export const cbtSaveSchema = z.object({
  response: responseShape.optional(),
  position: z
    .object({
      currentSectionId: id64,
      currentQuestionId: id64,
    })
    .optional(),
  baseSaveSeq: z.number().int().min(0).optional(),
})

export const cbtSubmitSchema = z.object({
  responses: z.record(id64, responseShape).optional(),
  reason: z.enum(['manual', 'timer_expired']).optional(),
})

export const cbtDefectReportSchema = z.object({
  questionId: id64,
  category: z.enum(DEFECT_CATEGORIES),
  detail: z.string().max(2000).optional(),
})

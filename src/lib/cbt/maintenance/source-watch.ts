/**
 * Official source monitoring (Prompt 26 / doc 38 §2).
 *
 * Maintains records of the official examination authority documents —
 * notifications, syllabus files, pattern-change notices, answer keys —
 * with publication dates, change classes and verification status.
 *
 * The registry is the EVIDENCE layer of the annual workflow: a NEW
 * exam-year profile version cannot be published until at least one
 * source document for that exam year has passed human review
 * (`assertExamYearReleaseReadiness`). Monitoring is therefore review-
 * gated, not trust-on-import: documents enter as `detected`, and only a
 * reviewer can mark them `verified` (or `rejected`).
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '../audit'
import { MaintenanceError, assertMaintenanceActor, type MaintenanceActor } from './types'

export const sourceDocumentSchema = z.object({
  authority: z.enum(['NTA', 'IIT_MADRAS', 'OTHER']),
  documentTitle: z.string().min(3).max(300),
  documentType: z
    .enum(['notification', 'syllabus', 'pattern_change', 'answer_key', 'eligibility', 'schedule'])
    .default('notification'),
  url: z.string().url().optional().nullable(),
  domain: z.string().max(200).optional().nullable(),
  publishedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  changeSummary: z.string().max(2000).default(''),
  changeClass: z.enum(['pattern', 'syllabus', 'eligibility', 'schedule', 'other']).default('other'),
  family: z.enum(['UGC_NET', 'GATE']).optional().nullable(),
  examYear: z.coerce.number().int().min(2000).max(2100).optional().nullable(),
  linkedProfileCode: z.string().max(120).optional().nullable(),
})

export const sourceReviewSchema = z.object({
  decision: z.enum(['verified', 'rejected']),
  reviewNote: z.string().min(3).max(2000),
})

export type SourceDocumentInput = z.infer<typeof sourceDocumentSchema>
export type SourceReviewInput = z.infer<typeof sourceReviewSchema>

/** Register a newly detected official document (status: detected). */
export async function registerSourceDocument(
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string }> {
  assertMaintenanceActor(actor)
  const parsed = sourceDocumentSchema.parse(input)
  const row = await db.officialSourceWatch.create({ data: parsed })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.source.register',
    entityType: 'OfficialSourceWatch',
    entityId: row.id,
    payload: {
      authority: parsed.authority,
      documentTitle: parsed.documentTitle,
      documentType: parsed.documentType,
      changeClass: parsed.changeClass,
      family: parsed.family,
      examYear: parsed.examYear,
    },
  })
  return { id: row.id }
}

/** Record a human review decision on a detected document. */
export async function reviewSourceDocument(
  id: string,
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; status: string }> {
  assertMaintenanceActor(actor)
  const parsed = sourceReviewSchema.parse(input)
  const existing = await db.officialSourceWatch.findUnique({ where: { id } })
  if (!existing) {
    throw new MaintenanceError(404, 'SOURCE_NOT_FOUND', 'Source document not found')
  }
  if (existing.status !== 'detected') {
    throw new MaintenanceError(
      409,
      'SOURCE_ALREADY_REVIEWED',
      `Source document already ${existing.status}`,
    )
  }
  const row = await db.officialSourceWatch.update({
    where: { id },
    data: {
      status: parsed.decision,
      reviewNote: parsed.reviewNote,
      reviewedById: actor.id,
      reviewedAt: new Date(),
    },
  })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: `maintenance.source.${parsed.decision}`,
    entityType: 'OfficialSourceWatch',
    entityId: id,
    payload: { reviewNote: parsed.reviewNote },
  })
  return { id: row.id, status: row.status }
}

export async function listSourceDocuments(filter: {
  status?: string
  family?: string
  examYear?: number
  limit?: number
}) {
  const where: Record<string, unknown> = {}
  if (filter.status) where.status = filter.status
  if (filter.family) where.family = filter.family
  if (filter.examYear) where.examYear = filter.examYear
  return db.officialSourceWatch.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: Math.min(filter.limit ?? 100, 500),
  })
}

export interface ExamYearReleaseReadiness {
  /** True when publication is allowed for this profile code + exam year. */
  ready: boolean
  /** Number of verified source documents backing this exam year. */
  verifiedEvidence: number
  /** True when this exam year is a continuation (a prior published version exists). */
  isNewExamYear: boolean
  /** Human-readable blockers (empty when ready). */
  blockers: string[]
}

/**
 * Publication gate for examination profiles (Prompt 26: "A new exam-year
 * version must require review before publication").
 *
 * A draft profile whose code has no previously published version (a NEW
 * exam year) may only be published when at least one official source
 * document for the same family + exam year has been marked `verified`.
 * Continuation versions of an already-published profile are not gated —
 * they carry the evidence of their first release.
 */
export async function examYearReleaseReadiness(
  code: string,
  examYear: number,
  family?: string | null,
): Promise<ExamYearReleaseReadiness> {
  const priorPublished = await db.examProfileRecord.findFirst({
    where: { code, status: { in: ['published', 'retired'] } },
    select: { id: true },
  })
  const isNewExamYear = !priorPublished
  if (!isNewExamYear) {
    return {
      ready: true,
      verifiedEvidence: 0,
      isNewExamYear: false,
      blockers: [],
    }
  }

  const verified = await db.officialSourceWatch.count({
    where: {
      status: 'verified',
      examYear,
      ...(family
        ? { OR: [{ family }, { linkedProfileCode: code }] }
        : { linkedProfileCode: code }),
    },
  })
  const blockers: string[] = []
  if (verified === 0) {
    blockers.push(
      `New exam year ${examYear}: at least one official source document must be reviewed as verified before publication`,
    )
  }
  return { ready: blockers.length === 0, verifiedEvidence: verified, isNewExamYear: true, blockers }
}

/** Throwing form used by the workflow publication stage. */
export async function assertExamYearReleaseReadiness(
  code: string,
  examYear: number,
  family?: string | null,
): Promise<void> {
  const readiness = await examYearReleaseReadiness(code, examYear, family)
  if (!readiness.ready) {
    throw new MaintenanceError(409, 'EXAM_YEAR_REVIEW_REQUIRED', readiness.blockers.join('; '))
  }
}

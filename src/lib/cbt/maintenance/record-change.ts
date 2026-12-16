/**
 * Syllabus change records (Prompt 26 / doc 38 §3).
 *
 * Binds the pure syllabus-diff engine to the database: `recordSyllabusChange`
 * loads two profile versions (baseline + candidate), computes the
 * structured diff and persists it as a `SyllabusChangeRecord` row
 * (status: detected). A reviewer then ACCEPTS or REJECTS the change —
 * accepted records feed the migration planner and the annual workflow's
 * syllabus_diff stage.
 *
 * The recorded diff never mutates anything: it is detection, review and
 * reporting evidence.
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '../audit'
import { recordToProfile } from '../profile-store'
import { diffSyllabus, summarizeDiff } from './syllabus-diff'
import {
  MaintenanceError,
  assertMaintenanceActor,
  type MaintenanceActor,
  type SyllabusDiff,
} from './types'

export const recordChangeSchema = z.object({
  family: z.enum(['UGC_NET', 'GATE']),
  examYear: z.coerce.number().int().min(2000).max(2100),
  baselineCode: z.string().min(1),
  baselineVersion: z.string().min(1),
  candidateCode: z.string().min(1),
  candidateVersion: z.string().min(1),
})

export const reviewChangeSchema = z.object({
  decision: z.enum(['accepted', 'rejected']),
  reviewNote: z.string().min(3).max(2000),
})

export type RecordChangeInput = z.infer<typeof recordChangeSchema>

async function loadProfile(code: string, version: string) {
  const record = await db.examProfileRecord.findUnique({
    where: { code_version: { code, version } },
  })
  if (!record) {
    throw new MaintenanceError(
      404,
      'PROFILE_VERSION_NOT_FOUND',
      `Profile ${code}@${version} not found`,
    )
  }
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
}

/** Detect + persist the diff between two stored profile versions. */
export async function recordSyllabusChange(
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; summary: ReturnType<typeof summarizeDiff> }> {
  assertMaintenanceActor(actor)
  const parsed = recordChangeSchema.parse(input)

  const baseline = await loadProfile(parsed.baselineCode, parsed.baselineVersion)
  const candidate = await loadProfile(parsed.candidateCode, parsed.candidateVersion)

  const diff: SyllabusDiff = diffSyllabus(baseline, candidate)
  const summary = summarizeDiff(diff)
  if (!summary.hasChanges) {
    throw new MaintenanceError(
      422,
      'NO_CHANGES_DETECTED',
      'The candidate profile declares no syllabus or pattern changes against the baseline',
    )
  }

  const duplicate = await db.syllabusChangeRecord.findUnique({
    where: {
      baselineProfile_candidateProfile: {
        baselineProfile: `${parsed.baselineCode}@${parsed.baselineVersion}`,
        candidateProfile: `${parsed.candidateCode}@${parsed.candidateVersion}`,
      },
    },
  })
  if (duplicate) {
    throw new MaintenanceError(
      409,
      'CHANGE_ALREADY_RECORDED',
      'This baseline/candidate pair already has a change record',
    )
  }

  const row = await db.syllabusChangeRecord.create({
    data: {
      family: parsed.family,
      examYear: parsed.examYear,
      baselineProfile: `${parsed.baselineCode}@${parsed.baselineVersion}`,
      candidateProfile: `${parsed.candidateCode}@${parsed.candidateVersion}`,
      addedUnits: summary.addedUnits,
      removedUnits: summary.removedUnits,
      renamedUnits: summary.renamedUnits,
      patternChanges: summary.patternChanges,
      changeJson: diff,
    },
  })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.change.record',
    entityType: 'SyllabusChangeRecord',
    entityId: row.id,
    payload: { ...summary, family: parsed.family, examYear: parsed.examYear },
  })
  return { id: row.id, summary }
}

/** Human review decision on a detected change record. */
export async function reviewSyllabusChange(
  id: string,
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; status: string }> {
  assertMaintenanceActor(actor)
  const parsed = reviewChangeSchema.parse(input)
  const existing = await db.syllabusChangeRecord.findUnique({ where: { id } })
  if (!existing) {
    throw new MaintenanceError(404, 'CHANGE_NOT_FOUND', 'Syllabus change record not found')
  }
  if (existing.status !== 'detected' && existing.status !== 'reviewed') {
    throw new MaintenanceError(
      409,
      'CHANGE_ALREADY_DECIDED',
      `Change record already ${existing.status}`,
    )
  }
  const row = await db.syllabusChangeRecord.update({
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
    action: `maintenance.change.${parsed.decision}`,
    entityType: 'SyllabusChangeRecord',
    entityId: id,
    payload: { reviewNote: parsed.reviewNote },
  })
  return { id: row.id, status: row.status }
}

export async function listSyllabusChanges(filter: {
  family?: string
  examYear?: number
  status?: string
  limit?: number
}) {
  const where: Record<string, unknown> = {}
  if (filter.family) where.family = filter.family
  if (filter.examYear) where.examYear = filter.examYear
  if (filter.status) where.status = filter.status
  return db.syllabusChangeRecord.findMany({
    where,
    orderBy: { detectedAt: 'desc' },
    take: Math.min(filter.limit ?? 100, 500),
  })
}

/**
 * Examination archive (Prompt 26 / doc 38 §6).
 *
 * Year-end archival snapshots a published (or retired) examination profile
 * together with its usage statistics into an immutable, checksummed
 * `ExaminationArchive` row:
 *
 *   - the profile itself is NOT modified — archived profiles remain
 *     readable by their historical attempts (historical preservation);
 *   - the snapshot records the configuration digest (duration, sections,
 *     marking shape), paper counts, attempt statistics and bank coverage
 *     at archive time, so year-over-year reporting works even after the
 *     live rows eventually rotate out of hot paths;
 *   - the row is checksummed (sha256 of the canonical snapshot). A later
 *     re-archive of the same profile version requires `force: true` and
 *     simply refreshes the statistics + checksum — it can never invent
 *     new configuration, because the digest is still derived from the
 *     immutable profile record.
 */

import { createHash } from 'node:crypto'
import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '../audit'
import {
  MaintenanceError,
  assertMaintenanceActor,
  type MaintenanceActor,
} from './types'

export const archiveYearSchema = z.object({
  family: z.enum(['UGC_NET', 'GATE']),
  examYear: z.coerce.number().int().min(2000).max(2100),
  profileCode: z.string().min(1).max(120),
  profileVersion: z.string().min(1).max(40),
  force: z.boolean().default(false),
})

export type ArchiveYearInput = z.infer<typeof archiveYearSchema>

function canonicalJson(value: unknown): string {
  return JSON.stringify(value, null, 0)
}

/** Archive one published/retired profile version with usage statistics. */
export async function archiveExamProfile(
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; attemptCount: number }> {
  assertMaintenanceActor(actor)
  const parsed = archiveYearSchema.parse(input)

  const record = await db.examProfileRecord.findUnique({
    where: { code_version: { code: parsed.profileCode, version: parsed.profileVersion } },
  })
  if (!record) {
    throw new MaintenanceError(404, 'PROFILE_NOT_FOUND', 'Profile version not found')
  }
  if (record.status === 'draft') {
    throw new MaintenanceError(
      409,
      'PROFILE_NOT_RELEASED',
      'Only published or retired profiles can be archived',
    )
  }
  const existing = await db.examinationArchive.findUnique({
    where: {
      profileCode_profileVersion: {
        profileCode: parsed.profileCode,
        profileVersion: parsed.profileVersion,
      },
    },
  })
  if (existing && !parsed.force) {
    throw new MaintenanceError(
      409,
      'ARCHIVE_EXISTS',
      'This profile version is already archived (pass force to refresh statistics)',
    )
  }

  const attempts = await db.examAttempt.findMany({
    where: { profileCode: parsed.profileCode, profileVersion: parsed.profileVersion },
    select: { status: true, score: true, maxMarks: true, userId: true, submittedAt: true },
  })
  const submitted = attempts.filter((attempt) => attempt.status === 'submitted')
  const distinctCandidates = new Set(attempts.map((attempt) => attempt.userId)).size
  const percentages = submitted
    .filter((attempt) => attempt.maxMarks > 0)
    .map((attempt) => (attempt.score / attempt.maxMarks) * 100)
  const avgPercent =
    percentages.length > 0
      ? +(percentages.reduce((sum, value) => sum + value, 0) / percentages.length).toFixed(2)
      : null

  const profile = record.profileJson as Record<string, unknown>
  const sections = Array.isArray(profile.sections)
    ? (profile.sections as Array<Record<string, unknown>>)
    : []
  const papers = await db.examPaper.count({ where: { examYear: parsed.examYear } })

  const archiveJson = {
    profile: {
      code: record.code,
      version: record.version,
      name: profile.name ?? record.code,
      family: record.family,
      status: record.status,
      examYear: record.examYear,
      session: record.session,
      publishedAt: record.publishedAt,
      effectiveFrom: record.effectiveFrom,
      effectiveTo: record.effectiveTo,
      supersedes: record.supersedes,
      durationMinutes: profile.durationMinutes ?? null,
      totalQuestions: profile.totalQuestions ?? null,
      totalMarks: profile.totalMarks ?? null,
      questionTypes: profile.questionTypes ?? [],
      sections: sections.map((section) => ({
        id: section.id,
        name: section.name,
        marks: section.marks,
        questionCount: section.questionCount ?? null,
      })),
    },
    usage: {
      attempts: attempts.length,
      submitted: submitted.length,
      distinctCandidates,
      avgPercent,
    },
  }
  const checksum = createHash('sha256').update(canonicalJson(archiveJson)).digest('hex')

  const row = await db.examinationArchive.upsert({
    where: {
      profileCode_profileVersion: {
        profileCode: parsed.profileCode,
        profileVersion: parsed.profileVersion,
      },
    },
    create: {
      family: parsed.family,
      examYear: parsed.examYear,
      profileCode: parsed.profileCode,
      profileVersion: parsed.profileVersion,
      archiveJson,
      paperCount: papers,
      attemptCount: attempts.length,
      checksum,
      archivedById: actor.id,
    },
    update: {
      archiveJson,
      paperCount: papers,
      attemptCount: attempts.length,
      checksum,
      archivedById: actor.id,
    },
  })

  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.archive',
    entityType: 'ExaminationArchive',
    entityId: row.id,
    payload: {
      profileCode: parsed.profileCode,
      profileVersion: parsed.profileVersion,
      attemptCount: attempts.length,
      refreshed: Boolean(existing),
    },
  })
  return { id: row.id, attemptCount: attempts.length }
}

export async function listExaminationArchive(filter: {
  family?: string
  examYear?: number
  limit?: number
}) {
  const where: Record<string, unknown> = {}
  if (filter.family) where.family = filter.family
  if (filter.examYear) where.examYear = filter.examYear
  return db.examinationArchive.findMany({
    where,
    orderBy: { archivedAt: 'desc' },
    take: Math.min(filter.limit ?? 100, 500),
  })
}

export async function getExaminationArchiveEntry(id: string) {
  const row = await db.examinationArchive.findUnique({ where: { id } })
  if (!row) {
    throw new MaintenanceError(404, 'ARCHIVE_NOT_FOUND', 'Archive entry not found')
  }
  return row
}

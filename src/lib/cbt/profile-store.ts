/**
 * Persistence layer for examination profiles (Prompt 4 / doc 07 §4).
 *
 * The TypeScript profiles in `src/lib/exam/profiles` remain the seed source.
 * This module mirrors them into `ExamProfileRecord` rows so profiles become
 * versioned, auditable database configuration instead of deploy-time code.
 *
 * Immutability contract (mirrors ExamProfileRegistry):
 * - `draft` rows may be replaced when the underlying seed changes;
 * - `published` / `retired` rows are immutable — a drifted seed is a hard
 *   error, because historical attempts reference `code + version` and their
 *   results must remain explainable;
 * - status moves forward only: draft -> published -> retired.
 */

import { createHash } from 'node:crypto'
import { db } from '@/lib/db'
import { assertValidExamProfile } from '@/lib/exam/validate'
import {
  deepFreeze,
  cloneExamProfile,
  compareVersions,
} from '@/lib/exam/blueprint'
import type { ExamFamily, ExamProfile } from '@/lib/exam/types'
import { recordExamAudit } from './audit'

export interface ProfileRecordRow {
  id: string
  code: string
  version: string
  family: string
  status: string
  subjectCode: string | null
  examYear: number
  session: string | null
  publishedAt: Date | null
  effectiveFrom: Date | null
  effectiveTo: Date | null
  supersedes: string | null
  profileJson: unknown
  checksum: string
  source: string
  createdById: string | null
  createdAt: Date
  updatedAt: Date
}

export type ExamProfileStatus = 'draft' | 'published' | 'retired'

/**
 * True when an examination attempt (or any published paper) already references
 * this profile version. Referenced versions are immutable even while still in
 * draft: their attempts must remain explainable (Prompt 5).
 */
export type ProfileReferenceChecker = (
  code: string,
  version: string,
) => Promise<boolean>

export async function isProfileReferenced(
  code: string,
  version: string,
): Promise<boolean> {
  const attempt = await db.examAttempt.findFirst({
    where: { profileCode: code, profileVersion: version },
    select: { id: true },
  })
  return attempt !== null
}

export class ExamProfileStoreError extends Error {
  readonly code: string
  readonly version: string

  constructor(code: string, version: string, message: string) {
    super(message)
    this.name = 'ExamProfileStoreError'
    this.code = code
    this.version = version
  }
}

// ---------------------------------------------------------------------------
// Pure mapping helpers (unit-testable without a database)
// ---------------------------------------------------------------------------

/**
 * Canonical JSON: stable key order via lexicographic sort so the same
 * logical profile always produces the same checksum regardless of how the
 * object literal was authored.
 */
export function canonicalProfileJson(profile: ExamProfile): string {
  const sortValue = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sortValue)
    if (value !== null && typeof value === 'object') {
      const sorted: Record<string, unknown> = {}
      for (const key of Object.keys(value as Record<string, unknown>).sort()) {
        sorted[key] = sortValue((value as Record<string, unknown>)[key])
      }
      return sorted
    }
    return value
  }
  return JSON.stringify(sortValue(cloneExamProfile(profile)))
}

export function profileChecksum(profile: ExamProfile): string {
  return createHash('sha256')
    .update(canonicalProfileJson(profile))
    .digest('hex')
}

function parseOptionalDate(value: string | null): Date | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** Maps a validated profile to the columns of an ExamProfileRecord. */
export function profileToRecordColumns(profile: ExamProfile) {
  return {
    code: profile.code,
    version: profile.version,
    family: profile.family,
    status: profile.status,
    subjectCode: profile.subjectCode,
    examYear: profile.examYear,
    session: profile.session,
    publishedAt: parseOptionalDate(profile.publishedAt),
    effectiveFrom: parseOptionalDate(profile.effectiveFrom),
    effectiveTo: parseOptionalDate(profile.effectiveTo),
    supersedes: profile.supersedes,
    profileJson: JSON.parse(canonicalProfileJson(profile)) as object,
    checksum: profileChecksum(profile),
  }
}

/**
 * Rebuilds a frozen ExamProfile from a stored row.
 *
 * Defense in depth: the stored `profileJson` is re-validated AND its canonical
 * checksum is recomputed and compared with the stored `checksum` column. A
 * row whose JSON was edited out-of-band fails with CHECKSUM_MISMATCH instead
 * of silently governing an examination.
 */
export function recordToProfile(row: ProfileRecordRow): ExamProfile {
  let profile: ExamProfile
  try {
    profile = assertValidExamProfile(row.profileJson)
  } catch (error) {
    throw new ExamProfileStoreError(
      row.code,
      row.version,
      `Stored profile ${row.code}@${row.version} failed validation: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
  }
  const recomputed = createHash('sha256')
    .update(canonicalProfileJson(profile))
    .digest('hex')
  if (recomputed !== row.checksum) {
    throw new ExamProfileStoreError(
      row.code,
      row.version,
      `Checksum mismatch for ${row.code}@${row.version}: stored profile was modified without its checksum`,
    )
  }
  return deepFreeze(profile)
}

// ---------------------------------------------------------------------------
// Sync: TypeScript seed profiles -> ExamProfileRecord rows
// ---------------------------------------------------------------------------

export interface SyncExamProfilesOptions {
  actorId?: string
  /** Skip draft-replace audit noise when the row already matches. */
  clientIp?: string
  /**
   * Injectable reference checker (defaults to the ExamAttempt lookup) so the
   * immutability semantics can be unit-tested without a database.
   */
  isReferenced?: ProfileReferenceChecker
}

export interface SyncResult {
  created: string[]
  updatedDrafts: string[]
  unchanged: string[]
  immutableDrift: string[]
}

/**
 * Idempotently mirrors the in-code profiles into the database.
 *
 * - New `code@version` combinations are inserted at their seed status.
 * - Existing `draft` rows are replaced when the checksum changes.
 * - `published`/`retired` rows must match the seed checksum exactly; a drift
 *   is recorded in the result (and audited) instead of being overwritten.
 */
export async function syncExamProfiles(
  profiles: readonly ExamProfile[],
  options: SyncExamProfilesOptions = {},
): Promise<SyncResult> {
  const actorId = options.actorId ?? 'system'
  const isReferenced = options.isReferenced ?? isProfileReferenced
  const result: SyncResult = {
    created: [],
    updatedDrafts: [],
    unchanged: [],
    immutableDrift: [],
  }

  for (const profile of profiles) {
    // Re-validate on the way in: the DB must never hold a broken profile.
    assertValidExamProfile(profile)
    const columns = profileToRecordColumns(profile)
    const existing = await db.examProfileRecord.findUnique({
      where: { code_version: { code: profile.code, version: profile.version } },
    })

    // A stored row whose JSON no longer matches its own checksum was edited
    // out-of-band. Treat it as corruption: never launder it as "unchanged".
    if (existing) {
      try {
        recordToProfile(existing)
      } catch (error) {
        if (existing.status === 'draft') {
          // Drafts can be repaired from the authoritative seed — unless an
          // attempt already references this version; then it is immutable.
          if (await isReferenced(profile.code, profile.version)) {
            await recordExamAudit({
              actorId,
              action: 'profile.referenced-immutable',
              entityType: 'ExamProfileRecord',
              entityId: existing.id,
              payload: {
                code: profile.code,
                version: profile.version,
                reason: 'referenced by an examination attempt; draft cannot be replaced',
              },
              clientIp: options.clientIp,
            })
            result.immutableDrift.push(`${profile.code}@${profile.version}`)
            continue
          }
          await db.examProfileRecord.update({
            where: { id: existing.id },
            data: { ...columns, source: 'seed', createdById: actorId },
          })
          await recordExamAudit({
            actorId,
            action: 'profile.draft-repair',
            entityType: 'ExamProfileRecord',
            entityId: existing.id,
            payload: {
              code: profile.code,
              version: profile.version,
              reason: 'checksum mismatch repaired from seed',
            },
            clientIp: options.clientIp,
          })
          result.updatedDrafts.push(`${profile.code}@${profile.version}`)
          continue
        }
        await recordExamAudit({
          actorId,
          action: 'profile.immutable-drift',
          entityType: 'ExamProfileRecord',
          entityId: existing.id,
          payload: {
            code: profile.code,
            version: profile.version,
            storedChecksum: existing.checksum,
            seedChecksum: columns.checksum,
            reason: error instanceof Error ? error.message : String(error),
          },
          clientIp: options.clientIp,
        })
        result.immutableDrift.push(`${profile.code}@${profile.version}`)
        continue
      }
    }

    if (!existing) {
      const row = await db.examProfileRecord.create({
        data: { ...columns, source: 'seed', createdById: actorId },
      })
      await recordExamAudit({
        actorId,
        action: `profile.${profile.status === 'published' ? 'publish' : 'register'}`,
        entityType: 'ExamProfileRecord',
        entityId: row.id,
        payload: { code: profile.code, version: profile.version, checksum: row.checksum },
        clientIp: options.clientIp,
      })
      result.created.push(`${profile.code}@${profile.version}`)
      continue
    }

    if (existing.checksum !== columns.checksum) {
      if (existing.status === 'draft') {
        // Referenced drafts are as immutable as published rows: attempts
        // already explain their results against this exact configuration.
        if (await isReferenced(profile.code, profile.version)) {
          await recordExamAudit({
            actorId,
            action: 'profile.referenced-immutable',
            entityType: 'ExamProfileRecord',
            entityId: existing.id,
            payload: {
              code: profile.code,
              version: profile.version,
              storedChecksum: existing.checksum,
              seedChecksum: columns.checksum,
              reason: 'referenced by an examination attempt; draft cannot be replaced',
            },
            clientIp: options.clientIp,
          })
          result.immutableDrift.push(`${profile.code}@${profile.version}`)
          continue
        }
        await db.examProfileRecord.update({
          where: { id: existing.id },
          data: { ...columns, source: 'seed', createdById: actorId },
        })
        await recordExamAudit({
          actorId,
          action: 'profile.draft-update',
          entityType: 'ExamProfileRecord',
          entityId: existing.id,
          payload: {
            code: profile.code,
            version: profile.version,
            previousChecksum: existing.checksum,
            checksum: columns.checksum,
          },
          clientIp: options.clientIp,
        })
        result.updatedDrafts.push(`${profile.code}@${profile.version}`)
        continue
      }
      // Immutable drift: keep the stored row, surface the mismatch.
      await recordExamAudit({
        actorId,
        action: 'profile.immutable-drift',
        entityType: 'ExamProfileRecord',
        entityId: existing.id,
        payload: {
          code: profile.code,
          version: profile.version,
          storedChecksum: existing.checksum,
          seedChecksum: columns.checksum,
        },
        clientIp: options.clientIp,
      })
      result.immutableDrift.push(`${profile.code}@${profile.version}`)
      continue
    }

    result.unchanged.push(`${profile.code}@${profile.version}`)
  }

  return result
}

// ---------------------------------------------------------------------------
// Lifecycle transitions
// ---------------------------------------------------------------------------

const ALLOWED_TRANSITIONS: Record<ExamProfileStatus, ExamProfileStatus[]> = {
  draft: ['published'],
  published: ['retired'],
  retired: [],
}

export async function setProfileStatus(
  code: string,
  version: string,
  next: ExamProfileStatus,
  actor: { id: string; role?: string } = { id: 'system' },
): Promise<ProfileRecordRow> {
  const existing = await db.examProfileRecord.findUnique({
    where: { code_version: { code, version } },
  })
  if (!existing) {
    throw new ExamProfileStoreError(code, version, 'Profile not found')
  }
  const current = existing.status as ExamProfileStatus
  if (current === next) return existing
  if (!ALLOWED_TRANSITIONS[current]?.includes(next)) {
    throw new ExamProfileStoreError(
      code,
      version,
      `Illegal status transition ${current} -> ${next}`,
    )
  }

  const row = await db.examProfileRecord.update({
    where: { id: existing.id },
    data: {
      status: next,
      publishedAt:
        next === 'published' ? new Date() : existing.publishedAt,
    },
  })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: `profile.${next === 'published' ? 'publish' : 'retire'}`,
    entityType: 'ExamProfileRecord',
    entityId: row.id,
    payload: { code, version, from: current, to: next },
  })
  return row
}

// ---------------------------------------------------------------------------
// DB-backed registry (same resolution semantics as ExamProfileRegistry)
// ---------------------------------------------------------------------------

function newestFirst(a: ProfileRecordRow, b: ProfileRecordRow): number {
  const byVersion = compareVersions(b.version, a.version)
  if (byVersion !== 0) return byVersion
  const rank = (row: ProfileRecordRow) =>
    (row.publishedAt ?? row.effectiveFrom ?? row.createdAt).getTime()
  return rank(b) - rank(a)
}

function withinWindow(row: ProfileRecordRow, timestamp: number): boolean {
  if (row.effectiveFrom) {
    const from = row.effectiveFrom.getTime()
    if (!Number.isNaN(from) && timestamp < from) return false
  }
  if (row.effectiveTo) {
    const to = row.effectiveTo.getTime()
    if (!Number.isNaN(to) && timestamp >= to) return false
  }
  return true
}

export interface DbResolveOptions {
  at?: Date | string
  includeDraft?: boolean
  includeRetired?: boolean
}

export class DbExamProfileRegistry {
  /**
   * Resolves the effective profile for a code straight from stored records:
   * newest version within the effective window, published only by default —
   * the exact semantics of ExamProfileRegistry.resolve.
   */
  async resolve(
    code: string,
    options: DbResolveOptions = {},
  ): Promise<ExamProfile | null> {
    const at =
      options.at === undefined
        ? new Date()
        : options.at instanceof Date
          ? options.at
          : new Date(options.at)
    if (Number.isNaN(at.getTime())) {
      throw new Error(`Invalid resolution date: ${String(options.at)}`)
    }
    const rows = await db.examProfileRecord.findMany({ where: { code } })
    const candidates = rows
      .filter((row) => {
        if (row.status === 'draft' && !options.includeDraft) return false
        if (row.status === 'retired' && !options.includeRetired) return false
        return withinWindow(row, at.getTime())
      })
      .sort(newestFirst)
    return candidates.length ? recordToProfile(candidates[0]) : null
  }

  async get(code: string, version?: string): Promise<ExamProfile | null> {
    const row = version
      ? await db.examProfileRecord.findUnique({
          where: { code_version: { code, version } },
        })
      : (await db.examProfileRecord.findMany({ where: { code } })).sort(newestFirst)[0]
    return row ? recordToProfile(row) : null
  }

  async versions(code: string): Promise<ExamProfile[]> {
    const rows = await db.examProfileRecord.findMany({ where: { code } })
    return rows
      .sort(newestFirst)
      .map((row) => recordToProfile(row))
  }

  async listByFamily(family: ExamFamily): Promise<ExamProfile[]> {
    const rows = await db.examProfileRecord.findMany({
      where: { family },
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
    })
    return rows.map((row) => recordToProfile(row))
  }
}

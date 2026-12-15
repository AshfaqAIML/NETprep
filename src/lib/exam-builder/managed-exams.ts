/**
 * Managed examination service (Prompt 14 — advanced examination builder).
 *
 * Administrative lifecycle: draft -> publish (freezes the blueprint) ->
 * archive, with scheduling windows, registration windows, attempt limits,
 * visibility, result-release configuration and a preview mode that assembles
 * a real paper from a seed without persisting anything.
 *
 * Security model (prompt §"Examination security"):
 * - `blueprintJson` is editable only while the exam is a draft;
 * - publishing copies it verbatim into `snapshotJson` and captures the base
 *   profile version + checksum;
 * - every delivery path (catalogue detail, allocation, attempts) reads the
 *   SNAPSHOT only — later draft edits or base-profile changes can never
 *   modify an examination already assigned to candidates.
 */

import type { ExamDefinition as ExamDefinitionRow } from '@prisma/client'
import { db } from '@/lib/db'
import { getDefaultExamRegistry } from '../exam/profiles'
import type { ExamProfile } from '../exam/types'
import { profileChecksum } from '../cbt/profile-store'
import { recordExamAudit } from '../cbt/audit'
import { QbankAdminError } from '../qbank/admin-auth'
import {
  MANAGED_EXAM_MODE_LABELS,
  blueprintTotals,
  examCodeSuffix,
  parseBlueprint,
  slugifyTitle,
  validateBlueprint,
  type BlueprintIssue,
  type ExamBlueprint,
  type ManagedExamMode,
} from './blueprint'
import {
  allocateManagedExam,
  blueprintRequirements,
  type BlueprintRequirementReport,
} from './allocation'
import { deriveProfileForManagedExam } from './derived-profile'
import { resultReleaseState } from './release-policy'

export { MANAGED_EXAM_MODE_LABELS }

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type ExamDeliveryControls = {
  visibility?: 'public' | 'link' | 'staff'
  availabilityStart?: string | null
  availabilityEnd?: string | null
  registrationRequired?: boolean
  registrationStart?: string | null
  registrationEnd?: string | null
  attemptLimit?: number | null
  resultRelease?: 'auto' | 'manual' | 'scheduled'
  resultReleaseAt?: string | null
}

export interface CreateManagedExamInput {
  title: string
  description?: string
  mode?: ManagedExamMode
  blueprint: ExamBlueprint
  controls?: ExamDeliveryControls
}

export interface UpdateManagedExamInput {
  title?: string
  description?: string
  blueprint?: ExamBlueprint
  controls?: ExamDeliveryControls
}

export type ExamLifecycleStatus = 'draft' | 'published' | 'scheduled' | 'archived'
export type ExamAvailabilityState = 'open' | 'upcoming' | 'closed' | 'hidden'

export interface ManagedExamStats {
  attempts: number
  submittedAttempts: number
  averageScore: number | null
  registrations: number
}

export interface ManagedExamSummary extends ManagedExamStats {
  id: string
  code: string
  title: string
  description: string
  mode: ManagedExamMode
  modeLabel: string
  family: string
  baseProfileCode: string
  status: ExamLifecycleStatus
  visibility: string
  availabilityStart: string | null
  availabilityEnd: string | null
  registrationRequired: boolean
  registrationStart: string | null
  registrationEnd: string | null
  attemptLimit: number | null
  resultRelease: string
  resultReleaseAt: string | null
  resultsReleasedAt: string | null
  totalQuestions: number
  totalMarks: number
  durationMinutes: number
  blueprintVersion: number
  createdAt: string
  publishedAt: string | null
  archivedAt: string | null
}

// ---------------------------------------------------------------------------
// Errors + guards
// ---------------------------------------------------------------------------

function adminError(status: number, code: string, message: string): QbankAdminError {
  return new QbankAdminError(status, code, message)
}

function requirePublishedBaseProfile(code: string): ExamProfile {
  const profile = getDefaultExamRegistry().get(code)
  if (!profile) {
    throw adminError(422, 'BASE_PROFILE_UNKNOWN', `Base profile ${code} does not exist`)
  }
  if (profile.status !== 'published') {
    throw adminError(422, 'BASE_PROFILE_NOT_PUBLISHED', `Base profile ${code} is not published`)
  }
  return profile
}

function parseDate(value: string | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw adminError(400, 'INVALID_DATE', `${value} is not a valid date`)
  }
  return date
}

function loadExamRow(id: string): Promise<ExamDefinitionRow | null> {
  return db.examDefinition.findUnique({ where: { id } })
}

// ---------------------------------------------------------------------------
// Blueprint loading
// ---------------------------------------------------------------------------

export function draftBlueprint(row: ExamDefinitionRow): ExamBlueprint {
  try {
    return parseBlueprint(row.blueprintJson)
  } catch (error) {
    throw adminError(
      500,
      'BLUEPRINT_CORRUPT',
      `Stored blueprint for ${row.code} failed validation: ${(error as Error).message}`,
    )
  }
}

/** The blueprint attempts are built from: the frozen snapshot, never the draft. */
export function frozenBlueprint(row: ExamDefinitionRow): ExamBlueprint | null {
  if (!row.snapshotJson) return null
  try {
    return parseBlueprint(row.snapshotJson)
  } catch (error) {
    throw adminError(
      500,
      'SNAPSHOT_CORRUPT',
      `Stored snapshot for ${row.code} failed validation: ${(error as Error).message}`,
    )
  }
}

function requireFrozenBlueprint(row: ExamDefinitionRow): ExamBlueprint {
  const snapshot = frozenBlueprint(row)
  if (!snapshot) {
    throw adminError(409, 'NOT_PUBLISHED', `Examination ${row.code} has no frozen snapshot`)
  }
  return snapshot
}

/**
 * Derive the delivery profile for one blueprint of this exam row. `next`
 * selects the version the profile will carry after the pending publish
 * (versions start at 1 and increment on every publish).
 */
function derivedProfileFor(
  row: ExamDefinitionRow,
  blueprint: ExamBlueprint,
  base: ExamProfile,
  next: boolean,
): ExamProfile {
  return deriveProfileForManagedExam({
    code: row.code,
    title: row.title,
    blueprintVersion: row.blueprintVersion + (next ? 1 : 0),
    blueprint,
    base,
  })
}

// ---------------------------------------------------------------------------
// Create / update
// ---------------------------------------------------------------------------

function assertBlueprintUsable(blueprint: ExamBlueprint, mode: ManagedExamMode): void {
  let issues: BlueprintIssue[]
  try {
    const parsed = parseBlueprint(JSON.stringify(blueprint))
    issues = validateBlueprint({ ...parsed, mode })
  } catch (error) {
    // Zod + semantic failures arrive as plain Errors from parseBlueprint.
    throw adminError(422, 'BLUEPRINT_INVALID', (error as Error).message)
  }
  if (issues.length > 0) {
    throw adminError(
      422,
      'BLUEPRINT_INVALID',
      issues.map((issue) => `${issue.path}: ${issue.message}`).join('; '),
    )
  }
  requirePublishedBaseProfile(blueprint.baseProfileCode)
}

async function uniqueCode(title: string): Promise<string> {
  const slug = slugifyTitle(title)
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = examCodeSuffix(
      (Date.now() ^ (Math.floor(Math.random() * 0xffff) << 8)) + attempt * 7919,
    )
    const code = `MX-${slug}-${suffix}`
    const existing = await db.examDefinition.findUnique({ where: { code }, select: { id: true } })
    if (!existing) return code
  }
  throw adminError(500, 'CODE_GENERATION_FAILED', 'Could not derive a unique exam code')
}

function controlData(controls: ExamDeliveryControls | undefined) {
  const data: Record<string, unknown> = {}
  if (!controls) return data
  if (controls.visibility !== undefined) {
    if (!['public', 'link', 'staff'].includes(controls.visibility)) {
      throw adminError(400, 'INVALID_VISIBILITY', 'Visibility must be public, link or staff')
    }
    data.visibility = controls.visibility
  }
  if (controls.availabilityStart !== undefined) data.availabilityStart = parseDate(controls.availabilityStart)
  if (controls.availabilityEnd !== undefined) data.availabilityEnd = parseDate(controls.availabilityEnd)
  if (controls.registrationStart !== undefined) data.registrationStart = parseDate(controls.registrationStart)
  if (controls.registrationEnd !== undefined) data.registrationEnd = parseDate(controls.registrationEnd)
  if (controls.registrationRequired !== undefined) data.registrationRequired = controls.registrationRequired
  if (controls.attemptLimit !== undefined) {
    if (controls.attemptLimit !== null && (controls.attemptLimit < 1 || controls.attemptLimit > 50)) {
      throw adminError(400, 'INVALID_ATTEMPT_LIMIT', 'Attempt limit must be between 1 and 50 (or unlimited)')
    }
    data.attemptLimit = controls.attemptLimit
  }
  if (controls.resultRelease !== undefined) {
    if (!['auto', 'manual', 'scheduled'].includes(controls.resultRelease)) {
      throw adminError(400, 'INVALID_RESULT_RELEASE', 'Result release must be auto, manual or scheduled')
    }
    data.resultRelease = controls.resultRelease
  }
  if (controls.resultReleaseAt !== undefined) data.resultReleaseAt = parseDate(controls.resultReleaseAt)
  return data
}

export async function createManagedExam(
  actor: { userId: string; email: string; role: string },
  input: CreateManagedExamInput,
): Promise<ManagedExamSummary> {
  const title = input.title.trim()
  if (title.length < 3 || title.length > 120) {
    throw adminError(400, 'INVALID_TITLE', 'Title must be 3-120 characters')
  }
  const mode: ManagedExamMode = input.mode ?? input.blueprint.mode
  assertBlueprintUsable(input.blueprint, mode)
  const base = requirePublishedBaseProfile(input.blueprint.baseProfileCode)
  const totals = blueprintTotals(input.blueprint)
  const duration = input.blueprint.durationMinutes ?? base.durationMinutes
  const code = await uniqueCode(title)

  const row = await db.examDefinition.create({
    data: {
      code,
      title,
      description: input.description?.trim() ?? '',
      mode,
      baseProfileCode: input.blueprint.baseProfileCode,
      family: base.family,
      status: 'draft',
      blueprintJson: JSON.stringify({ ...input.blueprint, mode }),
      instructions: JSON.stringify(input.blueprint.instructions),
      totalQuestions: totals.totalQuestions,
      totalMarks: totals.totalMarks,
      durationMinutes: duration,
      createdById: actor.userId,
      createdByEmail: actor.email,
      ...controlData(input.controls),
    },
  })

  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'managed_exam.create',
    entityType: 'ExamDefinition',
    entityId: row.id,
    payload: { code, title, mode, totalQuestions: totals.totalQuestions, totalMarks: totals.totalMarks },
  })

  return summaryForRow(row, emptyStats())
}

function emptyStats(): ManagedExamStats {
  return { attempts: 0, submittedAttempts: 0, averageScore: null, registrations: 0 }
}

export async function updateManagedExam(
  actor: { userId: string; email: string; role: string },
  id: string,
  input: UpdateManagedExamInput,
): Promise<ManagedExamSummary> {
  const row = await loadExamRow(id)
  if (!row) throw adminError(404, 'EXAM_NOT_FOUND', 'Examination not found')
  if (row.status === 'archived') {
    throw adminError(409, 'ARCHIVED', 'Archived examinations are immutable')
  }

  const data: Record<string, unknown> = { ...controlData(input.controls) }
  const blueprintChanged = input.blueprint !== undefined
  const titleChanged = input.title !== undefined || input.description !== undefined

  if (row.status !== 'draft' && (blueprintChanged || titleChanged)) {
    // The prompt is explicit: once published, the configuration is protected.
    throw adminError(
      409,
      'PROTECTED',
      'The blueprint of a published examination is protected; archive and rebuild instead',
    )
  }

  if (input.title !== undefined) {
    const title = input.title.trim()
    if (title.length < 3 || title.length > 120) {
      throw adminError(400, 'INVALID_TITLE', 'Title must be 3-120 characters')
    }
    data.title = title
  }
  if (input.description !== undefined) data.description = input.description.trim()

  if (blueprintChanged) {
    const blueprint = input.blueprint as ExamBlueprint
    assertBlueprintUsable(blueprint, blueprint.mode)
    const base = requirePublishedBaseProfile(blueprint.baseProfileCode)
    const totals = blueprintTotals(blueprint)
    data.blueprintJson = JSON.stringify(blueprint)
    data.mode = blueprint.mode
    data.family = base.family
    data.baseProfileCode = blueprint.baseProfileCode
    data.instructions = JSON.stringify(blueprint.instructions)
    data.totalQuestions = totals.totalQuestions
    data.totalMarks = totals.totalMarks
    data.durationMinutes = blueprint.durationMinutes ?? base.durationMinutes
  }

  const updated = await db.examDefinition.update({ where: { id }, data })

  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'managed_exam.update',
    entityType: 'ExamDefinition',
    entityId: row.id,
    payload: {
      code: row.code,
      fields: Object.keys(data),
      published: row.status !== 'draft',
    },
  })

  return summaryForRow(updated, await statsForRow(row.id, row.code))
}

// ---------------------------------------------------------------------------
// Publish / archive / release
// ---------------------------------------------------------------------------

export async function publishManagedExam(
  actor: { userId: string; email: string; role: string },
  id: string,
  now: Date = new Date(),
): Promise<ManagedExamSummary> {
  const row = await loadExamRow(id)
  if (!row) throw adminError(404, 'EXAM_NOT_FOUND', 'Examination not found')
  if (row.status !== 'draft') {
    throw adminError(409, 'NOT_DRAFT', `Only draft examinations can be published (${row.code} is ${row.status})`)
  }

  const blueprint = draftBlueprint(row)
  const base = requirePublishedBaseProfile(blueprint.baseProfileCode)

  if (row.resultRelease === 'scheduled' && !row.resultReleaseAt) {
    throw adminError(422, 'RESULT_RELEASE_DATE_REQUIRED', 'Scheduled result release needs a release date')
  }

  // Content gate: the pool must satisfy the blueprint today.
  const derived = derivedProfileFor(row, blueprint, base, true)
  const { loadCbtQuestionPool } = await import('../cbt/question-pool')
  const pool = await loadCbtQuestionPool(derived)
  const report = blueprintRequirements(blueprint, pool)
  if (!report.available) {
    throw adminError(
      422,
      'CONTENT_UNAVAILABLE',
      `The pool cannot satisfy this blueprint: ${report.requirements
        .filter((line) => line.available < line.required)
        .map((line) => `${line.label} (${line.available}/${line.required})`)
        .join(', ')}`,
    )
  }

  // Assembly gate: a real allocation + paper must build from the current pool.
  const stableSeed = blueprint.randomization.perAttemptSeed
    ? 0
    : (blueprint.randomization.seed ?? 0)
  try {
    const { buildCbtPaperFromAssignments } = await import('../cbt/paper-builder')
    const allocation = allocateManagedExam(blueprint, pool, stableSeed)
    buildCbtPaperFromAssignments(derived, allocation.assignments, {
      paperId: `preview-${row.code}`,
      generatedAt: now.toISOString(),
    })
  } catch (error) {
    throw adminError(
      422,
      'ASSEMBLY_FAILED',
      `The blueprint does not assemble into a valid paper: ${(error as Error).message}`,
    )
  }

  const availabilityStart = row.availabilityStart
  const status = availabilityStart && availabilityStart > now ? 'scheduled' : 'published'

  const updated = await db.examDefinition.update({
    where: { id },
    data: {
      status,
      snapshotJson: JSON.stringify(blueprint),
      baseProfileVersion: base.version,
      baseProfileChecksum: profileChecksum(base),
      publishedAt: now,
      blueprintVersion: { increment: 1 },
    },
  })

  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'managed_exam.publish',
    entityType: 'ExamDefinition',
    entityId: row.id,
    payload: {
      code: row.code,
      status,
      baseProfileVersion: base.version,
      baseProfileChecksum: profileChecksum(base),
      totalQuestions: updated.totalQuestions,
      totalMarks: updated.totalMarks,
    },
  })

  return summaryForRow(updated, await statsForRow(row.id, row.code))
}

export async function unpublishManagedExam(
  actor: { userId: string; email: string; role: string },
  id: string,
): Promise<ManagedExamSummary> {
  const row = await loadExamRow(id)
  if (!row) throw adminError(404, 'EXAM_NOT_FOUND', 'Examination not found')
  if (row.status !== 'published' && row.status !== 'scheduled') {
    throw adminError(409, 'NOT_PUBLISHED', `${row.code} is ${row.status}; nothing to unpublish`)
  }
  const attempts = await db.examAttempt.count({ where: { examDefinitionId: row.id } })
  if (attempts > 0) {
    throw adminError(
      409,
      'ATTEMPTS_EXIST',
      `${row.code} already has ${attempts} attempt(s); published examinations with candidates cannot be unpublished — archive instead`,
    )
  }
  const updated = await db.examDefinition.update({
    where: { id },
    data: { status: 'draft', snapshotJson: null, publishedAt: null, resultsReleasedAt: null },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'managed_exam.unpublish',
    entityType: 'ExamDefinition',
    entityId: row.id,
    payload: { code: row.code },
  })
  return summaryForRow(updated, emptyStats())
}

export async function archiveManagedExam(
  actor: { userId: string; email: string; role: string },
  id: string,
  now: Date = new Date(),
): Promise<ManagedExamSummary> {
  const row = await loadExamRow(id)
  if (!row) throw adminError(404, 'EXAM_NOT_FOUND', 'Examination not found')
  if (row.status === 'archived') {
    throw adminError(409, 'ALREADY_ARCHIVED', `${row.code} is already archived`)
  }
  const updated = await db.examDefinition.update({
    where: { id },
    data: { status: 'archived', archivedAt: now },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'managed_exam.archive',
    entityType: 'ExamDefinition',
    entityId: row.id,
    payload: { code: row.code, previousStatus: row.status },
  })
  return summaryForRow(updated, await statsForRow(row.id, row.code))
}

export async function releaseManagedExamResults(
  actor: { userId: string; email: string; role: string },
  id: string,
  now: Date = new Date(),
): Promise<ManagedExamSummary> {
  const row = await loadExamRow(id)
  if (!row) throw adminError(404, 'EXAM_NOT_FOUND', 'Examination not found')
  if (row.status !== 'published' && row.status !== 'scheduled') {
    throw adminError(409, 'NOT_PUBLISHED', `${row.code} is not a live examination`)
  }
  if (row.resultRelease !== 'manual' && row.resultRelease !== 'scheduled') {
    throw adminError(409, 'NOT_WITHHELD', `${row.code} releases results automatically`)
  }
  const updated = await db.examDefinition.update({
    where: { id },
    data: { resultsReleasedAt: now },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: actor.role,
    action: 'managed_exam.release_results',
    entityType: 'ExamDefinition',
    entityId: row.id,
    payload: { code: row.code, releasedAt: now.toISOString() },
  })
  return summaryForRow(updated, await statsForRow(row.id, row.code))
}

// ---------------------------------------------------------------------------
// Preview
// ---------------------------------------------------------------------------

export interface PreviewQuestion {
  deliveredId: string
  questionCode: string | null
  sectionCode: string
  responseType: string
  difficulty: string
  marks: number
  previewText: string
}

export interface ManagedExamPreview {
  code: string
  title: string
  status: ExamLifecycleStatus
  source: 'draft' | 'snapshot'
  mode: ManagedExamMode
  modeLabel: string
  seed: number
  perAttemptSeed: boolean
  questionOrder: string
  optionOrder: string
  totalQuestions: number
  totalMarks: number
  duplicateCount: number
  sections: Array<{
    id: string
    code: string
    name: string
    questionCount: number
    marks: number
    byType: Record<string, number>
    byDifficulty: Record<string, number>
  }>
  requirements: BlueprintRequirementReport['requirements']
  sampleQuestions: PreviewQuestion[]
  note: string
}

export async function previewManagedExam(
  id: string,
  seedOverride?: number,
  now: Date = new Date(),
): Promise<ManagedExamPreview> {
  const row = await loadExamRow(id)
  if (!row) throw adminError(404, 'EXAM_NOT_FOUND', 'Examination not found')

  const source: 'draft' | 'snapshot' = row.snapshotJson ? 'snapshot' : 'draft'
  const blueprint = source === 'snapshot' ? requireFrozenBlueprint(row) : draftBlueprint(row)
  const base = requirePublishedBaseProfile(blueprint.baseProfileCode)

  const derived = derivedProfileFor(row, blueprint, base, false)
  const { loadCbtQuestionPool } = await import('../cbt/question-pool')
  const pool = await loadCbtQuestionPool(derived)

  const seed =
    seedOverride !== undefined
      ? seedOverride >>> 0
      : blueprint.randomization.perAttemptSeed
        ? (Math.floor(Math.random() * 2 ** 31) >>> 0)
        : (blueprint.randomization.seed ?? 0)

  let preview: ManagedExamPreview
  try {
    const allocation = allocateManagedExam(blueprint, pool, seed)
    const { buildCbtPaperFromAssignments } = await import('../cbt/paper-builder')
    const built = buildCbtPaperFromAssignments(derived, allocation.assignments, {
      paperId: `preview-${row.code}-${seed}`,
      generatedAt: now.toISOString(),
    })
    const snapshot = built.snapshot
    preview = {
      code: row.code,
      title: row.title,
      status: row.status as ExamLifecycleStatus,
      source,
      mode: blueprint.mode,
      modeLabel: MANAGED_EXAM_MODE_LABELS[blueprint.mode],
      seed,
      perAttemptSeed: blueprint.randomization.perAttemptSeed,
      questionOrder: blueprint.randomization.questionOrder,
      optionOrder: blueprint.randomization.optionOrder,
      totalQuestions: snapshot.questions.length,
      totalMarks: snapshot.questions.reduce((sum, question) => sum + question.marks, 0),
      duplicateCount: allocation.duplicateCount,
      sections: allocation.sectionSummaries.map((section) => ({
        id: section.id,
        code: section.code,
        name: section.name,
        questionCount: section.questionCount,
        marks: section.marks,
        byType: section.byType,
        byDifficulty: section.byDifficulty,
      })),
      requirements: blueprintRequirements(blueprint, pool).requirements,
      sampleQuestions: snapshot.questions.slice(0, 12).map((question) => ({
        deliveredId: question.id,
        questionCode: allocation.records.find((r) => r.deliveredId === question.id)?.questionCode ?? null,
        sectionCode: question.sectionCode,
        responseType: question.responseType,
        difficulty: question.difficulty ?? 'unknown',
        marks: question.marks,
        previewText: question.questionText.replace(/\s+/g, ' ').slice(0, 160),
      })),
      note: source === 'snapshot'
        ? 'Preview assembles from the frozen snapshot — exactly what candidates receive for this seed.'
        : 'Preview assembles from the editable draft; publishing will freeze this blueprint.',
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'ManagedAllocationError') {
      const report = blueprintRequirements(blueprint, pool)
      return {
        code: row.code,
        title: row.title,
        status: row.status as ExamLifecycleStatus,
        source,
        mode: blueprint.mode,
        modeLabel: MANAGED_EXAM_MODE_LABELS[blueprint.mode],
        seed,
        perAttemptSeed: blueprint.randomization.perAttemptSeed,
        questionOrder: blueprint.randomization.questionOrder,
        optionOrder: blueprint.randomization.optionOrder,
        totalQuestions: 0,
        totalMarks: 0,
        duplicateCount: 0,
        sections: [],
        requirements: report.requirements,
        sampleQuestions: [],
        note: `Allocation failed: ${error.message}`,
      }
    }
    throw error
  }
  return preview
}

// ---------------------------------------------------------------------------
// Listings + stats
// ---------------------------------------------------------------------------

export function summaryForRow(row: ExamDefinitionRow, stats: ManagedExamStats): ManagedExamSummary {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    mode: row.mode as ManagedExamMode,
    modeLabel: MANAGED_EXAM_MODE_LABELS[row.mode as ManagedExamMode] ?? row.mode,
    family: row.family,
    baseProfileCode: row.baseProfileCode,
    status: row.status as ExamLifecycleStatus,
    visibility: row.visibility,
    availabilityStart: row.availabilityStart?.toISOString() ?? null,
    availabilityEnd: row.availabilityEnd?.toISOString() ?? null,
    registrationRequired: row.registrationRequired,
    registrationStart: row.registrationStart?.toISOString() ?? null,
    registrationEnd: row.registrationEnd?.toISOString() ?? null,
    attemptLimit: row.attemptLimit,
    resultRelease: row.resultRelease,
    resultReleaseAt: row.resultReleaseAt?.toISOString() ?? null,
    resultsReleasedAt: row.resultsReleasedAt?.toISOString() ?? null,
    totalQuestions: row.totalQuestions,
    totalMarks: row.totalMarks,
    durationMinutes: row.durationMinutes,
    blueprintVersion: row.blueprintVersion,
    createdAt: row.createdAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    ...stats,
  }
}

async function statsForRow(id: string, _code: string): Promise<ManagedExamStats> {
  const [attempts, registrations] = await Promise.all([
    db.examAttempt.findMany({
      where: { examDefinitionId: id },
      select: { status: true, score: true, maxMarks: true },
    }),
    db.examRegistration.count({ where: { examDefinitionId: id } }),
  ])
  const submitted = attempts.filter((attempt) => attempt.status === 'submitted')
  const averageScore =
    submitted.length === 0
      ? null
      : Math.round(
          (submitted.reduce((sum, attempt) => sum + attempt.score, 0) / submitted.length) * 100,
        ) / 100
  return {
    attempts: attempts.length,
    submittedAttempts: submitted.length,
    averageScore,
    registrations,
  }
}

export async function listManagedExams(): Promise<ManagedExamSummary[]> {
  const rows = await db.examDefinition.findMany({ orderBy: { createdAt: 'desc' } })
  const summaries: ManagedExamSummary[] = []
  for (const row of rows) {
    summaries.push(summaryForRow(row, await statsForRow(row.id, row.code)))
  }
  return summaries
}

export interface ManagedExamDetail extends ManagedExamSummary {
  blueprint: ExamBlueprint
  snapshot: ExamBlueprint | null
  baseProfileChecksum: string | null
  baseProfileVersion: string | null
  requirements: BlueprintRequirementReport['requirements']
  resultState: string
}

export async function getManagedExamDetail(id: string): Promise<ManagedExamDetail> {
  const row = await loadExamRow(id)
  if (!row) throw adminError(404, 'EXAM_NOT_FOUND', 'Examination not found')
  const blueprint = draftBlueprint(row)
  const snapshot = frozenBlueprint(row)
  const activeBlueprint = snapshot ?? blueprint
  const base = getDefaultExamRegistry().get(activeBlueprint.baseProfileCode)
  let requirements: BlueprintRequirementReport['requirements'] = []
  if (base) {
    const { loadCbtQuestionPool } = await import('../cbt/question-pool')
    const derived = derivedProfileFor(row, activeBlueprint, base, false)
    const pool = await loadCbtQuestionPool(derived)
    requirements = blueprintRequirements(activeBlueprint, pool).requirements
  }
  return {
    ...summaryForRow(row, await statsForRow(row.id, row.code)),
    blueprint,
    snapshot,
    baseProfileChecksum: row.baseProfileChecksum,
    baseProfileVersion: row.baseProfileVersion,
    requirements,
    resultState: resultReleaseState(row, new Date()).released ? 'released' : 'pending',
  }
}

// ---------------------------------------------------------------------------
// Builder catalog (form data)
// ---------------------------------------------------------------------------

export async function builderCatalog(): Promise<{
  profiles: Array<{
    code: string
    name: string
    shortName: string
    family: string
    version: string
    durationMinutes: number
    totalQuestions: number
    totalMarks: number
    questionTypes: string[]
    subjectName: string | null
  }>
  banks: Array<{ code: string; name: string; family: string }>
  syllabusUnits: Array<{ code: string; count: number }>
  topics: Array<{ id: string; name: string; unitName: string | null; count: number }>
  gateSections: Array<{ code: string; count: number }>
  pyqYears: number[]
  modes: Array<{ mode: ManagedExamMode; label: string }>
  strategies: Array<{ strategy: string; label: string }>
}> {
  const registry = getDefaultExamRegistry()
  const { EXAM_PROFILES } = await import('../exam/profiles')
  const profiles = EXAM_PROFILES.map((profile) => registry.get(profile.code, profile.version))
    .filter((profile): profile is ExamProfile => profile !== null)
    .filter((profile) => profile.status === 'published')
    .map((profile) => ({
      code: profile.code,
      name: profile.name,
      shortName: profile.shortName,
      family: profile.family,
      version: profile.version,
      durationMinutes: profile.durationMinutes,
      totalQuestions: profile.totalQuestions,
      totalMarks: profile.totalMarks,
      questionTypes: [...profile.questionTypes],
      subjectName: profile.subjectName,
    }))

  const [banks, unitRows, topicRows, gateRows, pyqRows] = await Promise.all([
    db.questionBank.findMany({
      where: { status: 'active' },
      select: { code: true, name: true, family: true },
      orderBy: { code: 'asc' },
    }),
    db.question.groupBy({
      by: ['syllabusUnit'],
      where: { status: 'published', syllabusUnit: { not: null } },
      _count: { _all: true },
    }),
    db.topic.findMany({
      select: {
        id: true,
        name: true,
        unit: { select: { name: true } },
        questions: { where: { status: 'published' }, select: { id: true } },
      },
      orderBy: { name: 'asc' },
    }),
    db.question.groupBy({
      by: ['gateSection'],
      where: { status: 'published', gateSection: { not: null } },
      _count: { _all: true },
    }),
    db.question.findMany({
      where: { status: 'published', isPYQ: true, pyqYear: { not: null } },
      select: { pyqYear: true },
      distinct: ['pyqYear'],
      orderBy: { pyqYear: 'desc' },
    }),
  ])

  return {
    profiles,
    banks,
    syllabusUnits: unitRows
      .filter((row) => row.syllabusUnit !== null)
      .map((row) => ({ code: row.syllabusUnit as string, count: row._count._all }))
      .sort((a, b) => a.code.localeCompare(b.code)),
    topics: topicRows
      .map((topic) => ({
        id: topic.id,
        name: topic.name,
        unitName: topic.unit?.name ?? null,
        count: topic.questions.length,
      }))
      .filter((topic) => topic.count > 0),
    gateSections: gateRows
      .filter((row) => row.gateSection !== null)
      .map((row) => ({ code: row.gateSection as string, count: row._count._all })),
    pyqYears: pyqRows.map((row) => row.pyqYear as number),
    modes: (Object.keys(MANAGED_EXAM_MODE_LABELS) as ManagedExamMode[]).map((mode) => ({
      mode,
      label: MANAGED_EXAM_MODE_LABELS[mode],
    })),
    strategies: [
      { strategy: 'bank', label: 'Existing question banks' },
      { strategy: 'syllabus_unit', label: 'Syllabus-based selection' },
      { strategy: 'topic', label: 'Topic-based selection' },
      { strategy: 'random', label: 'Randomized selection' },
      { strategy: 'pyq', label: 'PYQ questions' },
      { strategy: 'manual', label: 'Hand-picked questions' },
    ],
  }
}

// ---------------------------------------------------------------------------
// Availability + candidate summaries
// ---------------------------------------------------------------------------

export function availabilityState(row: ExamDefinitionRow, now: Date): ExamAvailabilityState {
  if (row.status === 'draft' || row.status === 'archived') return 'hidden'
  if (row.availabilityStart && now < row.availabilityStart) return 'upcoming'
  if (row.availabilityEnd && now > row.availabilityEnd) return 'closed'
  return 'open'
}

export function registrationWindowOpen(row: ExamDefinitionRow, now: Date): boolean {
  if (row.registrationStart && now < row.registrationStart) return false
  if (row.registrationEnd && now > row.registrationEnd) return false
  return true
}

export function registrationState(
  row: ExamDefinitionRow,
  userId: string,
  now: Date,
): { required: boolean; open: boolean; registered: boolean; start: string | null; end: string | null } {
  // `registered` is filled by the caller (needs a per-user query).
  return {
    required: row.registrationRequired,
    open: registrationWindowOpen(row, now),
    registered: false,
    start: row.registrationStart?.toISOString() ?? null,
    end: row.registrationEnd?.toISOString() ?? null,
  }
}

export async function countManagedAttempts(userId: string, examDefinitionId: string): Promise<number> {
  return db.examAttempt.count({
    where: { examDefinitionId, userId, status: { in: ['in_progress', 'submitted'] } },
  })
}

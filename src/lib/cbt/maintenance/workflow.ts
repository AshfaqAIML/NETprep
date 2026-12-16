/**
 * The documented annual maintenance workflow (Prompt 26 / doc 38 §1).
 *
 * One `MaintenanceCycle` row per family × exam year walks ten review-gated
 * stages. Advancing requires the CURRENT stage's artifacts to exist:
 *
 *   intake          -> opened, no requirements
 *   source_review  -> >= 1 verified official source document for the year
 *   syllabus_diff  -> >= 1 ACCEPTED SyllabusChangeRecord for the year
 *   profile_draft  -> >= 1 draft ExamProfileRecord for the year
 *   migration_plan -> a migration plan exists (or the accepted diff
 *                     removes nothing — nothing to migrate)
 *   migration_apply-> the plan is APPLIED (or nothing to migrate)
 *   verification   -> the caller attaches the verification evidence note
 *   publication    -> >= 1 PUBLISHED profile for the year AND the official-
 *                     source review gate is clear (new exam years only)
 *   archive        -> >= 1 archived profile snapshot for the year
 *   closed         -> terminal
 *
 * Every transition appends an entry to the cycle's history (stage, actor,
 * time, note, unmet requirements at attempt time) and writes an audit
 * event. Rework moves backward to an earlier stage with a note; the
 * history is append-only so the rework itself is auditable.
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '../audit'
import {
  MaintenanceError,
  assertMaintenanceActor,
  type MaintenanceActor,
} from './types'
import { examYearReleaseReadiness } from './source-watch'

export const MAINTENANCE_STAGES = [
  'intake',
  'source_review',
  'syllabus_diff',
  'profile_draft',
  'migration_plan',
  'migration_apply',
  'verification',
  'publication',
  'archive',
  'closed',
] as const

export type MaintenanceStage = (typeof MAINTENANCE_STAGES)[number]

export const cycleSchema = z.object({
  family: z.enum(['UGC_NET', 'GATE']),
  examYear: z.coerce.number().int().min(2000).max(2100),
})

export const advanceSchema = z.object({
  note: z.string().max(2000).default(''),
  /** Mandatory evidence for the verification stage (harness report id). */
  verificationNote: z.string().max(2000).optional(),
})

export const rollbackSchema = z.object({
  targetStage: z.enum(MAINTENANCE_STAGES),
  note: z.string().min(3).max(2000),
})

interface StageRequirement {
  key: string
  label: string
  satisfied: boolean
}

interface CycleRow {
  id: string
  family: string
  examYear: number
  stage: string
  historyJson: unknown
}

interface CycleContext {
  family: string
  examYear: number
  requirements: StageRequirement[]
  nextStage: MaintenanceStage | null
}

function nextStageOf(stage: string): MaintenanceStage | null {
  const index = MAINTENANCE_STAGES.indexOf(stage as MaintenanceStage)
  if (index < 0 || index === MAINTENANCE_STAGES.length - 1) return null
  return MAINTENANCE_STAGES[index + 1]
}

/** Whether the accepted syllabus diff for the year removes anything. */
async function acceptedDiffHasRemovals(family: string, examYear: number): Promise<boolean> {
  const rows = await db.syllabusChangeRecord.findMany({
    where: { family, examYear, status: 'accepted' },
    select: { removedUnits: true, renamedUnits: true },
  })
  return rows.some((row) => row.removedUnits > 0 || row.renamedUnits > 0)
}

/** DB checks for one stage of a cycle (used to advance AND to report). */
async function stageRequirements(cycle: CycleRow): Promise<StageRequirement[]> {
  const { family, examYear } = cycle
  switch (cycle.stage as MaintenanceStage) {
    case 'intake':
      return []
    case 'source_review': {
      const verified = await db.officialSourceWatch.count({
        where: { family, examYear, status: 'verified' },
      })
      return [
        {
          key: 'verified_source',
          label: 'At least one official source document reviewed as verified',
          satisfied: verified > 0,
        },
      ]
    }
    case 'syllabus_diff': {
      const accepted = await db.syllabusChangeRecord.count({
        where: { family, examYear, status: 'accepted' },
      })
      return [
        {
          key: 'accepted_diff',
          label: 'At least one accepted syllabus change record',
          satisfied: accepted > 0,
        },
      ]
    }
    case 'profile_draft': {
      const drafts = await db.examProfileRecord.count({
        where: { family, examYear, status: 'draft' },
      })
      return [
        {
          key: 'draft_profile',
          label: 'At least one draft examination profile for the year',
          satisfied: drafts > 0,
        },
      ]
    }
    case 'migration_plan': {
      if (!(await acceptedDiffHasRemovals(family, examYear))) {
        return [
          {
            key: 'nothing_to_migrate',
            label: 'Accepted diff removes no units — nothing to migrate',
            satisfied: true,
          },
        ]
      }
      const plans = await db.questionMappingMigration.count({ where: { family, examYear } })
      return [
        {
          key: 'migration_plan',
          label: 'A question mapping migration plan exists for the removed units',
          satisfied: plans > 0,
        },
      ]
    }
    case 'migration_apply': {
      if (!(await acceptedDiffHasRemovals(family, examYear))) {
        return [
          {
            key: 'nothing_to_migrate',
            label: 'Accepted diff removes no units — nothing to apply',
            satisfied: true,
          },
        ]
      }
      const applied = await db.questionMappingMigration.count({
        where: { family, examYear, status: { in: ['applied', 'rolled_back'] } },
      })
      return [
        {
          key: 'migration_applied',
          label: 'The migration plan is applied (or rolled back after review)',
          satisfied: applied > 0,
        },
      ]
    }
    case 'verification':
      return [
        {
          key: 'verification_note',
          label: 'Verification evidence attached to the advance request (harness report id)',
          satisfied: true, // validated at request level: VERIFICATION_EVIDENCE_REQUIRED
        },
      ]
    case 'publication': {
      const published = await db.examProfileRecord.count({
        where: { family, examYear, status: 'published' },
      })
      const draft = await db.examProfileRecord.findFirst({
        where: { family, examYear, status: 'published' },
        select: { code: true },
      })
      const readiness = draft
        ? await examYearReleaseReadiness(draft.code, examYear, family)
        : null
      const readinessOk =
        readiness?.ready ??
        (published > 0) /* no draft code resolvable: publication itself counts */
      return [
        {
          key: 'published_profile',
          label: 'At least one examination profile published for the year',
          satisfied: published > 0,
        },
        {
          key: 'source_gate',
          label: 'New-exam-year official-source review gate clear',
          satisfied: Boolean(readinessOk),
        },
      ]
    }
    case 'archive': {
      const archived = await db.examinationArchive.count({ where: { family, examYear } })
      return [
        {
          key: 'archived_profile',
          label: 'At least one archived examination snapshot for the year',
          satisfied: archived > 0,
        },
      ]
    }
    case 'closed':
      return []
    default:
      return []
  }
}

async function loadCycle(id: string): Promise<CycleRow> {
  const cycle = await db.maintenanceCycle.findUnique({ where: { id } })
  if (!cycle) {
    throw new MaintenanceError(404, 'CYCLE_NOT_FOUND', 'Maintenance cycle not found')
  }
  return cycle as unknown as CycleRow
}

/** Open the annual cycle for a family + exam year (idempotent per year). */
export async function openMaintenanceCycle(
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; stage: MaintenanceStage }> {
  assertMaintenanceActor(actor)
  const parsed = cycleSchema.parse(input)
  const existing = await db.maintenanceCycle.findUnique({
    where: { family_examYear: { family: parsed.family, examYear: parsed.examYear } },
  })
  if (existing) {
    throw new MaintenanceError(
      409,
      'CYCLE_EXISTS',
      `A maintenance cycle for ${parsed.family} ${parsed.examYear} already exists (${existing.stage})`,
    )
  }
  const cycle = await db.maintenanceCycle.create({
    data: {
      family: parsed.family,
      examYear: parsed.examYear,
      stage: 'intake',
      historyJson: [
        { stage: 'intake', at: new Date().toISOString(), actorId: actor.id, note: 'cycle opened' },
      ],
      openedById: actor.id,
    },
  })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.cycle.open',
    entityType: 'MaintenanceCycle',
    entityId: cycle.id,
    payload: { family: parsed.family, examYear: parsed.examYear },
  })
  return { id: cycle.id, stage: 'intake' }
}

/** Stage report for one cycle: requirements + next stage (read-only). */
export async function maintenanceCycleContext(cycleId: string): Promise<CycleContext & { cycle: CycleRow }> {
  const cycle = await loadCycle(cycleId)
  return {
    cycle,
    family: cycle.family,
    examYear: cycle.examYear,
    requirements: await stageRequirements(cycle),
    nextStage: nextStageOf(cycle.stage),
  }
}

/**
 * Advance a cycle one stage. Every unmet requirement of the CURRENT stage
 * blocks the advance; the verification stage additionally requires the
 * caller to attach evidence.
 */
export async function advanceMaintenanceCycle(
  cycleId: string,
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; stage: MaintenanceStage }> {
  assertMaintenanceActor(actor)
  const parsed = advanceSchema.parse(input)
  const cycle = await loadCycle(cycleId)

  if (cycle.stage === 'closed') {
    throw new MaintenanceError(409, 'CYCLE_CLOSED', 'This maintenance cycle is closed')
  }
  const requirements = await stageRequirements(cycle)
  const unmet = requirements.filter((requirement) => !requirement.satisfied)
  if (unmet.length > 0) {
    throw new MaintenanceError(
      409,
      'STAGE_REQUIREMENTS_UNMET',
      `Stage ${cycle.stage} requirements unmet: ${unmet.map((entry) => entry.label).join('; ')}`,
    )
  }
  if (cycle.stage === 'verification' && !parsed.verificationNote) {
    throw new MaintenanceError(
      409,
      'VERIFICATION_EVIDENCE_REQUIRED',
      'Attach the verification evidence (harness report id) to advance past verification',
    )
  }

  const next = nextStageOf(cycle.stage)
  if (!next) {
    throw new MaintenanceError(409, 'CYCLE_AT_END', 'The cycle has no further stage')
  }

  const history = Array.isArray(cycle.historyJson)
    ? (cycle.historyJson as Array<Record<string, unknown>>)
    : []
  const entry = {
    stage: next,
    fromStage: cycle.stage,
    at: new Date().toISOString(),
    actorId: actor.id,
    note: parsed.verificationNote ?? parsed.note,
  }
  const updated = await db.maintenanceCycle.update({
    where: { id: cycleId },
    data: {
      stage: next,
      historyJson: [...history, entry],
      closedAt: next === 'closed' ? new Date() : null,
    },
  })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.cycle.advance',
    entityType: 'MaintenanceCycle',
    entityId: cycleId,
    payload: { from: cycle.stage, to: next },
  })
  return { id: updated.id, stage: next }
}

/**
 * Rework: move BACKWARD to an earlier stage (e.g. a failed verification
 * sends the year back to migration planning). Forward moves are rejected —
 * use advanceMaintenanceCycle for those.
 */
export async function rollbackMaintenanceCycleStage(
  cycleId: string,
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; stage: MaintenanceStage }> {
  assertMaintenanceActor(actor)
  const parsed = rollbackSchema.parse(input)
  const cycle = await loadCycle(cycleId)

  const currentIndex = MAINTENANCE_STAGES.indexOf(cycle.stage as MaintenanceStage)
  const targetIndex = MAINTENANCE_STAGES.indexOf(parsed.targetStage)
  if (targetIndex >= currentIndex) {
    throw new MaintenanceError(
      400,
      'ROLLBACK_FORWARD',
      `Rollback must target an earlier stage (current: ${cycle.stage})`,
    )
  }

  const history = Array.isArray(cycle.historyJson)
    ? (cycle.historyJson as Array<Record<string, unknown>>)
    : []
  const updated = await db.maintenanceCycle.update({
    where: { id: cycleId },
    data: {
      stage: parsed.targetStage,
      historyJson: [
        ...history,
        {
          stage: parsed.targetStage,
          fromStage: cycle.stage,
          at: new Date().toISOString(),
          actorId: actor.id,
          note: `rework: ${parsed.note}`,
        },
      ],
    },
  })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.cycle.rework',
    entityType: 'MaintenanceCycle',
    entityId: cycleId,
    payload: { from: cycle.stage, to: parsed.targetStage, note: parsed.note },
  })
  return { id: updated.id, stage: parsed.targetStage }
}

export async function listMaintenanceCycles(filter: { family?: string; limit?: number }) {
  const where: Record<string, unknown> = {}
  if (filter.family) where.family = filter.family
  return db.maintenanceCycle.findMany({
    where,
    orderBy: [{ examYear: 'desc' }, { family: 'asc' }],
    take: Math.min(filter.limit ?? 100, 500),
  })
}

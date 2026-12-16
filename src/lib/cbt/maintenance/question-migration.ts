/**
 * Question mapping migration and retired-topic handling
 * (Prompt 26 / doc 38 §4).
 *
 * When a syllabus change removes or renames units, the questions mapped to
 * those units must move with the syllabus — WITHOUT breaking anything:
 *
 *   - the planner produces explicit, reviewable entries
 *     (`remap` to a successor unit, or `retire` to archive);
 *   - applying the plan is transactional: every touched question gets a
 *     `revision` bump and an append-only `QuestionRevision` snapshot, and
 *     the whole operation is written to the examination audit trail;
 *   - retired topics are ARCHIVED (`status = 'archived'`,
 *     `isCurrentSyllabus = false`), never deleted, so historical content
 *     stays explainable;
 *   - past attempts are untouchable by construction: every delivered
 *     paper was frozen into `ExamAttempt.paperJson` at start time, and
 *     results were scored from that snapshot. Migration never reads or
 *     writes ExamAttempt rows — the verification harness asserts this
 *     externally;
 *   - an applied plan can be rolled back from its own revision snapshots;
 *     rollback appends new revisions rather than silently reverting.
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '../audit'
import type { SyllabusDiff } from './types'
import {
  MaintenanceError,
  assertMaintenanceActor,
  type MaintenanceActor,
  type MigrationPlanEntry,
} from './types'

export const unitMappingSchema = z.object({
  fromUnitCode: z.string().min(1).max(60),
  /** null => retire the affected questions. */
  toUnitCode: z.string().min(1).max(60).nullable(),
})

export const migrationPlanSchema = z.object({
  family: z.enum(['UGC_NET', 'GATE']),
  examYear: z.coerce.number().int().min(2000).max(2100),
  changeRecordId: z.string().optional().nullable(),
  /** Optional per-unit override of the default mapping decisions. */
  unitMappings: z.array(unitMappingSchema).max(50).default([]),
  notes: z.string().max(2000).default(''),
})

export type MigrationPlanInput = z.infer<typeof migrationPlanSchema>

/**
 * PURE planner: derive migration entries from a syllabus diff.
 *
 * Defaults (overridable per unit via `unitMappings`):
 *   - renamed unit -> `remap` from old code to new code;
 *   - removed unit with no mapping -> `retire` (archive).
 */
export function planMigrationFromDiff(
  diff: SyllabusDiff,
  unitMappings: Array<{ fromUnitCode: string; toUnitCode: string | null }> = [],
): Array<Pick<MigrationPlanEntry, 'action' | 'from' | 'to' | 'reason'>> {
  const overrides = new Map(unitMappings.map((mapping) => [mapping.fromUnitCode, mapping.toUnitCode]))
  const actions: Array<Pick<MigrationPlanEntry, 'action' | 'from' | 'to' | 'reason'>> = []

  for (const rename of diff.renamedUnits) {
    // `null` is a MEANINGFUL override (reviewer chose to retire despite the
    // rename) — check has() rather than ?? so it is not swallowed.
    const override = overrides.get(rename.from.code)
    const target = override !== undefined ? override : rename.to.code
    if (target === null) {
      actions.push({
        action: 'retire',
        from: rename.from.code,
        to: null,
        reason: `Unit ${rename.from.code} (${rename.from.name}) renamed to ${rename.to.code}; reviewer chose to retire affected questions`,
      })
    } else {
      actions.push({
        action: 'remap',
        from: rename.from.code,
        to: target,
        reason: `Unit ${rename.from.code} renamed to ${target}`,
      })
    }
  }
  for (const removed of diff.removedUnits) {
    const override = overrides.get(removed.code)
    if (override === undefined) {
      actions.push({
        action: 'retire',
        from: removed.code,
        to: null,
        reason: `Unit ${removed.code} (${removed.name}) removed from the syllabus`,
      })
    } else if (override === null) {
      actions.push({
        action: 'retire',
        from: removed.code,
        to: null,
        reason: `Unit ${removed.code} removed; reviewer retired affected questions`,
      })
    } else {
      actions.push({
        action: 'remap',
        from: removed.code,
        to: override,
        reason: `Unit ${removed.code} removed; reviewer remapped affected questions to ${override}`,
      })
    }
  }
  return actions
}

/** Load the questions affected by a list of unit/section actions. */
async function loadAffectedQuestions(
  actions: Array<Pick<MigrationPlanEntry, 'action' | 'from' | 'to' | 'reason'>>,
): Promise<
  Array<{
    id: string
    questionCode: string | null
    syllabusUnit: string | null
    gateSection: string | null
  }>
> {
  if (actions.length === 0) return []
  const codes = actions.map((action) => action.from)
  // UGC questions map through `syllabusUnit` codes; GATE questions through
  // `gateSection`. Both are checked so mixed banks behave correctly.
  return db.question
    .findMany({
      where: {
        status: { not: 'archived' },
        OR: [{ syllabusUnit: { in: codes } }, { gateSection: { in: codes } }],
      },
      select: {
        id: true,
        questionCode: true,
        syllabusUnit: true,
        gateSection: true,
      },
    })
    .then((rows) =>
      rows.map((row) => ({
        id: row.id,
        questionCode: row.questionCode,
        syllabusUnit: row.syllabusUnit,
        gateSection: row.gateSection,
      })),
    )
}

/**
 * Create a migration plan from a syllabus diff. The change record's
 * `changeJson` is the diff this plan executes; explicit `unitMappings`
 * override the default remap/retire decision per removed/renamed unit.
 */
export async function createMigrationPlan(
  input: unknown,
  actor: MaintenanceActor,
): Promise<{ id: string; plannedCount: number; remapCount: number; retireCount: number }> {
  assertMaintenanceActor(actor)
  const parsed = migrationPlanSchema.parse(input)

  const changeRecord = parsed.changeRecordId
    ? await db.syllabusChangeRecord.findUnique({ where: { id: parsed.changeRecordId } })
    : null
  if (parsed.changeRecordId && !changeRecord) {
    throw new MaintenanceError(404, 'CHANGE_RECORD_NOT_FOUND', 'Syllabus change record not found')
  }
  if (changeRecord && changeRecord.status !== 'accepted') {
    throw new MaintenanceError(
      409,
      'CHANGE_NOT_ACCEPTED',
      'Only an accepted syllabus change record can be migrated',
    )
  }

  const diff = (changeRecord?.changeJson ?? { renamedUnits: [], removedUnits: [] }) as unknown as SyllabusDiff
  const actions = planMigrationFromDiff(diff, parsed.unitMappings)
  const affected = await loadAffectedQuestions(actions)

  const fromSet = new Set(actions.map((action) => action.from))
  const entries: MigrationPlanEntry[] = affected.map((question) => {
    const source = question.syllabusUnit ?? question.gateSection ?? ''
    const action = actions.find(
      (candidate) => candidate.from === source || candidate.from === question.syllabusUnit,
    )
    if (!action || !fromSet.has(source)) {
      return {
        questionId: question.id,
        questionCode: question.questionCode,
        action: 'retire' as const,
        from: source,
        to: null,
        reason: 'Affected unit no longer present in the new syllabus',
      }
    }
    return {
      questionId: question.id,
      questionCode: question.questionCode,
      action: action.action,
      from: action.from,
      to: action.to,
      reason: action.reason,
    }
  })

  const remapCount = entries.filter((entry) => entry.action === 'remap').length
  const retireCount = entries.filter((entry) => entry.action === 'retire').length

  const row = await db.questionMappingMigration.create({
    data: {
      family: parsed.family,
      examYear: parsed.examYear,
      changeRecordId: changeRecord?.id ?? null,
      planJson: entries,
      plannedCount: entries.length,
      remapCount,
      retireCount,
      status: 'planned',
      plannedById: actor.id,
      notes: parsed.notes,
    },
  })
  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.migration.plan',
    entityType: 'QuestionMappingMigration',
    entityId: row.id,
    payload: {
      family: parsed.family,
      examYear: parsed.examYear,
      plannedCount: entries.length,
      remapCount,
      retireCount,
      changeRecordId: changeRecord?.id ?? null,
    },
  })
  return { id: row.id, plannedCount: entries.length, remapCount, retireCount }
}

/**
 * Apply a planned migration transactionally.
 *
 * Per entry: update the question mapping (remap) or archive it (retire),
 * bump `revision`, append a `QuestionRevision` snapshot and continue. On any
 * failure the transaction rolls back — a migration is never partial.
 */
export async function applyMigrationPlan(
  planId: string,
  actor: MaintenanceActor,
): Promise<{ appliedCount: number }> {
  assertMaintenanceActor(actor)
  const plan = await db.questionMappingMigration.findUnique({ where: { id: planId } })
  if (!plan) throw new MaintenanceError(404, 'MIGRATION_NOT_FOUND', 'Migration plan not found')
  if (plan.status !== 'planned') {
    throw new MaintenanceError(409, 'MIGRATION_NOT_PLANNED', `Migration plan is ${plan.status}`)
  }
  const entries = plan.planJson as unknown as MigrationPlanEntry[]

  const appliedCount = await db.$transaction(async (tx) => {
    let processed = 0
    for (const entry of entries) {
      const question = await tx.question.findUnique({
        where: { id: entry.questionId },
      })
      if (!question) {
        throw new MaintenanceError(
          409,
          'MIGRATION_TARGET_MISSING',
          `Question ${entry.questionId} in the plan no longer exists`,
        )
      }
      const targetUnit = entry.to
      const data =
        entry.action === 'remap'
          ? {
              // `to` is always a concrete unit code for remap actions; the
              // field checks guard mixed banks where only one mapping field
              // matches the removed/renamed unit.
              syllabusUnit:
                question.syllabusUnit === entry.from ? targetUnit : question.syllabusUnit,
              gateSection:
                question.gateSection === entry.from ? targetUnit : question.gateSection,
              isCurrentSyllabus: true,
              status: question.status,
              revision: question.revision + 1,
            }
          : {
              status: 'archived',
              isCurrentSyllabus: false,
              revision: question.revision + 1,
            }

      const updated = await tx.question.update({
        where: { id: entry.questionId },
        data,
      })
      await tx.questionRevision.create({
        data: {
          questionId: updated.id,
          revision: updated.revision,
          changeKind: entry.action === 'remap' ? 'updated' : 'archived',
          changeSummary: `Annual maintenance ${entry.action}: ${entry.reason}`,
          actorId: actor.id,
          source: 'admin',
          snapshotJson: updated as unknown as object,
        },
      })
      processed += 1
    }
    await tx.questionMappingMigration.update({
      where: { id: planId },
      data: {
        status: 'applied',
        appliedAt: new Date(),
        appliedCount: processed,
        approvedById: actor.id,
      },
    })
    return processed
  })

  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.migration.apply',
    entityType: 'QuestionMappingMigration',
    entityId: planId,
    payload: { appliedCount, plannedCount: plan.plannedCount },
  })
  return { appliedCount }
}

/**
 * Roll back an APPLIED migration using the revision snapshots it wrote.
 * Rollback itself appends new revision rows — history stays append-only.
 */
export async function rollbackMigrationPlan(
  planId: string,
  actor: MaintenanceActor,
): Promise<{ revertedCount: number }> {
  assertMaintenanceActor(actor)
  const plan = await db.questionMappingMigration.findUnique({ where: { id: planId } })
  if (!plan) throw new MaintenanceError(404, 'MIGRATION_NOT_FOUND', 'Migration plan not found')
  if (plan.status !== 'applied') {
    throw new MaintenanceError(409, 'MIGRATION_NOT_APPLIED', `Migration plan is ${plan.status}`)
  }
  const entries = plan.planJson as unknown as MigrationPlanEntry[]

  const revertedCount = await db.$transaction(async (tx) => {
    let processed = 0
    for (const entry of entries) {
      const current = await tx.question.findUnique({ where: { id: entry.questionId } })
      if (!current) continue
      // The newest revision written by this migration is the apply snapshot;
      // the revision before it holds the pre-migration state.
      const revisions = await tx.questionRevision.findMany({
        where: { questionId: entry.questionId },
        orderBy: { revision: 'desc' },
        take: 2,
      })
      const applySnapshot = revisions[0]?.snapshotJson as Record<string, unknown> | undefined
      const beforeSnapshot = revisions[1]?.snapshotJson as Record<string, unknown> | undefined
      if (!beforeSnapshot || !applySnapshot) continue
      const restore = {
        syllabusUnit: (beforeSnapshot.syllabusUnit as string | null) ?? null,
        gateSection: (beforeSnapshot.gateSection as string | null) ?? null,
        status: (beforeSnapshot.status as string) ?? current.status,
        isCurrentSyllabus: (beforeSnapshot.isCurrentSyllabus as boolean) ?? true,
        revision: current.revision + 1,
      }
      const updated = await tx.question.update({
        where: { id: entry.questionId },
        data: restore,
      })
      await tx.questionRevision.create({
        data: {
          questionId: updated.id,
          revision: updated.revision,
          changeKind: 'restored',
          changeSummary: `Annual maintenance rollback of plan ${planId}`,
          actorId: actor.id,
          source: 'admin',
          snapshotJson: updated as unknown as object,
        },
      })
      processed += 1
    }
    await tx.questionMappingMigration.update({
      where: { id: planId },
      data: { status: 'rolled_back', appliedCount: 0 },
    })
    return processed
  })

  await recordExamAudit({
    actorId: actor.id,
    actorRole: actor.role ?? 'exam_admin',
    action: 'maintenance.migration.rollback',
    entityType: 'QuestionMappingMigration',
    entityId: planId,
    payload: { revertedCount },
  })
  return { revertedCount }
}

export async function listMigrationPlans(filter: {
  family?: string
  examYear?: number
  status?: string
  limit?: number
}) {
  const where: Record<string, unknown> = {}
  if (filter.family) where.family = filter.family
  if (filter.examYear) where.examYear = filter.examYear
  if (filter.status) where.status = filter.status
  return db.questionMappingMigration.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: Math.min(filter.limit ?? 100, 500),
  })
}

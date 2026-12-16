import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { applyMigrationPlan, rollbackMigrationPlan } from '@/lib/cbt/maintenance'

/**
 * Apply or roll back one migration plan.
 *
 * POST /api/cbt/v1/admin/maintenance/migrations/[id] — apply the planned
 *      remap/retire actions transactionally. Every touched question gets a
 *      revision bump + append-only snapshot; a failure rolls the whole plan
 *      back (never partial) (qbank.lifecycle);
 * PUT  .../migrations/[id] — roll back an APPLIED plan from its revision
 *      snapshots; rollback appends new revisions (qbank.lifecycle).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const { id } = await params
    const result = await applyMigrationPlan(id, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, result)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const { id } = await params
    const result = await rollbackMigrationPlan(id, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, result)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import {
  advanceMaintenanceCycle,
  maintenanceCycleContext,
  rollbackSchema,
  rollbackMaintenanceCycleStage,
} from '@/lib/cbt/maintenance'

/**
 * One maintenance cycle: stage context, stage advance and rework rollback.
 *
 * GET /api/cbt/v1/admin/maintenance/cycles/[id] — the cycle with its current
 *      stage requirements and next stage (qbank.read);
 * POST .../cycles/[id] — advance one stage. Unmet requirements of the
 *      CURRENT stage block the advance with 409 STAGE_REQUIREMENTS_UNMET;
 *      the verification stage requires a `verificationNote` (qbank.lifecycle);
 * PUT  .../cycles/[id] — rework: move backward to an earlier stage with a
 *      mandatory note (qbank.lifecycle).
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const { id } = await context.params
    const cycleContext = await maintenanceCycleContext(id)
    return v1Json(request, cycleContext)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const { id } = await context.params
    const body: unknown = await request.json().catch(() => null)
    const result = await advanceMaintenanceCycle(id, body, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, result)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const { id } = await context.params
    const body: unknown = await request.json().catch(() => null)
    const parsed = rollbackSchema.parse(body)
    const result = await rollbackMaintenanceCycleStage(id, parsed, {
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

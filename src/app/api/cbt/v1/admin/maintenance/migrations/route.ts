import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { createMigrationPlan, listMigrationPlans } from '@/lib/cbt/maintenance'

/**
 * Question mapping migration plans (Prompt 26).
 *
 * GET  /api/cbt/v1/admin/maintenance/migrations — plans with filters (qbank.read);
 * POST /api/cbt/v1/admin/maintenance/migrations — build a plan from an
 *      ACCEPTED syllabus change record, with optional per-unit remap/retire
 *      overrides (qbank.lifecycle). The [id] route applies or rolls back.
 */
export async function GET(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const params = request.nextUrl.searchParams
    const migrations = await listMigrationPlans({
      family: params.get('family') ?? undefined,
      examYear: params.get('examYear') ? Number(params.get('examYear')) : undefined,
      status: params.get('status') ?? undefined,
      limit: params.get('limit') ? Number(params.get('limit')) : undefined,
    })
    return v1Json(request, { migrations, count: migrations.length })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const body: unknown = await request.json().catch(() => null)
    const plan = await createMigrationPlan(body, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, plan, 201)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

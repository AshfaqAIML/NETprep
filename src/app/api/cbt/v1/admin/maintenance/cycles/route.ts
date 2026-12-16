import { NextRequest } from 'next/server'
import { z } from 'zod'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { cycleSchema, openMaintenanceCycle, listMaintenanceCycles } from '@/lib/cbt/maintenance'

/**
 * Annual maintenance workflow cycles over the portable admin namespace.
 *
 * GET  /api/cbt/v1/admin/maintenance/cycles — list cycles (qbank.read);
 * POST /api/cbt/v1/admin/maintenance/cycles — open the annual cycle for a
 *      family × exam year (qbank.lifecycle). One cycle per family+year;
 *      the stage machine lives in the [id] route.
 */
export async function GET(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const family = request.nextUrl.searchParams.get('family') ?? undefined
    const cycles = await listMaintenanceCycles({ family })
    return v1Json(request, { cycles, count: cycles.length })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const body: unknown = await request.json().catch(() => null)
    const parsed = cycleSchema.parse(body)
    const cycle = await openMaintenanceCycle(parsed, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, cycle, 201)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

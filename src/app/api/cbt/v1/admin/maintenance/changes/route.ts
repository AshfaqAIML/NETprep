import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { listSyllabusChanges, recordSyllabusChange } from '@/lib/cbt/maintenance'

/**
 * Syllabus change detection records (Prompt 26).
 *
 * GET  /api/cbt/v1/admin/maintenance/changes — recorded diffs with
 *      status/family/year filters (qbank.read);
 * POST /api/cbt/v1/admin/maintenance/changes — detect + record the
 *      structured diff between a baseline and a candidate profile version
 *      (qbank.lifecycle). Re-recording an identical pair is rejected with
 *      409; a candidate that declares no changes is rejected with 422.
 */
export async function GET(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const params = request.nextUrl.searchParams
    const changes = await listSyllabusChanges({
      status: params.get('status') ?? undefined,
      family: params.get('family') ?? undefined,
      examYear: params.get('examYear') ? Number(params.get('examYear')) : undefined,
      limit: params.get('limit') ? Number(params.get('limit')) : undefined,
    })
    return v1Json(request, { changes, count: changes.length })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const body: unknown = await request.json().catch(() => null)
    const recorded = await recordSyllabusChange(body, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, recorded, 201)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

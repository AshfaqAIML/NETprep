import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { archiveExamProfile, listExaminationArchive } from '@/lib/cbt/maintenance'

/**
 * Examination archive (Prompt 26).
 *
 * GET  /api/cbt/v1/admin/maintenance/archive — archived snapshots with
 *      family/year filters (qbank.read);
 * POST /api/cbt/v1/admin/maintenance/archive — archive one published or
 *      retired profile version with its usage statistics as a checksummed,
 *      immutable snapshot (qbank.lifecycle). The profile row itself is not
 *      modified — historical attempts keep resolving their exact version.
 */
export async function GET(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const params = request.nextUrl.searchParams
    const entries = await listExaminationArchive({
      family: params.get('family') ?? undefined,
      examYear: params.get('examYear') ? Number(params.get('examYear')) : undefined,
      limit: params.get('limit') ? Number(params.get('limit')) : undefined,
    })
    return v1Json(request, { archive: entries, count: entries.length })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const body: unknown = await request.json().catch(() => null)
    const archived = await archiveExamProfile(body, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, archived, 201)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

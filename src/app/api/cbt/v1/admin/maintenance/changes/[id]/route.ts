import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { reviewSyllabusChange } from '@/lib/cbt/maintenance'

/**
 * Review decision on a detected syllabus change record.
 *
 * POST /api/cbt/v1/admin/maintenance/changes/[id] — body
 *      { decision: 'accepted' | 'rejected', reviewNote } (qbank.review).
 *      Only an ACCEPTED record can feed the question mapping migration
 *      planner and the workflow's syllabus_diff stage.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireV1Admin(request, 'qbank.review')
    const { id } = await params
    const body: unknown = await request.json().catch(() => null)
    const reviewed = await reviewSyllabusChange(id, body, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, reviewed)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

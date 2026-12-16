import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { reviewSourceDocument } from '@/lib/cbt/maintenance'

/**
 * Human review of one monitored official source document.
 *
 * POST /api/cbt/v1/admin/maintenance/sources/[id] — body
 *      { decision: 'verified' | 'rejected', reviewNote } (qbank.review).
 *      A verified document is the evidence that clears the new-exam-year
 *      publication gate; rejected evidence stays on record.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireV1Admin(request, 'qbank.review')
    const { id } = await params
    const body: unknown = await request.json().catch(() => null)
    const reviewed = await reviewSourceDocument(id, body, {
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

import { NextRequest } from 'next/server'
import { getCbtProfileDetail } from '@/lib/cbt/catalogue'
import {
  resolveV1Identity,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'

/**
 * GET /api/cbt/v1/exams/{examId} — examination details: the frozen profile
 * summary (pattern, marking, instructions), availability requirements and
 * any active attempt for this candidate.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ examId: string }> },
) {
  try {
    const { examId } = await params
    const { identity } = await resolveV1Identity(request)
    const detail = await getCbtProfileDetail(identity, examId)
    return v1Json(request, detail)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

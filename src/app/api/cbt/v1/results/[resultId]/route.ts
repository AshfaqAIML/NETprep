import { NextRequest } from 'next/server'
import { getAttemptResult } from '@/lib/cbt/attempt'
import {
  resolveV1Identity,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'

/**
 * GET /api/cbt/v1/results/{resultId} — result retrieval. `resultId` is the
 * session (attempt) id whose stored result is requested. Ownership is
 * enforced by the same loadAttemptRow path the in-app result screen uses,
 * and release gating for managed exams is honoured.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ resultId: string }> },
) {
  try {
    const { resultId } = await params
    const { identity } = await resolveV1Identity(request)
    const result = await getAttemptResult(resultId, identity.userId)
    return v1Json(request, { result })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

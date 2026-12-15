import { NextRequest } from 'next/server'
import {
  resolveV1Identity,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { getSession } from '@/lib/cbt/v1/service'

/**
 * GET /api/cbt/v1/sessions/{sessionId} — session retrieval: the live
 * attempt state (status, remaining server time, counts, responses) without
 * the paper. Question delivery lives at /questions.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params
    const { identity } = await resolveV1Identity(request)
    const payload = await getSession(identity.userId, sessionId)
    return v1Json(request, { session: payload.attempt })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

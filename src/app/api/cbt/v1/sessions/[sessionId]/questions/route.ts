import { NextRequest } from 'next/server'
import {
  resolveV1Identity,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { getSession } from '@/lib/cbt/v1/service'

/**
 * GET /api/cbt/v1/sessions/{sessionId}/questions — question delivery: the
 * sanitized paper (sections, questions, options, navigation policy) with
 * answer keys stripped, exactly as the in-app runner receives it, plus the
 * current session state so an embedder can render immediately.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params
    const { identity } = await resolveV1Identity(request)
    const payload = await getSession(identity.userId, sessionId)
    return v1Json(request, { session: payload.attempt, paper: payload.paper })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

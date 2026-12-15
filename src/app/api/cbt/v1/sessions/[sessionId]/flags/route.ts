import { NextRequest } from 'next/server'
import {
  resolveV1Identity,
  v1Body,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
  v1RateLimit,
} from '@/lib/cbt/v1/http'
import { flagQuestion, flagQuestionSchema } from '@/lib/cbt/v1/service'

/**
 * POST /api/cbt/v1/sessions/{sessionId}/flags — question flagging
 * ("mark for review" and unmarking). Enforced server-side by the paper's
 * navigation policy, same as the in-app runner.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params
    v1RateLimit(request, 'v1.write')
    const body = await v1Body(request, flagQuestionSchema)
    const { identity } = await resolveV1Identity(request)
    const payload = await flagQuestion(identity.userId, sessionId, body)
    return v1Json(request, { session: payload.attempt })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

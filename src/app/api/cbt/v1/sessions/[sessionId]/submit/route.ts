import { NextRequest } from 'next/server'
import {
  resolveV1Identity,
  v1Body,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
  v1RateLimit,
} from '@/lib/cbt/v1/http'
import { sessionSubmitSchema, submitSession } from '@/lib/cbt/v1/service'

/**
 * POST /api/cbt/v1/sessions/{sessionId}/submit — session submission and
 * evaluation. Body: { reason? } ('manual' by default). The standard
 * evaluator scores the frozen paper and the response carries the attempt
 * state plus the full result.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params
    v1RateLimit(request, 'v1.write')
    const body = await v1Body(request, sessionSubmitSchema)
    const { identity } = await resolveV1Identity(request)
    const payload = await submitSession(
      identity.userId,
      sessionId,
      body.reason ?? 'manual',
    )
    return v1Json(request, { session: payload.attempt, result: payload.result })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

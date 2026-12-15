import { NextRequest } from 'next/server'
import {
  resolveV1Identity,
  v1Body,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
  v1RateLimit,
} from '@/lib/cbt/v1/http'
import { responseSaveSchema, saveResponse } from '@/lib/cbt/v1/service'

/**
 * POST /api/cbt/v1/sessions/{sessionId}/responses — answer persistence.
 *
 * Body: { questionId, selectedOptionId?, selectedOptionIds?,
 * numericValue?, visited?, timeSpentSec? }. The patch runs through the same
 * saveAttempt path as the in-app runner — navigation-policy enforcement,
 * optimistic concurrency and per-save acknowledgements included.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await params
    v1RateLimit(request, 'v1.write')
    const body = await v1Body(request, responseSaveSchema)
    const { identity } = await resolveV1Identity(request)
    const payload = await saveResponse(identity.userId, sessionId, body)
    return v1Json(request, { session: payload.attempt })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

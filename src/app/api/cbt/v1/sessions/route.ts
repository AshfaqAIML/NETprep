import { NextRequest } from 'next/server'
import {
  resolveV1Identity,
  v1Body,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
  v1RateLimit,
} from '@/lib/cbt/v1/http'
import { createSession, sessionCreateSchema } from '@/lib/cbt/v1/service'

/**
 * POST /api/cbt/v1/sessions — session creation.
 *
 * Body: { examCode }. The session is created (or resumed) through the very
 * same startAttempt path the in-app flow uses — same frozen paper, same
 * server-authoritative timing, same persistence and evaluator. Response:
 * { session, paper, resumed } with `session` carrying the attempt state
 * (id, status, remainingSec, counts, responses).
 */
export async function POST(request: NextRequest) {
  try {
    v1RateLimit(request, 'v1.write')
    const body = await v1Body(request, sessionCreateSchema)
    const { identity } = await resolveV1Identity(request)
    const payload = await createSession(
      identity.userId,
      identity.candidate,
      body.examCode,
    )
    return v1Json(
      request,
      {
        session: payload.attempt,
        paper: payload.paper,
        resumed: payload.resumed,
      },
      payload.resumed ? 200 : 201,
    )
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

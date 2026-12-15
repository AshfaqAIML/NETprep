import { NextResponse } from 'next/server'
import {
  getAttemptPayload,
  saveCandidateResponse,
  type SaveAttemptInput,
} from '@/lib/cbt/attempt'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { cbtSaveSchema } from '@/lib/cbt/schemas'
import { guardRequest, readJsonBody } from '@/lib/security'

/**
 * GET  /api/exams/attempts/:id — the frozen paper + saved responses.
 * PATCH /api/exams/attempts/:id — autosave a response or position change.
 *
 * Ownership is enforced inside the attempt services (the attempt row is
 * always loaded scoped to the resolved user id, so foreign attempts read
 * as 404 and can never be written). Prompt 19 adds cross-origin
 * enforcement, per-IP autosave throttling and a validated, size-capped
 * body on the write path. Prompt 20 slims the autosave response to the
 * acknowledged state only — the paper travels on navigation reads and
 * stale-session resyncs, not on every keystroke-save.
 */
async function GET_attempt(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const identity = await getCbtIdentity()
    const payload = await getAttemptPayload(id, identity.userId)
    return NextResponse.json(payload)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

async function PATCH_attempt(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, { rateLimit: 'cbt.attempt.save' })
    if (!guard.ok) return guard.response

    const body = await readJsonBody(request, cbtSaveSchema, 'cbt.save') as SaveAttemptInput

    const identity = await getCbtIdentity()
    const payload = await saveCandidateResponse(id, identity.userId, body)
    return NextResponse.json(payload)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

// Prompt 20: the platform's two per-request SLOs — navigation p95 < 300 ms
// and answer-save p95 < 500 ms — are measured on exactly these labels
// (cbt.attempt.read / cbt.attempt.save) by the ops metrics endpoint.
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.attempt.read', () => GET_attempt(request, context))
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.attempt.save', () => PATCH_attempt(request, context))
}

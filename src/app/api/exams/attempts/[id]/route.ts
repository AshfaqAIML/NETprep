import { NextResponse } from 'next/server'
import {
  getAttemptPayload,
  saveAttempt,
  type SaveAttemptInput,
} from '@/lib/cbt/attempt'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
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
 * body on the write path.
 */
export async function GET(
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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, { rateLimit: 'cbt.attempt.save' })
    if (!guard.ok) return guard.response

    const body = await readJsonBody(request, cbtSaveSchema, 'cbt.save') as SaveAttemptInput

    const identity = await getCbtIdentity()
    const payload = await saveAttempt(id, identity.userId, body)
    return NextResponse.json(payload)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

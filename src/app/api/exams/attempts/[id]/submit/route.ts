import { NextResponse } from 'next/server'
import { submitAttempt, type SubmitAttemptInput } from '@/lib/cbt/attempt'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { cbtSubmitSchema } from '@/lib/cbt/schemas'
import { guardRequest, readJsonBody } from '@/lib/security'

/**
 * POST /api/exams/attempts/:id/submit — final submission.
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP submission
 * throttling, a validated and size-capped body, plus an audit event per
 * submission. Repeated submission protection is inherent and idempotent:
 * the finalization is an atomic in_progress -> submitted transition, so a
 * double click or a replayed request returns the stored result instead of
 * scoring twice (concurrent conflicting finals collapse to one winner).
 */
async function POST_submit(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.submit',
      auditAction: 'attempt.submit',
      auditCategory: 'exams',
      targetKind: 'examAttempt',
      targetId: id,
    })
    if (!guard.ok) return guard.response

    const body = await readJsonBody(request, cbtSubmitSchema, 'cbt.submit') as SubmitAttemptInput

    const identity = await getCbtIdentity()
    const payload = await submitAttempt(id, identity.userId, body)
    return NextResponse.json(payload)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.attempt.submit', () => POST_submit(request, context))
}

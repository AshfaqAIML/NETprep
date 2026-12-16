import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { finishAdaptiveSession } from '@/lib/cbt/adaptive/session'
import { guardRequest } from '@/lib/security'

/**
 * Finish (or abandon) a practice session and apply the spaced-revision
 * updates. The summary carries per-topic outcomes and the difficulty walk.
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP finish throttling
 * and an audit event for every finished session.
 */
async function POST_finish(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.practice.finish',
      auditAction: 'practice.finish',
      auditCategory: 'exams',
      targetKind: 'practiceSession',
      targetId: id,
    })
    if (!guard.ok) return guard.response

    const identity = await getCbtIdentity()
    const body = (await request.json().catch(() => ({}))) as { abandon?: boolean }
    const result = await finishAdaptiveSession(id, identity, {
      abandon: body.abandon === true,
    })
    return NextResponse.json(result)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.practice.sessions.finish', () => POST_finish(request, context))
}

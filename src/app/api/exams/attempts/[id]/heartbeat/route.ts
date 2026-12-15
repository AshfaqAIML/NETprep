import { NextResponse } from 'next/server'
import { heartbeat } from '@/lib/cbt/attempt'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { guardRequest } from '@/lib/security'

/**
 * POST /api/exams/attempts/:id/heartbeat — session telemetry beat.
 *
 * Ownership is enforced inside the service (scoped load). Prompt 19 adds
 * per-IP heartbeat throttling so the telemetry endpoint cannot be used as
 * a free hammering surface. Prompt 20 additionally CAS-guards the beat so
 * two racing beats cannot double-count one telemetry gap.
 */
async function POST_heartbeat(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, { rateLimit: 'cbt.heartbeat' })
    if (!guard.ok) return guard.response

    const identity = await getCbtIdentity()
    const state = await heartbeat(id, identity.userId)
    return NextResponse.json(state)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.attempt.heartbeat', () => POST_heartbeat(request, context))
}

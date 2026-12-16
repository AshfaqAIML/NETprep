import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { serveNextBlock } from '@/lib/cbt/adaptive/session'
import { guardRequest } from '@/lib/security'

/**
 * Serve the next practice block. Its difficulty is re-targeted from the
 * answered block's accuracy (the within-session adaptive step).
 *
 * Prompt 19 hardening: cross-origin enforcement and per-IP throttling.
 */
async function POST_next(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.practice.next',
      auditAction: 'practice.next',
      auditCategory: 'exams',
      targetKind: 'practiceSession',
      targetId: id,
    })
    if (!guard.ok) return guard.response

    const identity = await getCbtIdentity()
    const session = await serveNextBlock(id, identity)
    return NextResponse.json({ session })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.practice.sessions.next', () => POST_next(request, context))
}

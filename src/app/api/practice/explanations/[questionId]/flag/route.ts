import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { flagAiExplanation } from '@/lib/cbt/adaptive/ai-explanation'
import { guardRequest } from '@/lib/security'

/**
 * Flag a questionable AI-assisted explanation (Prompt 25 safeguard): the
 * cached explanation is withheld and a defect report is filed for the human
 * review queue.
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP flag throttling
 * (anti-spam for a free-text endpoint) and an audit event per flag.
 */
async function POST_flag(
  request: Request,
  { params }: { params: Promise<{ questionId: string }> },
) {
  try {
    const { questionId } = await params
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.practice.flag',
      auditAction: 'practice.explanation.flag',
      auditCategory: 'exams',
      targetKind: 'aiExplanation',
      targetId: questionId,
    })
    if (!guard.ok) return guard.response

    const identity = await getCbtIdentity()
    const body = (await request.json().catch(() => ({}))) as { reason?: string }
    await flagAiExplanation(questionId, identity.userId, body.reason)
    return NextResponse.json({ flagged: true })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ questionId: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.practice.explanation.flag', () => POST_flag(request, context))
}

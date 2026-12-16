import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { getAdaptivePracticeSession } from '@/lib/cbt/adaptive/session'

/** Re-read a practice session (resume) — ownership is enforced server-side. */
async function GET_session(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const identity = await getCbtIdentity()
    const session = await getAdaptivePracticeSession(id, identity)
    return NextResponse.json({ session })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.practice.sessions.read', () => GET_session(request, context))
}

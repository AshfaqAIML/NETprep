import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { startAdaptiveSession } from '@/lib/cbt/adaptive/session'
import { guardRequest } from '@/lib/security'

/**
 * Start a block-adaptive practice session (Prompt 25). The engine picks the
 * focus topics and difficulty from the candidate's own history; `focus`
 * overrides are advisory, never mandatory.
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP start throttling
 * and an audit event for every started session.
 */
async function POST_start(request: Request) {
  try {
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.practice.start',
      auditAction: 'practice.start',
      auditCategory: 'exams',
      targetKind: 'practiceSession',
    })
    if (!guard.ok) return guard.response

    const identity = await getCbtIdentity()
    const body = (await request.json().catch(() => ({}))) as {
      focus?: string
      family?: string | null
      size?: number
      topicKeys?: string[]
    }
    const focus =
      body.focus === 'weak_topics' ||
      body.focus === 'gaps' ||
      body.focus === 'overdue_revision' ||
      body.focus === 'manual'
        ? body.focus
        : 'recommended'
    const session = await startAdaptiveSession(identity, {
      focus,
      family: typeof body.family === 'string' && body.family ? body.family : null,
      size: body.size,
      topicKeys: Array.isArray(body.topicKeys)
        ? body.topicKeys.filter((key): key is string => typeof key === 'string').slice(0, 4)
        : undefined,
    })
    return NextResponse.json({ session })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function POST(request: Request): Promise<Response> {
  return withHttpMetrics('cbt.practice.sessions.start', () => POST_start(request))
}

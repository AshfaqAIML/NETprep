import { NextResponse } from 'next/server'
import { startAttempt } from '@/lib/cbt/attempt'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { cbtStartSchema } from '@/lib/cbt/schemas'
import { startManagedAttempt } from '@/lib/exam-builder/managed-attempt'
import { resolveStaffActor } from '@/lib/qbank/admin-auth'
import { guardRequest, readJsonBody } from '@/lib/security'

/**
 * POST /api/exams/attempts — start (or resume) an examination attempt.
 *
 * The code may name an admin-built examination (MX-...) or a published
 * profile; managed attempts run through the same frozen-paper lifecycle as
 * profile attempts.
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP start throttling,
 * a strict body schema and size cap, the session-concurrency rule inside
 * both start services, and an audit event for every started attempt.
 */
export async function POST(request: Request) {
  try {
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.attempt.start',
      auditAction: 'attempt.start',
      auditCategory: 'exams',
      targetKind: 'examAttempt',
    })
    if (!guard.ok) return guard.response

    const body = await readJsonBody(request, cbtStartSchema, 'cbt.start')

    const identity = await getCbtIdentity()

    // Managed examinations (Prompt 14) take their own start path; unknown
    // codes fall back to the profile registry below. Staff may preview
    // unpublished papers: the bypass is limited to staff roles.
    const staff = guard.identity.session
      ? await resolveStaffActor(guard.identity.session).catch(() => null)
      : null
    const managed = await startManagedAttempt({
      userId: identity.userId,
      candidate: identity.candidate,
      examCode: body.profileCode,
      isStaff: staff !== null,
    })
    if (managed) {
      return NextResponse.json(managed, { status: managed.resumed ? 200 : 201 })
    }

    const payload = await startAttempt({
      userId: identity.userId,
      candidate: identity.candidate,
      profileCode: body.profileCode,
    })
    return NextResponse.json(payload, { status: payload.resumed ? 200 : 201 })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

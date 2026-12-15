import { NextResponse } from 'next/server'
import { startAttempt } from '@/lib/cbt/attempt'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { startManagedAttempt } from '@/lib/exam-builder/managed-attempt'
import { resolveQbankActor } from '@/lib/qbank/admin-auth'
import { getServerSessionSafe } from '@/lib/auth'

/**
 * POST /api/exams/attempts — start (or resume) an examination attempt.
 *
 * The code may name an admin-built examination (MX-...) or a published
 * profile; managed attempts run through the same frozen-paper lifecycle as
 * profile attempts.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const code = typeof body.profileCode === 'string' ? body.profileCode.trim() : ''
    if (!code) {
      return NextResponse.json(
        { error: 'profileCode is required', code: 'INVALID_REQUEST' },
        { status: 400 },
      )
    }

    const identity = await getCbtIdentity()

    // Managed examinations (Prompt 14) take their own start path; unknown
    // codes fall back to the profile registry below.
    const session = await getServerSessionSafe().catch(() => null)
    const staff = session ? await resolveQbankActor(session).catch(() => null) : null
    const managed = await startManagedAttempt({
      userId: identity.userId,
      candidate: identity.candidate,
      examCode: code,
      isStaff: staff !== null,
    })
    if (managed) {
      return NextResponse.json(managed, { status: managed.resumed ? 200 : 201 })
    }

    const payload = await startAttempt({
      userId: identity.userId,
      candidate: identity.candidate,
      profileCode: code,
    })
    return NextResponse.json(payload, { status: payload.resumed ? 200 : 201 })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

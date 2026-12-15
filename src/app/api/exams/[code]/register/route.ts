import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { registerForManagedExam } from '@/lib/exam-builder/managed-attempt'

export const dynamic = 'force-dynamic'

/**
 * POST /api/exams/[code]/register — candidate self-registration inside the
 * admin-set window (Prompt 14). Idempotent: registering twice keeps the
 * original registration timestamp.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await params
    const identity = await getCbtIdentity()
    const card = await registerForManagedExam(identity.userId, identity.candidate, code)
    return NextResponse.json({ managed: card }, { status: 200 })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { getHistoryAttempt } from '@/lib/cbt/dashboard'

/**
 * One historical attempt with its permitted result details (Prompt 15).
 *
 * Ownership is enforced inside getHistoryAttempt (404 for other users'
 * attempts), and the managed release policy is applied before any score is
 * returned. The stored result snapshot — not the live question bank — is the
 * source, so later bank edits never rewrite history.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const identity = await getCbtIdentity()
    const { entry, result } = await getHistoryAttempt(identity.userId, id)
    return NextResponse.json({ entry, result })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

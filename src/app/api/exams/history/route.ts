import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { getExaminationHistory } from '@/lib/cbt/dashboard'

/**
 * Examination history (Prompt 15): chronological attempts with permitted
 * result details. Paginates with ?limit=&offset=; ownership is enforced by
 * the identity-scoped query.
 */
export async function GET(request: Request) {
  try {
    const identity = await getCbtIdentity()
    const url = new URL(request.url)
    const limit = Number(url.searchParams.get('limit') ?? '') || 25
    const offset = Number(url.searchParams.get('offset') ?? '') || 0
    const history = await getExaminationHistory(
      identity.userId,
      new Date(),
      limit,
      offset,
    )
    return NextResponse.json(history)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

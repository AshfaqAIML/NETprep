import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { getResultAnalysis } from '@/lib/cbt/result-analytics'

/**
 * Advanced per-attempt analysis (Prompt 16).
 *
 * Same gate as the result endpoint — ownership, submission state and the
 * exam's result-release policy — because it reuses getAttemptResult. Every
 * figure comes from the frozen snapshot and the candidate's own history;
 * no cohort, percentile or cut-off estimation.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const identity = await getCbtIdentity()
    const analytics = await getResultAnalysis(identity, id)
    return NextResponse.json({ analytics })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

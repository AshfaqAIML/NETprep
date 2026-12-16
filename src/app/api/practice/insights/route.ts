import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { getAdaptiveInsights } from '@/lib/cbt/adaptive/insights'

/**
 * Adaptive practice insights (Prompt 25): weak topics, proficiency, detected
 * conceptual gaps, spaced-revision schedule, trend and the recommended next
 * session. Strictly scoped to the authenticated candidate identity.
 */
async function GET_insights() {
  try {
    const identity = await getCbtIdentity()
    const insights = await getAdaptiveInsights(identity)
    return NextResponse.json(insights)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function GET(): Promise<Response> {
  return withHttpMetrics('cbt.practice.insights', GET_insights)
}

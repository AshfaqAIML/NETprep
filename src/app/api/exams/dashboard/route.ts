import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { getCandidateDashboard } from '@/lib/cbt/dashboard'

/**
 * Candidate examination dashboard (Prompt 15).
 *
 * The payload is strictly scoped to the authenticated identity — the same
 * user id attempts are keyed by — so the dashboard can only ever display
 * data belonging to the requesting user.
 */
async function GET_dashboard() {
  try {
    const identity = await getCbtIdentity()
    const dashboard = await getCandidateDashboard(identity)
    return NextResponse.json(dashboard)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function GET(): Promise<Response> {
  return withHttpMetrics('cbt.dashboard', GET_dashboard)
}

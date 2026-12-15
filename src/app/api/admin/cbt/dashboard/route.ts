import { NextResponse, type NextRequest } from 'next/server'
import { getCbtAdminDashboard } from '@/lib/cbt/admin-dashboard'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/cbt/dashboard — the administrative control centre's
 * metrics payload (Prompt 21).
 *
 * Read permission is deliberately broad among staff (`analytics.read` — the
 * analyst role sees the operational picture too); the per-attempt
 * investigation surfaces require the narrower `cbt.attempts.admin`.
 */
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'analytics.read')
    if (!isActor(actor)) return actor

    const dashboard = await getCbtAdminDashboard()
    return NextResponse.json({ dashboard, generatedBy: { userId: actor.userId } })
  } catch (error) {
    return adminError(error)
  }
}

import { NextResponse, type NextRequest } from 'next/server'
import { getAdminSystemConfig } from '@/lib/cbt/admin-incidents'
import { processCbtJobs } from '@/lib/cbt/jobs'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'

/**
 * GET  /api/admin/cbt/system — the system-configuration + operations view
 *                             (Prompt 21, module 12): effective runtime
 *                             configuration, queue depth and the dead-job
 *                             list. `analytics.read` gated (read-only).
 *
 * POST /api/admin/cbt/system — run one queue-processing pass right now
 *                             (recover stale locks + claim due jobs).
 *                             `users.manage` gated: it is an operational
 *                             action, deliberately not part of the
 *                             examination-admin permission set.
 */
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'analytics.read')
    if (!isActor(actor)) return actor

    const config = await getAdminSystemConfig()
    return NextResponse.json(config)
  } catch (error) {
    return adminError(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'users.manage')
    if (!isActor(actor)) return actor

    const summary = await processCbtJobs({
      limit: 25,
      workerId: `admin-ui-${actor.userId.slice(0, 12)}`,
    })
    const config = await getAdminSystemConfig()
    return NextResponse.json({ summary, queue: config.queue })
  } catch (error) {
    return adminError(error)
  }
}

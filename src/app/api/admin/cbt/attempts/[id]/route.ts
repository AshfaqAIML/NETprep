import { NextResponse, type NextRequest } from 'next/server'
import { getAdminAttemptDetail } from '@/lib/cbt/admin-incidents'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/cbt/attempts/:id — full incident view of one attempt:
 * stored summary, integrity-chain status, the examination audit trail and
 * the defect reports filed against it (Prompt 21 — investigate
 * examination incidents). Read-only by construction.
 */
export const dynamic = 'force-dynamic'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'cbt.attempts.admin')
    if (!isActor(actor)) return actor

    const { id } = await params
    const detail = await getAdminAttemptDetail(id)
    return NextResponse.json(detail)
  } catch (error) {
    return adminError(error)
  }
}

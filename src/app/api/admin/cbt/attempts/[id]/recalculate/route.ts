import { NextResponse, type NextRequest } from 'next/server'
import { recalculateAttemptResult } from '@/lib/cbt/admin-incidents'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/cbt/attempts/:id/recalculate — authorized, audited result
 * recalculation (Prompt 21).
 *
 * The process re-scores the SAME frozen snapshot against the SAME stored,
 * integrity-verified responses a live submission would use. Refuses tampered
 * chains; every call — changed or not — writes an examination audit event
 * with the before/after scores. Nothing about the stored responses, the
 * frozen paper or the submission history is ever modified, so no score ever
 * changes silently. Gated by the dedicated `cbt.results.recalculate`
 * permission (separation of duties: investigating ≠ recalculating).
 */
export const dynamic = 'force-dynamic'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'cbt.results.recalculate')
    if (!isActor(actor)) return actor

    const { id } = await params
    const outcome = await recalculateAttemptResult(id, {
      userId: actor.userId,
      role: actor.platformRole ?? actor.role,
    })
    return NextResponse.json(outcome)
  } catch (error) {
    return adminError(error)
  }
}

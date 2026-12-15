import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { flagAttemptResult, unflagAttemptResult } from '@/lib/cbt/admin-incidents'
import { adminError, isActor, parseBody, requireActor } from '@/lib/qbank/route-helpers'

/**
 * POST   /api/admin/cbt/attempts/:id/flag   — flag a submitted result for
 *                                             review (Prompt 21).
 * DELETE /api/admin/cbt/attempts/:id/flag   — clear the review flag.
 *
 * Flagging never changes the stored result; it marks the row for the review
 * queue and writes an examination audit event. `cbt.attempts.admin` gates
 * both directions.
 */
export const dynamic = 'force-dynamic'

const flagSchema = z.object({
  reason: z.string().trim().min(3).max(500),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'cbt.attempts.admin')
    if (!isActor(actor)) return actor

    const { id } = await params
    const body = await parseBody(request, flagSchema)
    if (body instanceof NextResponse) return body

    const outcome = await flagAttemptResult(id, body.reason, {
      userId: actor.userId,
      role: actor.platformRole ?? actor.role,
    })
    return NextResponse.json(outcome)
  } catch (error) {
    return adminError(error)
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'cbt.attempts.admin')
    if (!isActor(actor)) return actor

    const { id } = await params
    const outcome = await unflagAttemptResult(id, {
      userId: actor.userId,
      role: actor.platformRole ?? actor.role,
    })
    return NextResponse.json(outcome)
  } catch (error) {
    return adminError(error)
  }
}

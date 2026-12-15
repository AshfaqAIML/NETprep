import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { disableQuestionForFutureTests } from '@/lib/cbt/admin-incidents'
import { invalidateCbtPoolCache } from '@/lib/cbt/metadata-cache'
import { adminError, isActor, parseBody, requireActor } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/cbt/questions/:id/disable — archive a defective question
 * so no FUTURE paper allocates it (Prompt 21).
 *
 * Allocation only reads status=published, so archiving is the exact "disable
 * for future tests" semantics. Every attempt already delivered keeps its
 * frozen paper untouched — historical examinations are never edited, and
 * the returned `previouslyDelivered` count tells the administrator how many
 * submitted results may deserve a review flag (through the separate
 * flag-attempts endpoint). Audited; `qbank.lifecycle` gated. The in-app
 * action also invalidates this instance's pool cache so availability
 * statistics drop the question immediately.
 */
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  reason: z.string().trim().min(3).max(500),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.lifecycle')
    if (!isActor(actor)) return actor

    const { id } = await params
    const body = await parseBody(request, bodySchema)
    if (body instanceof NextResponse) return body

    const outcome = await disableQuestionForFutureTests(id, body.reason, {
      userId: actor.userId,
      role: actor.platformRole ?? actor.role,
    })
    if (outcome.disabled) invalidateCbtPoolCache()
    return NextResponse.json(outcome)
  } catch (error) {
    return adminError(error)
  }
}

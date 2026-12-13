import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { applyWorkflowAction } from '@/lib/qbank/admin-service'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/qbank/questions/[id]/status — one audited workflow action:
 * submit-review | approve | reject | reset | archive | restore.
 * Lifecycle actions (archive / restore) additionally require qbank.lifecycle.
 */
const bodySchema = z.object({
  action: z.enum(['submit-review', 'approve', 'reject', 'reset', 'archive', 'restore']),
  notes: z.string().max(2000).optional(),
})

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const body = await parseBody(request, bodySchema)
    if (body instanceof NextResponse) return body

    const permission =
      body.action === 'archive' || body.action === 'restore' ? 'qbank.lifecycle' : 'qbank.review'
    const actor = await requireActor(request, permission)
    if (!isActor(actor)) return actor

    const { id } = await context.params
    const outcome = await applyWorkflowAction(id, body.action, actor, body.notes)
    return NextResponse.json(outcome, { status: outcome.ok ? 200 : 409 })
  } catch (error) {
    return adminError(error)
  }
}

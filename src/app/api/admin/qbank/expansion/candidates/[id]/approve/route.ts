import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'
import { approveCandidate, ExpansionError } from '@/lib/qbank/expansion/service'

/**
 * POST /api/admin/qbank/expansion/candidates/[id]/approve — the single
 * human approval (workflow step 13). Deliberately accepts exactly ONE
 * candidate id: generated content has no bulk publish path. The candidate is
 * imported as a draft question carrying its verification evidence, the
 * standard verify action re-runs the harness, and the row is submitted to
 * the audited review queue where editorial publication happens.
 */
const bodySchema = z.object({
  notes: z.string().max(2000).optional(),
})

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const body = await parseBody(request, bodySchema)
    if (body instanceof NextResponse) return body

    const actor = await requireActor(request, 'qbank.review')
    if (!isActor(actor)) return actor

    const { id } = await context.params
    const outcome = await approveCandidate(id, actor, body.notes)
    return NextResponse.json({ ok: true, ...outcome })
  } catch (error) {
    if (error instanceof ExpansionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return adminError(error)
  }
}

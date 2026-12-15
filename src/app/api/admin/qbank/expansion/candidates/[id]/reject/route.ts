import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'
import { rejectCandidate, ExpansionError } from '@/lib/qbank/expansion/service'

/**
 * POST /api/admin/qbank/expansion/candidates/[id]/reject — editorial
 * rejection of a staged or failed candidate with reviewer notes.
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
    await rejectCandidate(id, actor, body.notes)
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof ExpansionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return adminError(error)
  }
}

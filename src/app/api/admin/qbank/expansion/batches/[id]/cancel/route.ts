import { NextRequest, NextResponse } from 'next/server'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { cancelBatch, ExpansionError } from '@/lib/qbank/expansion/service'

/**
 * POST /api/admin/qbank/expansion/batches/[id]/cancel — cancel a queued or
 * running batch (audited; staged candidates stay for reviewer action).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.author')
    if (!isActor(actor)) return actor
    const { id } = await context.params
    const batch = await cancelBatch(id, actor)
    return NextResponse.json({ batch })
  } catch (error) {
    if (error instanceof ExpansionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return adminError(error)
  }
}

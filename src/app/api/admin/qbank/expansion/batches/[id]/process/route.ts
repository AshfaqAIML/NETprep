import { NextRequest, NextResponse } from 'next/server'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import {
  processBatchChunk,
  EXPANSION_CHUNK_SIZE,
  ExpansionError,
} from '@/lib/qbank/expansion/service'

/**
 * POST /api/admin/qbank/expansion/batches/[id]/process — advance a running
 * batch by one asynchronous chunk (bounded work per request, progress
 * tracked on the batch row; safe to re-call until remaining = 0).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.author')
    if (!isActor(actor)) return actor
    const { id } = await context.params
    const outcome = await processBatchChunk(id, EXPANSION_CHUNK_SIZE)
    return NextResponse.json(outcome)
  } catch (error) {
    if (error instanceof ExpansionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return adminError(error)
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { getBatchDetail, ExpansionError } from '@/lib/qbank/expansion/service'

/**
 * GET /api/admin/qbank/expansion/batches/[id] — batch detail with all
 * candidates, per-stage gate results and live imported-question status.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor
    const { id } = await context.params
    const detail = await getBatchDetail(id)
    return NextResponse.json(detail)
  } catch (error) {
    if (error instanceof ExpansionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return adminError(error)
  }
}

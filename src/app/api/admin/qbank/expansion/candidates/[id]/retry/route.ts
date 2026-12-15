import { NextRequest, NextResponse } from 'next/server'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { retryCandidate, ExpansionError } from '@/lib/qbank/expansion/service'

/**
 * POST /api/admin/qbank/expansion/candidates/[id]/retry — re-run a failed
 * candidate through all five stage gates with a fresh deterministic seed
 * (retryable failures per the prompt's performance requirements).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.author')
    if (!isActor(actor)) return actor
    const { id } = await context.params
    await retryCandidate(id, actor)
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof ExpansionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return adminError(error)
  }
}

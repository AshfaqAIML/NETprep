import { NextRequest, NextResponse } from 'next/server'
import { verifyStoredQuestion } from '@/lib/qbank/admin-service'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/qbank/questions/[id]/verify — re-run the technical
 * verification harness (structural validation + executable answer checks)
 * and persist the verification status. Reviewers and admins only.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.verify')
    if (!isActor(actor)) return actor

    const { id } = await context.params
    const outcome = await verifyStoredQuestion(id, actor)
    if ('error' in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: 404 })
    }
    return NextResponse.json(outcome)
  } catch (error) {
    return adminError(error)
  }
}

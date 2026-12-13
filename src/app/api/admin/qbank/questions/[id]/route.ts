import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { updateQuestion } from '@/lib/qbank/question-repo'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET   /api/admin/qbank/questions/[id] — full detail (answer keys gated).
 * PATCH /api/admin/qbank/questions/[id] — audited edit through the repo.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.answerKeys')
    if (!isActor(actor)) return actor

    const { id } = await context.params
    const row = await db.question.findUnique({
      where: { id },
      include: { bank: { select: { code: true, name: true } }, topic: { select: { name: true } } },
    })
    if (!row) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }
    return NextResponse.json({ question: row })
  } catch (error) {
    return adminError(error)
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.author')
    if (!isActor(actor)) return actor

    const { id } = await context.params
    const body = await request.json()
    const updated = await updateQuestion(id, body, {
      actorId: actor.userId,
      source: 'admin',
      changeKind: 'updated',
      changeSummary: `edited by ${actor.email}`,
    })
    return NextResponse.json({ updated })
  } catch (error) {
    return adminError(error)
  }
}

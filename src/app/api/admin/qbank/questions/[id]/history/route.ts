import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/qbank/questions/[id]/history — append-only revision
 * snapshots (the auditable restore point for any point in time).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const { id } = await context.params
    const revisions = await db.questionRevision.findMany({
      where: { questionId: id },
      orderBy: { createdAt: 'asc' },
    })
    if (revisions.length === 0) {
      const exists = await db.question.findUnique({ where: { id }, select: { id: true } })
      if (!exists) return NextResponse.json({ error: 'Question not found' }, { status: 404 })
    }
    return NextResponse.json({ revisions, count: revisions.length })
  } catch (error) {
    return adminError(error)
  }
}

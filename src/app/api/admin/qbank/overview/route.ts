import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/qbank/overview — question-bank dashboard (Prompt 9).
 * Staff-only: totals by status, source type, paper, bank and review queue.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const [byStatus, bySourceType, byPaper, banks, reviewQueue] = await Promise.all([
      db.question.groupBy({ by: ['status'], _count: { _all: true } }),
      db.question.groupBy({ by: ['sourceType'], _count: { _all: true } }),
      db.question.groupBy({ by: ['paper'], _count: { _all: true } }),
      db.questionBank.findMany({
        select: {
          code: true,
          name: true,
          family: true,
          status: true,
          _count: { select: { questions: true } },
        },
        orderBy: { code: 'asc' },
      }),
      db.question.count({ where: { status: 'review' } }),
    ])

    return NextResponse.json({
      actor: { email: actor.email, role: actor.role },
      totals: {
        questions: byStatus.reduce((sum, row) => sum + row._count._all, 0),
        reviewQueue,
        deliverable:
          byStatus.find((row) => row.status === 'published')?._count._all ?? 0,
      },
      byStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
      bySourceType: Object.fromEntries(bySourceType.map((row) => [row.sourceType, row._count._all])),
      byPaper: Object.fromEntries(byPaper.map((row) => [row.paper, row._count._all])),
      banks,
    })
  } catch (error) {
    return adminError(error)
  }
}

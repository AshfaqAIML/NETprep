import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/qbank/defect-reports — candidate defect reports (Prompt 16).
 *
 * Staff-only (qbank.read). Supports ?status=open|resolved|dismissed and
 * ?questionId=. Reports are editorial metadata: they never mutate frozen
 * attempts, but they point at live bank rows so staff can act.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const questionId = url.searchParams.get('questionId')

    const where: Record<string, unknown> = {}
    if (status === 'open' || status === 'resolved' || status === 'dismissed') {
      where.status = status
    }
    if (questionId) where.questionId = questionId

    const [reports, totals] = await Promise.all([
      db.questionDefectReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 200,
        include: {
          question: {
            select: {
              id: true,
              questionCode: true,
              questionText: true,
              status: true,
              verified: true,
            },
          },
        },
      }),
      db.questionDefectReport.groupBy({ by: ['status'], _count: { _all: true } }),
    ])

    return NextResponse.json({
      actor: { email: actor.email, role: actor.role },
      reports: reports.map((report) => ({
        id: report.id,
        userId: report.userId,
        questionId: report.questionId,
        questionCode: report.question?.questionCode ?? report.questionCode ?? null,
        attemptId: report.attemptId,
        profileCode: report.profileCode,
        category: report.category,
        detail: report.detail,
        questionText: report.questionText,
        status: report.status,
        resolution: report.resolution,
        resolvedBy: report.resolvedBy,
        resolvedAt: report.resolvedAt?.toISOString() ?? null,
        createdAt: report.createdAt.toISOString(),
        question: report.question
          ? {
              id: report.question.id,
              status: report.question.status,
              verified: report.question.verified,
              excerpt: report.question.questionText.slice(0, 160),
            }
          : null,
      })),
      totals: Object.fromEntries(totals.map((row) => [row.status, row._count._all])),
    })
  } catch (error) {
    return adminError(error)
  }
}

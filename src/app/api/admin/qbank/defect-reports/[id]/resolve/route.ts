import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { recordExamAudit } from '@/lib/cbt/audit'

/**
 * POST /api/admin/qbank/defect-reports/[id]/resolve — close a defect
 * report as `resolved` or `dismissed` (Prompt 16).
 *
 * Requires qbank.review (the same permission as review-queue actions):
 * deciding what happens to a reported question is an editorial call. The
 * action only updates the report row; fixing the bank question itself goes
 * through the normal question-edit workflow, keeping result immutability
 * and score auditability intact.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.review')
    if (!isActor(actor)) return actor

    const { id } = await params
    const body = (await request.json().catch(() => null)) as
      | { status?: string; resolution?: string }
      | null
    const status = body?.status === 'dismissed' ? 'dismissed' : 'resolved'
    const resolution = (body?.resolution ?? '').trim().slice(0, 2000)

    const existing = await db.questionDefectReport.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json(
        { error: 'Defect report not found', code: 'REPORT_NOT_FOUND' },
        { status: 404 },
      )
    }

    const report = await db.questionDefectReport.update({
      where: { id },
      data: {
        status,
        resolution: resolution || (status === 'resolved' ? 'Addressed' : 'Dismissed'),
        resolvedBy: actor.email,
        resolvedAt: new Date(),
      },
    })

    await recordExamAudit({
      actorId: actor.userId,
      actorRole: actor.role,
      action: status === 'resolved' ? 'defect_report.resolved' : 'defect_report.dismissed',
      entityType: 'Question',
      entityId: report.questionId,
      payload: {
        reportId: report.id,
        resolution: report.resolution,
      },
    })

    return NextResponse.json({
      report: {
        id: report.id,
        status: report.status,
        resolution: report.resolution,
        resolvedBy: report.resolvedBy,
        resolvedAt: report.resolvedAt?.toISOString() ?? null,
      },
    })
  } catch (error) {
    return adminError(error)
  }
}

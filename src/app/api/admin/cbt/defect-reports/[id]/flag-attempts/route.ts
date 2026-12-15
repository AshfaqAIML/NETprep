import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { flagAttemptsForQuestion } from '@/lib/cbt/admin-incidents'
import { QbankAdminError } from '@/lib/qbank/admin-auth'
import { adminError, isActor, parseBody, requireActor } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/cbt/defect-reports/:id/flag-attempts — given a question
 * defect report, flag every submitted attempt that delivered the complained
 * about question for review (Prompt 21 — "flag affected results for
 * review").
 *
 * The scan is bounded (default 200, max 500 attempts) and only touches the
 * review marker: stored results are never edited, and one audit event per
 * attempt records who flagged what and why.
 */
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
  limit: z.number().int().min(1).max(500).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'cbt.attempts.admin')
    if (!isActor(actor)) return actor

    const { id } = await params
    const body = await parseBody(request, bodySchema)
    if (body instanceof NextResponse) return body

    const report = await db.questionDefectReport.findUnique({ where: { id } })
    if (!report) {
      throw new QbankAdminError(404, 'DEFECT_REPORT_NOT_FOUND', 'Defect report not found')
    }

    const reason =
      body.reason ??
      `Defect report ${report.id} (${report.category}): ${report.detail.slice(0, 300)}`.slice(0, 500)

    const outcome = await flagAttemptsForQuestion(
      report.questionId,
      reason,
      { userId: actor.userId, role: actor.platformRole ?? actor.role },
      { limit: body.limit },
    )
    return NextResponse.json({
      ...outcome,
      questionId: report.questionId,
      reason,
    })
  } catch (error) {
    return adminError(error)
  }
}

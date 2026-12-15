import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { cbtDefectReportSchema } from '@/lib/cbt/schemas'
import { fileDefectReport } from '@/lib/cbt/result-analytics'
import { guardRequest, readJsonBody } from '@/lib/security'

/**
 * Report a defective question from the result review screen (Prompt 16).
 *
 * The candidate may only report a question that was actually delivered in
 * the referenced attempt (checked against the frozen snapshot), and the
 * report never modifies the attempt, its result or the bank row — it
 * routes editorial attention and keeps its own snapshot of the complaint.
 * One report per (user, question, attempt); re-filing updates the report.
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP reporting throttle
 * (anti-spam for a free-text endpoint), a strict zod schema and size cap,
 * plus an audit event per filed report.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.report',
      auditAction: 'defect.report',
      auditCategory: 'exams',
      targetKind: 'questionDefectReport',
      targetId: id,
    })
    if (!guard.ok) return guard.response

    const identity = await getCbtIdentity()
    const body = await readJsonBody(request, cbtDefectReportSchema, 'cbt.report')

    const filed = await fileDefectReport(identity, id, {
      questionId: body.questionId,
      category: body.category,
      detail: body.detail,
    })
    return NextResponse.json(filed)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

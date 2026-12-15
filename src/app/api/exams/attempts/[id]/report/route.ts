import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { fileDefectReport } from '@/lib/cbt/result-analytics'

/**
 * Report a defective question from the result review screen (Prompt 16).
 *
 * The candidate may only report a question that was actually delivered in
 * the referenced attempt (checked against the frozen snapshot), and the
 * report never modifies the attempt, its result or the bank row — it
 * routes editorial attention and keeps its own snapshot of the complaint.
 * One report per (user, question, attempt); re-filing updates the report.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const identity = await getCbtIdentity()
    const body = (await request.json().catch(() => null)) as
      | { questionId?: string; category?: string; detail?: string }
      | null
    if (!body?.questionId || !body.category) {
      return NextResponse.json(
        { error: 'questionId and category are required', code: 'BAD_REQUEST' },
        { status: 400 },
      )
    }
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

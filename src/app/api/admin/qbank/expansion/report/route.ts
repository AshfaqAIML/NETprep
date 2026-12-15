import { NextRequest, NextResponse } from 'next/server'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { expansionReport } from '@/lib/qbank/expansion/service'

/**
 * GET /api/admin/qbank/expansion/report — the Prompt-13 report block:
 * totals, pending review, approved, rejected, question-type and difficulty
 * distributions, duplicate rate, verification failure rate and syllabus
 * gaps per bank (against the manifest targets).
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor
    const report = await expansionReport()
    return NextResponse.json(report)
  } catch (error) {
    return adminError(error)
  }
}

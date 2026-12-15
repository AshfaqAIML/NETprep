import { NextRequest, NextResponse } from 'next/server'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'
import { releaseManagedExamResults } from '@/lib/exam-builder/managed-exams'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/exams/[id]/release-results — stamp the manual result
 * release so withheld results become visible to candidates.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'examdef.results.release')
    if (!isActor(actor)) return actor
    const { id } = await params
    const exam = await releaseManagedExamResults(actor, id)
    return NextResponse.json({ exam })
  } catch (error) {
    return adminError(error)
  }
}

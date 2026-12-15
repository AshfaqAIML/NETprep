import { NextRequest, NextResponse } from 'next/server'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'
import { archiveManagedExam } from '@/lib/exam-builder/managed-exams'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/exams/[id]/archive — stop future starts. Live attempts
 * continue on their frozen papers and finish normally.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.lifecycle')
    if (!isActor(actor)) return actor
    const { id } = await params
    const exam = await archiveManagedExam(actor, id)
    return NextResponse.json({ exam })
  } catch (error) {
    return adminError(error)
  }
}

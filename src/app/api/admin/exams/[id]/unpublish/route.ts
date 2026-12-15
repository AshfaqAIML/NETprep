import { NextRequest, NextResponse } from 'next/server'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'
import { unpublishManagedExam } from '@/lib/exam-builder/managed-exams'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/exams/[id]/unpublish — return a live exam to draft, only
 * while no candidate has ever attempted it (attempts pin the configuration).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'examdef.publish')
    if (!isActor(actor)) return actor
    const { id } = await params
    const exam = await unpublishManagedExam(actor, id)
    return NextResponse.json({ exam })
  } catch (error) {
    return adminError(error)
  }
}

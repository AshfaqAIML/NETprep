import { NextRequest, NextResponse } from 'next/server'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'
import { publishManagedExam } from '@/lib/exam-builder/managed-exams'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/exams/[id]/publish — freeze the draft blueprint into the
 * protected snapshot and open (or schedule) the examination. Fails with a
 * requirement report when today's pool cannot satisfy the blueprint.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'qbank.lifecycle')
    if (!isActor(actor)) return actor
    const { id } = await params
    const exam = await publishManagedExam(actor, id)
    return NextResponse.json({ exam })
  } catch (error) {
    return adminError(error)
  }
}

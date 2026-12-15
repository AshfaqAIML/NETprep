import { NextRequest, NextResponse } from 'next/server'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'
import { previewManagedExam } from '@/lib/exam-builder/managed-exams'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/exams/[id]/preview?seed=123 — assemble a real paper from
 * the blueprint (snapshot for live exams, draft otherwise) without
 * persisting anything. The same seed always reproduces the same paper.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'examdef.read')
    if (!isActor(actor)) return actor
    const { id } = await params
    const seedParam = request.nextUrl.searchParams.get('seed')
    const seed = seedParam !== null && /^\d+$/.test(seedParam) ? Number(seedParam) : undefined
    return NextResponse.json({ preview: await previewManagedExam(id, seed) })
  } catch (error) {
    return adminError(error)
  }
}

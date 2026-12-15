import { NextRequest } from 'next/server'
import { getCbtProfileDetail } from '@/lib/cbt/catalogue'
import {
  resolveV1Identity,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'

/**
 * GET /api/cbt/v1/exams/{examId}/eligibility — candidate eligibility for
 * one examination: whether a session may be created right now, the
 * requirement shortfalls when it may not, and any active (resumable)
 * session. Purely derived from the same availability machinery the
 * in-app start gate uses.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ examId: string }> },
) {
  try {
    const { examId } = await params
    const { identity } = await resolveV1Identity(request)
    const detail = await getCbtProfileDetail(identity, examId)
    return v1Json(request, {
      examCode: examId,
      eligible: detail.availability.available,
      startable: detail.availability.available,
      availability: detail.availability,
      activeAttempt: detail.activeAttempt,
      candidate: detail.candidate,
    })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

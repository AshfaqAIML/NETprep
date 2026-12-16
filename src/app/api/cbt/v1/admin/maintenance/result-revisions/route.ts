import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { authorizeResultRevision, listResultRevisions } from '@/lib/cbt/maintenance'

/**
 * Auditable result revisions (Prompt 26).
 *
 * GET  /api/cbt/v1/admin/maintenance/result-revisions?attemptId= — all
 *      revisions of one attempt, oldest first (qbank.read);
 * POST /api/cbt/v1/admin/maintenance/result-revisions — authorize an
 *      enumerated correction (revised answer key / dropped question) of a
 *      SUBMITTED attempt (qbank.lifecycle). The recomputation replays the
 *      frozen responses against the frozen paper with only the corrected
 *      entries applied; the original ExamAttempt row is NEVER rewritten —
 *      before/after/delta persist as a separate ResultRevision row.
 */
export async function GET(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const attemptId = request.nextUrl.searchParams.get('attemptId')
    if (!attemptId) {
      return v1Json(
        request,
        { error: 'attemptId is required', code: 'INVALID_REQUEST' },
        400,
      )
    }
    const revisions = await listResultRevisions(attemptId)
    return v1Json(request, { revisions, count: revisions.length })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireV1Admin(request, 'qbank.lifecycle')
    const body: unknown = await request.json().catch(() => null)
    const revision = await authorizeResultRevision(body, {
      id: actor.userId,
      role: actor.role,
    })
    return v1Json(request, revision, 201)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

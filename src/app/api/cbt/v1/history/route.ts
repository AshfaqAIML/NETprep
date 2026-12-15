import { NextRequest } from 'next/server'
import { getExaminationHistory } from '@/lib/cbt/dashboard'
import {
  resolveV1Identity,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { historyQuerySchema } from '@/lib/cbt/v1/service'

/**
 * GET /api/cbt/v1/history?limit=&offset= — the candidate's examination
 * history through the same history read model the in-app dashboard uses:
 * stored-snapshot figures, release gating, pagination metadata.
 */
export async function GET(request: NextRequest) {
  try {
    const { identity } = await resolveV1Identity(request)
    const query = historyQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    )
    const page = await getExaminationHistory(
      identity.userId,
      new Date(),
      query.limit,
      query.offset,
    )
    return v1Json(request, {
      history: page.history,
      total: page.total,
      truncated: page.truncated,
      limit: query.limit,
      offset: query.offset,
    })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

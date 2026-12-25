import { NextRequest } from 'next/server'
import { getCbtCatalogue } from '@/lib/cbt/catalogue'
import {
  resolveV1Identity,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'

/**
 * GET /api/cbt/v1/exams — examination discovery and listing.
 *
 * Returns the same catalogue the in-app flow shows: published profile
 * entries with availability, upcoming examinations and managed exams.
 * Identity: Bearer identity assertion or the CS Prep session.
 */
export async function GET(request: NextRequest) {
  try {
    const { identity } = await resolveV1Identity(request)
    const catalogue = await getCbtCatalogue(identity)
    return v1Json(request, catalogue)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

import { NextRequest } from 'next/server'
import { z } from 'zod'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { buildYearlyReport } from '@/lib/cbt/maintenance'

/**
 * Year-over-year maintenance report (Prompt 26).
 *
 * GET /api/cbt/v1/admin/maintenance/yearly-report?family=UGC_NET&examYear=2027
 *
 * Assembles the six report sections the annual workflow requires:
 * syllabus changes, question coverage, PYQ availability, question
 * quality, examination patterns and candidate performance. Read-only
 * (qbank.read) — reporting never mutates maintenance state or results.
 */
const querySchema = z.object({
  family: z.enum(['UGC_NET', 'GATE']),
  examYear: z.coerce.number().int().min(2000).max(2100),
})

export async function GET(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const parsed = querySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    )
    const report = await buildYearlyReport(parsed)
    return v1Json(request, report)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

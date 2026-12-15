import { NextRequest, NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import {
  getSimulatorCatalogue,
  getSimulatorProfileDetail,
} from '@/lib/cbt/simulator'

/**
 * Simulation mode (Prompt 17) — the exam-centre-style pre-examination data.
 *
 * GET /api/exams/simulator
 *   Landing data: welcome text, disclaimer and one card per full-length
 *   simulation profile, each carrying the same availability and
 *   active-attempt information the mock-test catalogue shows.
 *
 * GET /api/exams/simulator?code=UGC-NET-DEC-2026
 *   The full pre-exam gate for one profile: simulator welcome, exam pattern
 *   facts, time-and-marks facts and the profile's frozen instructions, on
 *   top of the ordinary engine profile detail.
 *
 * Starting a simulation is deliberately NOT a separate endpoint: the client
 * posts the profile code to /api/exams/attempts — the same engine start
 * path, session model, persistence and evaluator as every mock exam.
 */
export async function GET(request: NextRequest) {
  try {
    const identity = await getCbtIdentity()
    const code = request.nextUrl.searchParams.get('code')?.trim()
    if (code) {
      const detail = await getSimulatorProfileDetail(identity, code)
      return NextResponse.json(detail)
    }
    const catalogue = await getSimulatorCatalogue(identity)
    return NextResponse.json(catalogue)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

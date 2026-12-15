import { NextResponse } from 'next/server'
import { getAttemptResult } from '@/lib/cbt/attempt'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'

async function GET_result(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const identity = await getCbtIdentity()
    const result = await getAttemptResult(id, identity.userId)
    return NextResponse.json({ result })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.attempt.result', () => GET_result(request, context))
}

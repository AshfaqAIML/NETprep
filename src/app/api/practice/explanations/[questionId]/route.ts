import { NextResponse } from 'next/server'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { getOrCreateAiExplanation } from '@/lib/cbt/adaptive/ai-explanation'

/**
 * AI-assisted explanation for one released question (Prompt 25). The payload
 * is explicitly labelled AI-generated, never replaces the verified answer
 * key, and a flagged explanation is withheld pending human review.
 */
async function GET_explanation(
  _request: Request,
  { params }: { params: Promise<{ questionId: string }> },
) {
  try {
    const { questionId } = await params
    const explanation = await getOrCreateAiExplanation(questionId)
    return NextResponse.json({ explanation })
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ questionId: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.practice.explanation.read', () =>
    GET_explanation(request, context),
  )
}

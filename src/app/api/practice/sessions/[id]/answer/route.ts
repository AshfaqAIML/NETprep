import { NextResponse } from 'next/server'
import { getCbtIdentity } from '@/lib/cbt/candidate'
import { cbtErrorResponse } from '@/lib/cbt/http'
import { withHttpMetrics } from '@/lib/cbt/metrics'
import { answerPracticeItem } from '@/lib/cbt/adaptive/session'
import { guardRequest } from '@/lib/security'

/**
 * Commit one practice answer. The verified key, the editorial explanation and
 * the outcome are returned as immediate formative feedback — practice marks
 * never touch official examination scoring.
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP answer throttling
 * and an audit event per committed answer.
 */
async function POST_answer(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const guard = await guardRequest(request, {
      rateLimit: 'cbt.practice.answer',
      auditAction: 'practice.answer',
      auditCategory: 'exams',
      targetKind: 'practiceSession',
      targetId: id,
    })
    if (!guard.ok) return guard.response

    const identity = await getCbtIdentity()
    const body = (await request.json().catch(() => null)) as {
      questionId?: string
      response?: {
        selectedOptionId?: string
        selectedOptionIds?: string[]
        numericValue?: string | number
      }
      timeSpentSec?: number
    } | null
    if (!body?.questionId || !body.response) {
      return NextResponse.json(
        { error: 'A questionId and a response are required', code: 'PRACTICE_BAD_REQUEST' },
        { status: 400 },
      )
    }
    const result = await answerPracticeItem(id, identity, {
      questionId: body.questionId,
      response: body.response,
      timeSpentSec: body.timeSpentSec,
    })
    return NextResponse.json(result)
  } catch (error) {
    return cbtErrorResponse(error)
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return withHttpMetrics('cbt.practice.sessions.answer', () => POST_answer(request, context))
}

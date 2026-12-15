import { NextRequest } from 'next/server'
import { updateQuestion } from '@/lib/qbank/question-repo'
import { applyWorkflowAction } from '@/lib/qbank/admin-service'
import {
  v1Body,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
  v1RateLimit,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { questionWorkflowSchema } from '@/lib/cbt/v1/service'

/**
 * PATCH /api/cbt/v1/admin/questions/{questionId} — update a question
 * through the audited revision repo (any status a draft workflow allows).
 *
 * POST  /api/cbt/v1/admin/questions/{questionId} — workflow action:
 * { action: submit-review | approve | reject | reset | archive | restore }.
 *
 * Body for PATCH is the question patch object; the repo's own zod contract
 * validates every editable field and answer redefinition.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> },
) {
  try {
    const { questionId } = await params
    await requireV1Admin(request, 'qbank.author')
    const raw: unknown = await request.json().catch(() => null)
    const patch =
      raw && typeof raw === 'object' && 'patch' in raw
        ? (raw as { patch: Record<string, unknown> }).patch
        : raw
    if (!patch || typeof patch !== 'object') {
      return v1Json(request, { error: 'A question patch object is required', code: 'INVALID_REQUEST' }, 400)
    }
    const revision = await updateQuestion(questionId, patch as Record<string, unknown>, {
      changeKind: 'updated',
    })
    return v1Json(request, { questionId, revision })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> },
) {
  try {
    const { questionId } = await params
    const actor = await requireV1Admin(request, 'qbank.review')
    v1RateLimit(request, 'v1.write')
    const body = await v1Body(request, questionWorkflowSchema)
    const outcome = await applyWorkflowAction(
      questionId,
      body.action,
      actor,
      body.notes,
    )
    return v1Json(
      request,
      { outcomes: [outcome] },
      outcome.ok ? 200 : 422,
    )
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

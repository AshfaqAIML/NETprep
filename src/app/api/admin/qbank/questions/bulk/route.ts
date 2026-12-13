import { NextRequest, NextResponse } from 'next/server'
import { applyWorkflowActionBulk, workflowActionSchema } from '@/lib/qbank/admin-service'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/qbank/questions/bulk — apply one workflow action to many
 * questions (up to 200 per call). Lifecycle actions additionally require
 * qbank.lifecycle; the response carries per-row outcomes.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await parseBody(request, workflowActionSchema)
    if (body instanceof NextResponse) return body

    const permission =
      body.action === 'archive' || body.action === 'restore' ? 'qbank.lifecycle' : 'qbank.review'
    const actor = await requireActor(request, permission)
    if (!isActor(actor)) return actor

    const results = await applyWorkflowActionBulk(body, actor)
    const succeeded = results.filter((result) => result.ok).length
    return NextResponse.json({
      results,
      summary: { total: results.length, succeeded, failed: results.length - succeeded },
    })
  } catch (error) {
    return adminError(error)
  }
}

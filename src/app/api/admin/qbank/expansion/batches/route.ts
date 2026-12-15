import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'
import {
  createExpansionBatch,
  listBatches,
  ExpansionError,
} from '@/lib/qbank/expansion/service'

/**
 * GET /api/admin/qbank/expansion/batches — list generation batches.
 *
 * POST /api/admin/qbank/expansion/batches — create a batch (workflow steps
 * 1-8) and process its first chunk synchronously. Further chunks are advanced
 * by POST /batches/[id]/process (the admin UI drives it; retryable by design).
 */
const createSchema = z.object({
  examFamily: z.enum(['UGC_NET', 'GATE']),
  examName: z.enum(['UGC NET', 'GATE CS & IT', 'GATE DS & AI']),
  profileCode: z.string().trim().max(40).nullable().optional(),
  bankCode: z.string().trim().min(1),
  templateId: z.string().trim().min(1),
  responseType: z.enum(['single', 'numeric']),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']),
  count: z.number().int().min(1).max(40),
  subtopicName: z.string().trim().max(120).nullable().optional(),
  anchorQuestionCode: z.string().trim().max(80).nullable().optional(),
  inspiredByRef: z.string().trim().max(200).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor
    const limit = Number.parseInt(
      new URL(request.url).searchParams.get('limit') ?? '40',
      10,
    )
    return NextResponse.json({ batches: await listBatches(limit) })
  } catch (error) {
    return adminError(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await parseBody(request, createSchema)
    if (body instanceof NextResponse) return body

    const actor = await requireActor(request, 'qbank.author')
    if (!isActor(actor)) return actor

    const result = await createExpansionBatch(body, actor)
    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    if (error instanceof ExpansionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return adminError(error)
  }
}

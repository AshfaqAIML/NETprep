import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { setBankStatus } from '@/lib/qbank/banks'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/qbank/banks/status — audited lifecycle transition
 * (active -> frozen -> retired; unfreeze allowed while not retired).
 * Admin-only (qbank.banks covers lifecycle ownership).
 */
const bodySchema = z.object({
  code: z.string().trim().min(1),
  status: z.enum(['active', 'frozen', 'retired']),
})

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.banks')
    if (!isActor(actor)) return actor

    const body = await parseBody(request, bodySchema)
    if (body instanceof NextResponse) return body

    const result = await setBankStatus(body.code, body.status, actor.userId)
    return NextResponse.json(result)
  } catch (error) {
    return adminError(error)
  }
}

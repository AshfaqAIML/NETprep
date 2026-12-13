import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { assignQuestionsToBank } from '@/lib/qbank/banks'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/qbank/banks/assign — idempotent bulk assignment of
 * legacy-pool questions into a bank. Audited; dryRun supported.
 */
const bodySchema = z.object({
  bankCode: z.string().trim().min(1),
  where: z.record(z.string(), z.unknown()),
  onlyUnassigned: z.boolean().optional(),
  dryRun: z.boolean().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.banks')
    if (!isActor(actor)) return actor

    const body = await parseBody(request, bodySchema)
    if (body instanceof NextResponse) return body

    const result = await assignQuestionsToBank({
      bankCode: body.bankCode,
      where: body.where,
      onlyUnassigned: body.onlyUnassigned,
      dryRun: body.dryRun,
      actorId: actor.userId,
    })
    return NextResponse.json(result)
  } catch (error) {
    return adminError(error)
  }
}

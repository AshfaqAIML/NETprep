import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { ensureBank, listBanks, bankStats } from '@/lib/qbank/banks'
import { requireActor, isActor, adminError, parseBody } from '@/lib/qbank/route-helpers'

/**
 * GET  /api/admin/qbank/banks — list banks (optionally ?stats=code for one)
 * POST /api/admin/qbank/banks — ensure (create or update) a bank
 * Staff-only; creation is audited through ensureBank.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const statsFor = new URL(request.url).searchParams.get('stats')
    if (statsFor) {
      return NextResponse.json({ stats: await bankStats(statsFor) })
    }
    return NextResponse.json({ banks: await listBanks() })
  } catch (error) {
    return adminError(error)
  }
}

const createBody = z.object({
  code: z.string().trim().regex(/^[a-z0-9-]+$/, 'lowercase kebab-case bank code'),
  name: z.string().trim().min(1),
  family: z.enum(['UGC_NET', 'GATE']),
  subjectCode: z.string().trim().nullable().optional(),
  description: z.string().default(''),
  sourceType: z.enum(['original', 'licensed', 'imported', 'community']).default('original'),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.banks')
    if (!isActor(actor)) return actor

    const body = await parseBody(request, createBody)
    if (body instanceof NextResponse) return body

    const result = await ensureBank(body, actor.userId)
    return NextResponse.json(result, { status: result.created ? 201 : 200 })
  } catch (error) {
    return adminError(error)
  }
}

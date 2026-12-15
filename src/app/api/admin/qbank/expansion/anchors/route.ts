import { NextRequest, NextResponse } from 'next/server'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { listVariantAnchors } from '@/lib/qbank/expansion/service'

/**
 * GET /api/admin/qbank/expansion/anchors?bank=ugc-net-original — published
 * questions usable as variant anchors (their subtopic or tags hit a template).
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor
    const bank = new URL(request.url).searchParams.get('bank')?.trim()
    if (!bank) {
      return NextResponse.json({ error: 'bank query parameter is required' }, { status: 400 })
    }
    const anchors = await listVariantAnchors(bank)
    return NextResponse.json({ anchors })
  } catch (error) {
    return adminError(error)
  }
}

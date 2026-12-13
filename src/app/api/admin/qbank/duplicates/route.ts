import { NextRequest, NextResponse } from 'next/server'
import { findContentDuplicates } from '@/lib/qbank/question-repo'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/qbank/duplicates — duplicate detection by content
 * fingerprint across non-archived questions.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const limit = Math.min(
      500,
      Math.max(1, Number.parseInt(new URL(request.url).searchParams.get('limit') ?? '100', 10) || 100),
    )
    const duplicates = await findContentDuplicates(limit)
    return NextResponse.json({
      duplicates,
      count: duplicates.length,
      note:
        'Duplicate fingerprints are computed from normalised stem and option content; resolve by editing or archiving the redundant row.',
    })
  } catch (error) {
    return adminError(error)
  }
}

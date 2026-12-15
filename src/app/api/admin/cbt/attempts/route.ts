import { NextResponse, type NextRequest } from 'next/server'
import { listAdminAttempts } from '@/lib/cbt/admin-incidents'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/cbt/attempts — paginated examination-attempt register for
 * incident investigation (Prompt 21). Filters: status, family, profileCode,
 * flagged, search (candidate name/id, user id, profile code).
 *
 * `cbt.attempts.admin` gates the read: the register carries candidate
 * names and roll numbers, so plain content permissions do not grant it.
 */
export const dynamic = 'force-dynamic'

const STATUSES = new Set(['in_progress', 'submitted', 'abandoned'])
const FAMILIES = new Set(['UGC_NET', 'GATE'])

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'cbt.attempts.admin')
    if (!isActor(actor)) return actor

    const params = request.nextUrl.searchParams
    const statusParam = params.get('status')
    const familyParam = params.get('family')

    const attempts = await listAdminAttempts({
      status:
        statusParam && STATUSES.has(statusParam)
          ? (statusParam as 'in_progress' | 'submitted' | 'abandoned')
          : undefined,
      family:
        familyParam && FAMILIES.has(familyParam)
          ? (familyParam as 'UGC_NET' | 'GATE')
          : undefined,
      profileCode: params.get('profileCode') ?? undefined,
      flagged: params.get('flagged') === 'true',
      search: params.get('search')?.trim() || undefined,
      limit: Number(params.get('limit')) || 25,
      offset: Number(params.get('offset')) || 0,
    })
    return NextResponse.json(attempts)
  } catch (error) {
    return adminError(error)
  }
}

import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/cbt/audit — read-only audit feeds for the administrative
 * control centre (Prompt 21, module 11): examination audit events
 * (publishes, flags, recalculations, question lifecycle) and the
 * platform security log (auth outcomes, denials, abuse trips).
 *
 * `audit.read` gated; paginated; newest first.
 */
export const dynamic = 'force-dynamic'

const FEEDS = new Set(['exam', 'security'])

export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'audit.read')
    if (!isActor(actor)) return actor

    const params = request.nextUrl.searchParams
    const feed = params.get('feed') ?? 'exam'
    if (!FEEDS.has(feed)) {
      return NextResponse.json({ error: `Unknown audit feed: ${feed}` }, { status: 400 })
    }
    const limit = Math.max(1, Math.min(Number(params.get('limit')) || 50, 200))
    const offset = Math.max(0, Number(params.get('offset')) || 0)

    if (feed === 'exam') {
      const [total, rows] = await Promise.all([
        db.examAuditEvent.count(),
        db.examAuditEvent.findMany({
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset,
        }),
      ])
      return NextResponse.json({
        feed,
        total,
        limit,
        offset,
        events: rows.map((row) => ({
          id: row.id,
          actorId: row.actorId,
          actorRole: row.actorRole,
          action: row.action,
          entityType: row.entityType,
          entityId: row.entityId,
          payloadJson: row.payloadJson,
          createdAt: row.createdAt.toISOString(),
        })),
      })
    }

    const [total, rows] = await Promise.all([
      db.securityAuditLog.count(),
      db.securityAuditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
        // Security events can be high-volume; the feed exposes the fields
        // an administrator investigates from, never raw IPs (only hashes).
        select: {
          id: true,
          createdAt: true,
          category: true,
          action: true,
          outcome: true,
          severity: true,
          actorId: true,
          actorRole: true,
          targetKind: true,
          targetId: true,
          metadata: true,
        },
      }),
    ])
    return NextResponse.json({
      feed,
      total,
      limit,
      offset,
      events: rows.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    return adminError(error)
  }
}

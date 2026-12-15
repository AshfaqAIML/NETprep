/**
 * GET /api/cbt/ops/health — deployment-grade health probe (Prompt 20).
 *
 * Deliberately public but deliberately thin: it verifies the two
 * dependencies a CBT request actually needs — the database round trip and
 * the job queue's drainable state — and reports process facts. It never
 * echoes candidate data, profile names, counts of attempts, secrets or
 * configuration values, so it can front a load balancer or an uptime
 * monitor safely.
 *
 * Status contract: 200 when the database answers within
 * CBT_HEALTH_DB_TIMEOUT_MS (default 2 s) — i.e. the instance can serve
 * examinations; 503 otherwise, with the failure reason classified so an
 * operator can tell "database unreachable" from "slow database".
 */

import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { queueDepth } from '@/lib/cbt/jobs-core'
import { cbtMetrics } from '@/lib/cbt/metrics'
import { metadataCacheStats } from '@/lib/cbt/metadata-cache'

export const dynamic = 'force-dynamic'

const DB_TIMEOUT_MS =
  Number(process.env.CBT_HEALTH_DB_TIMEOUT_MS) > 0
    ? Number(process.env.CBT_HEALTH_DB_TIMEOUT_MS)
    : 2000

async function pingDatabase(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const startedAt = Date.now()
  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('db ping timeout')), DB_TIMEOUT_MS),
      ),
    ])
    const latencyMs = Date.now() - startedAt
    cbtMetrics().observe('cbt:health:db-ping', latencyMs)
    return { ok: true, latencyMs }
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : 'unknown',
    }
  }
}

export async function GET() {
  const [ping, queue] = await Promise.all([pingDatabase(), queueDepth()])

  const body = {
    ok: ping.ok,
    service: 'cbt',
    database: {
      reachable: ping.ok,
      latencyMs: ping.latencyMs,
    },
    queue: {
      // Queue health for probing purposes: due jobs waiting in `queued`
      // mean a worker is not draining the queue. `dead` is surfaced because
      // it needs human eyes; the health endpoint only says WHETHER, not
      // what.
      due: queue.queuedDue,
      running: queue.running,
      dead: queue.dead,
    },
    runtime: {
      node: process.version,
      env: process.env.NODE_ENV ?? 'development',
      uptimeSec: Math.round(process.uptime()),
    },
    cache: {
      // Metadata cache footprint — safe operational counts only.
      entries: metadataCacheStats().entries,
      hitRatePct: metadataCacheStats().hitRate,
      ttlMs: metadataCacheStats().ttlMs,
    },
  }

  const status = ping.ok ? 200 : 503
  if (!ping.ok) {
    ;(body.database as { error?: string }).error = ping.error
  }
  return NextResponse.json(body, { status })
}

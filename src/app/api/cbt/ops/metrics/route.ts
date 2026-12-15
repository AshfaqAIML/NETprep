/**
 * GET /api/cbt/ops/metrics — monitoring snapshot (Prompt 20).
 *
 * Returns the in-process metrics registry (per-route p50/p95/p99 latency,
 * status-class counters, save-conflict counters, job-queue counters and
 * gauges), the metadata-cache effectiveness numbers, the queue depth and a
 * fresh database ping. Everything an external scraper needs to graph the
 * platform's health; nothing that identifies a candidate.
 *
 * Authorization: `Authorization: Bearer $CBT_OPS_SECRET` (or `?secret=`).
 * In non-production without a configured secret the endpoint is open —
 * matching the /api/cron/cbt-sweep convention — so local and CI runs need
 * no extra setup. In production the secret is REQUIRED: latency
 * distributions reveal the platform's load shape and must not be public.
 */

import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { queueDepth } from '@/lib/cbt/jobs-core'
import { cbtMetrics } from '@/lib/cbt/metrics'
import { metadataCacheStats } from '@/lib/cbt/metadata-cache'

export const dynamic = 'force-dynamic'

function authorized(request: Request): boolean {
  const secret = process.env.CBT_OPS_SECRET ?? process.env.CRON_SECRET
  if (secret) {
    const header = request.headers.get('authorization') ?? ''
    if (header === `Bearer ${secret}`) return true
    const url = new URL(request.url)
    return url.searchParams.get('secret') === secret
  }
  return process.env.NODE_ENV !== 'production'
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json(
      { error: 'This endpoint requires the CBT_OPS_SECRET bearer token' },
      { status: 403 },
    )
  }

  const dbPingStartedAt = Date.now()
  let database: { reachable: boolean; latencyMs: number }
  try {
    await db.$queryRaw`SELECT 1`
    database = { reachable: true, latencyMs: Date.now() - dbPingStartedAt }
  } catch {
    database = { reachable: false, latencyMs: Date.now() - dbPingStartedAt }
  }

  const registry = cbtMetrics()
  const [snapshot, queue] = await Promise.all([
    Promise.resolve(registry.snapshot()),
    queueDepth(),
  ])

  return NextResponse.json({
    ok: database.reachable,
    metrics: snapshot,
    queue,
    database,
    cache: metadataCacheStats(),
  })
}

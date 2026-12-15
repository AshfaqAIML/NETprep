/**
 * POST/GET /api/cbt/jobs/process — one queue-processing pass (Prompt 20).
 *
 * The route is the serverless-friendly way to drive the retryable job
 * queue: Vercel Cron (or any external scheduler) calls it on a schedule
 * with the same `Authorization: Bearer $CRON_SECRET` header the existing
 * `/api/cron/cbt-sweep` endpoint already uses. For deployments that can
 * host a persistent process, `scripts/worker/cbt-worker.ts` runs the same
 * `processCbtJobs` loop in-process on a tighter interval — see the
 * deployment report for when to prefer which.
 *
 * Fail closed in production: without CRON_SECRET (or CBT_OPS_SECRET) set
 * the endpoint serves only non-production environments.
 */

import { NextResponse } from 'next/server'
import { processCbtJobs } from '@/lib/cbt/jobs'
import { queueDepth } from '@/lib/cbt/jobs-core'
import { cbtLogger } from '@/lib/cbt/logger'

export const dynamic = 'force-dynamic'

const log = cbtLogger('cbt.jobs')

function authorized(request: Request): boolean {
  const secrets = [process.env.CRON_SECRET, process.env.CBT_OPS_SECRET]
  const header = request.headers.get('authorization') ?? ''
  const url = new URL(request.url)
  for (const secret of secrets) {
    if (!secret) continue
    if (header === `Bearer ${secret}`) return true
    if (url.searchParams.get('secret') === secret) return true
  }
  return process.env.NODE_ENV !== 'production'
}

async function runPass(request: Request): Promise<NextResponse> {
  if (!authorized(request)) {
    return NextResponse.json(
      { error: 'This endpoint requires the CRON_SECRET bearer token' },
      { status: 403 },
    )
  }

  let limit = 10
  const url = new URL(request.url)
  const requested = Number(url.searchParams.get('limit'))
  if (Number.isFinite(requested) && requested > 0) {
    limit = Math.min(50, Math.floor(requested))
  }

  const summary = await processCbtJobs({
    limit,
    workerId: `http-${request.method.toLowerCase()}`,
  })
  const depth = await queueDepth()
  log.info('jobs.pass-complete', { summary, depth })
  return NextResponse.json({ ok: true, summary, queue: depth })
}

export async function POST(request: Request) {
  return runPass(request)
}

export async function GET(request: Request) {
  return runPass(request)
}

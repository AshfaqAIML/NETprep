/**
 * Scheduled automatic finalization for CBT attempts (Prompt 7).
 *
 * The exam clock is server-authoritative, and a candidate whose browser
 * never returns must still have the attempt finalized. This endpoint runs
 * the expired-attempt sweeper from the platform scheduler:
 *
 * - Vercel Cron calls it daily (vercel.json) and sends
 *   `Authorization: Bearer $CRON_SECRET` automatically when the project
 *   has CRON_SECRET set;
 * - any scheduler (system cron, GitHub Actions, an uptime pinger) can call
 *   it with the same header;
 * - the same logic is available without HTTP via
 *   `bun scripts/sweep-expired-attempts.ts`.
 *
 * The endpoint fails closed: without CRON_SECRET it serves only
 * non-production environments.
 */

import { NextResponse } from 'next/server'
import { sweepExpiredAttempts } from '@/lib/cbt/attempt'

export const dynamic = 'force-dynamic'

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const header = request.headers.get('authorization') ?? ''
    if (header === `Bearer ${secret}`) return true
    const url = new URL(request.url)
    return url.searchParams.get('secret') === secret
  }
  return process.env.NODE_ENV !== 'production'
}

async function runSweep(request: Request): Promise<NextResponse> {
  if (!authorized(request)) {
    return NextResponse.json(
      { error: 'This endpoint requires the CRON_SECRET bearer token' },
      { status: 403 },
    )
  }
  const summary = await sweepExpiredAttempts()
  return NextResponse.json({ ok: true, summary })
}

export async function GET(request: Request) {
  return runSweep(request)
}

export async function POST(request: Request) {
  return runSweep(request)
}

/**
 * CLI wrapper for the expired-attempt sweeper (Prompt 7).
 *
 * Run:  bun scripts/sweep-expired-attempts.ts [--dry-run] [--limit N]
 *
 * Dry-run classifies every expired in-progress attempt (auto-submit at
 * zero, awaiting confirmation inside the grace, past-grace finalization)
 * without finalizing anything. The HTTP twin lives at
 * /api/cron/cbt-sweep (Vercel Cron, vercel.json).
 */

import { db } from '../src/lib/db'
import {
  EXPIRY_CONFIRMATION_GRACE_MS,
  sweepExpiredAttempts,
} from '../src/lib/cbt/attempt'
import { navigationForSnapshot } from '../src/lib/cbt/navigation'
import type { CbtPaperSnapshot } from '../src/lib/cbt/types'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const limitFlag = args.indexOf('--limit')
const limit =
  limitFlag !== -1 && Number.isFinite(Number(args[limitFlag + 1]))
    ? Number(args[limitFlag + 1])
    : undefined

async function classify(): Promise<void> {
  const now = new Date()
  const expired = await db.examAttempt.findMany({
    where: { status: 'in_progress', expiresAt: { lte: now } },
    orderBy: { expiresAt: 'asc' },
    take: Math.max(1, Math.min(limit ?? 200, 1000)),
  })
  let autoSubmit = 0
  let awaiting = 0
  let pastGrace = 0
  for (const row of expired) {
    try {
      const snapshot = JSON.parse(row.paperJson) as CbtPaperSnapshot
      const navigation = navigationForSnapshot(snapshot)
      if (navigation.autoSubmitOnExpiry) autoSubmit += 1
      else if (
        now.getTime() - row.expiresAt.getTime() >= EXPIRY_CONFIRMATION_GRACE_MS
      ) {
        pastGrace += 1
      } else {
        awaiting += 1
      }
    } catch {
      // Corrupt snapshot: the sweep would count it as failed.
      pastGrace += 1
    }
  }
  console.log(
    `[dry-run] expired in-progress attempts: ${expired.length} ` +
      `(finalize at zero: ${autoSubmit}, awaiting confirmation: ${awaiting}, ` +
      `past grace / unusable: ${pastGrace})`,
  )
}

;(async () => {
  if (dryRun) {
    await classify()
  } else {
    const summary = await sweepExpiredAttempts(limit ? { limit } : {})
    console.log(
      `[cbt-sweep] scanned: ${summary.scanned}, finalized: ${summary.finalized}, ` +
        `awaiting confirmation: ${summary.awaitingConfirmation}, failed: ${summary.failed}`,
    )
  }
  await db.$disconnect()
})().catch((error) => {
  console.error('[cbt-sweep] failed:', error instanceof Error ? error.message : error)
  process.exit(1)
})

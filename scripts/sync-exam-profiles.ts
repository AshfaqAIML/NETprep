/**
 * One-time and idempotent sync: TypeScript seed profiles -> ExamProfileRecord.
 *
 * Run: bun scripts/sync-exam-profiles.ts [--dry-run]
 *
 * Safe to re-run: unchanged rows are no-ops, drafts may be replaced, and a
 * checksum drift on a published/retired row is reported (never overwritten).
 */

import { EXAM_PROFILES } from '../src/lib/exam/profiles'
import { syncExamProfiles } from '../src/lib/cbt/profile-store'

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  if (dryRun) {
    console.log(`[sync-exam-profiles] DRY RUN over ${EXAM_PROFILES.length} profiles`)
  }
  const result = await syncExamProfiles([...EXAM_PROFILES], {
    actorId: 'system',
  })

  console.log(`[sync-exam-profiles] created:      ${result.created.length}`)
  for (const code of result.created) console.log(`    + ${code}`)
  console.log(`[sync-exam-profiles] drafts updated: ${result.updatedDrafts.length}`)
  for (const code of result.updatedDrafts) console.log(`    ~ ${code}`)
  console.log(`[sync-exam-profiles] unchanged:     ${result.unchanged.length}`)
  console.log(`[sync-exam-profiles] immutable drift: ${result.immutableDrift.length}`)
  for (const code of result.immutableDrift) {
    console.log(`    ! ${code} (seed differs from immutable stored row; not overwritten)`)
  }

  if (result.immutableDrift.length > 0) {
    console.error(
      '[sync-exam-profiles] REFUSING to finish cleanly: a published/retired profile ' +
        'row no longer matches its seed. Historical attempts reference these rows; ' +
        'resolve manually (register a new version instead of editing the seed).',
    )
    process.exit(1)
  }
  console.log('[sync-exam-profiles] done')
  process.exit(0)
}

main().catch((error) => {
  console.error('[sync-exam-profiles] failed:', error)
  process.exit(1)
})

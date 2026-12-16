/**
 * Materialize declared historical profile versions (sandbox DB restore aid).
 *
 * Every seed profile declares its upgrade lineage through `supersedes`
 * ('<code>@<version>'). Published rows are immutable, so a database that
 * lived through a profile upgrade keeps the predecessor row; a freshly
 * seeded database only has the current version. This script walks the
 * declared lineage and inserts any MISSING predecessor rows as published
 * snapshots (cloned from the current profile with the declared version,
 * checksummed through the same canonical path), so version-pinned
 * resolution keeps working on restored databases.
 *
 * Idempotent: existing rows are never modified; only missing declared
 * predecessors are created.
 *
 * Run: bun scripts/seed-profile-history.ts   (requires DATABASE_URL)
 */

import { db } from '../src/lib/db'
import { cloneExamProfile } from '../src/lib/exam/blueprint'
import { EXAM_PROFILES } from '../src/lib/exam/profiles'
import { profileToRecordColumns } from '../src/lib/cbt/profile-store'
import type { ExamProfile } from '../src/lib/exam/types'

async function materialize(profile: ExamProfile): Promise<void> {
  const lineage: Array<{ version: string; supersedes: string | null }> = []
  let current: ExamProfile = profile
  // Walk at most 3 declared hops to bound the loop against bad data.
  for (let depth = 0; depth < 3 && current.supersedes; depth += 1) {
    const [code, version] = current.supersedes.split('@')
    if (!code || !version) break
    lineage.push({ version, supersedes: current.supersedes })
    const existing = await db.examProfileRecord.findUnique({
      where: { code_version: { code, version } },
      select: { id: true },
    })
    if (existing) break
    // Clone the current profile as its declared predecessor: same content
    // family, earlier version, closed effective window.
    const predecessor = cloneExamProfile(current)
    predecessor.code = code
    predecessor.id = code.toLowerCase()
    predecessor.version = version
    predecessor.status = 'published'
    predecessor.supersedes = null
    predecessor.effectiveTo = current.effectiveFrom ?? null
    await db.examProfileRecord.create({
      data: {
        ...profileToRecordColumns(predecessor),
        source: 'seed',
      },
    })
    console.log(`[profile-history] created ${code}@${version} (declared by ${current.code}@${current.version})`)
    // Continue walking the lineage of the row we just created (its declared
    // supersedes is null here, so this ends the walk for seed profiles).
    current = predecessor
  }
  void lineage
}

async function main(): Promise<void> {
  for (const profile of EXAM_PROFILES) {
    await materialize(profile as ExamProfile)
  }
  console.log('[profile-history] done')
  await db.$disconnect()
}

main().catch(async (error: unknown) => {
  console.error('[profile-history] FAILED', error)
  await db.$disconnect()
  process.exit(1)
})

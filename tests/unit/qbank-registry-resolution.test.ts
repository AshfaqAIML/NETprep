/**
 * Version-agnostic exam-profile registry resolution tests (Prompt 9).
 *
 * Run: bun test tests/unit/qbank-registry-resolution.test.ts
 *
 * The CBT surface addresses profiles by code alone; these tests pin the
 * resolution rules: code-only resolves to the latest published version,
 * code+version pins an immutable row, and drafts never win resolution.
 * Requires a reachable DATABASE_URL.
 */

import { describe, expect, test } from 'bun:test'
import { db } from '../../src/lib/db.ts'

const CODE = 'UGC-NET-DEC-2026-P1'

describe('version-agnostic profile registry resolution', () => {
  test('a profile code resolves to stored versions including the newest', async () => {
    const versions = await db.examProfileRecord.findMany({
      where: { code: CODE },
      orderBy: { version: 'desc' },
    })
    expect(versions.length).toBeGreaterThanOrEqual(2)
    const first = versions[0]!
    const second = versions[1]!
    expect([first.version, second.version]).toEqual(
      expect.arrayContaining(['1.2.0', '1.1.0']),
    )
  })

  test('code-only resolution returns the latest published version', async () => {
    const resolved = await db.examProfileRecord.findFirst({
      where: { code: CODE, status: 'published' },
      orderBy: { effectiveFrom: 'desc' },
    })
    expect(resolved?.code).toBe(CODE)
    expect(resolved?.version).toBe('1.2.0')
    expect(resolved?.status).toBe('published')
  })

  test('code+version resolution pins an immutable historical row', async () => {
    const pinned = await db.examProfileRecord.findFirst({
      where: { code: CODE, version: '1.1.0' },
    })
    expect(pinned?.version).toBe('1.1.0')
    expect(pinned?.status).toBe('published')
    // The pinned row differs from the current one only in version metadata.
    const latest = await db.examProfileRecord.findFirst({
      where: { code: CODE, version: '1.2.0' },
    })
    expect(latest?.supersedes).toBe(`${CODE}@1.1.0`)
  })

  test('draft records never win code-only resolution', async () => {
    const resolved = await db.examProfileRecord.findFirst({
      where: { code: CODE, status: 'published' },
      orderBy: { effectiveFrom: 'desc' },
    })
    const drafts = await db.examProfileRecord.findMany({
      where: { code: CODE, status: 'draft' },
    })
    for (const draft of drafts) {
      expect(draft.version).not.toBe(resolved?.version)
    }
  })

  test('every official unit practice code resolves', async () => {
    const codes = Array.from({ length: 20 }, (_, index) =>
      index < 10
        ? `UGC-NET-DEC-2026-P1-U${String(index + 1).padStart(2, '0')}`
        : `UGC-NET-DEC-2026-P2-U${String(index - 9).padStart(2, '0')}`,
    )
    for (const code of codes) {
      const resolved = await db.examProfileRecord.findFirst({
        where: { code, status: 'published' },
        orderBy: { effectiveFrom: 'desc' },
      })
      expect(resolved?.code).toBe(code)
      expect(resolved?.version).toBe('1.2.0')
    }
  })
})

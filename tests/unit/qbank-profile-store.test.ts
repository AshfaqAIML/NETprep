/**
 * Profile persistence mapping tests (Prompt 4: persisted, versioned profiles).
 *
 * Run: bun test tests/unit/qbank-profile-store.test.ts
 *
 * These cover the pure mapping and checksum logic; the database round-trip
 * lives in scripts/verify-cbt-data-foundation.ts against a real Postgres.
 */

import { describe, expect, test } from 'bun:test'
import {
  canonicalProfileJson,
  profileChecksum,
  profileToRecordColumns,
  recordToProfile,
} from '../../src/lib/cbt/profile-store.ts'
import {
  GATE_CS_2027,
  UGC_NET_DEC_2026,
} from '../../src/lib/exam/index.ts'
import { assertValidExamProfile } from '../../src/lib/exam/index.ts'

describe('canonical profile JSON', () => {
  test('sorts object keys recursively', () => {
    const canonical = canonicalProfileJson(UGC_NET_DEC_2026)
    const asObject = JSON.parse(canonical) as Record<string, unknown>
    expect(Object.keys(asObject).sort()).toEqual(Object.keys(asObject))
    // Canonicalizing twice is a fixed point.
    expect(JSON.parse(canonicalProfileJson(UGC_NET_DEC_2026))).toEqual(asObject)
  })

  test('ignores literal key order', () => {
    const a = canonicalProfileJson({ x: 1, nested: { b: 2, a: 3 } })
    const b = canonicalProfileJson({ nested: { a: 3, b: 2 }, x: 1 })
    expect(a).toBe(b)
  })
})

describe('profile checksums', () => {
  test('stable for the same seed and distinct across profiles', () => {
    expect(profileChecksum(GATE_CS_2027)).toBe(profileChecksum(GATE_CS_2027))
    expect(profileChecksum(GATE_CS_2027)).not.toBe(profileChecksum(UGC_NET_DEC_2026))
    expect(profileChecksum(UGC_NET_DEC_2026)).toHaveLength(64)
  })
})

describe('row mapping round-trip', () => {
  test('profile -> columns -> row -> identical frozen profile', () => {
    const columns = profileToRecordColumns(GATE_CS_2027)
    expect(columns.code).toBe('GATE-CS-2027')
    expect(columns.family).toBe('GATE')
    expect(columns.checksum).toBe(profileChecksum(GATE_CS_2027))
    expect(columns.profileJson).not.toBeNull()

    const row = {
      id: 'row-1',
      ...columns,
      source: 'seed',
      createdById: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    const restored = recordToProfile(row)
    expect(canonicalProfileJson(restored)).toBe(canonicalProfileJson(GATE_CS_2027))
    // Restored rows are validated + frozen: the engine can resolve from the DB.
    expect(() => assertValidExamProfile(restored)).not.toThrow()
    expect(() => {
      ;(restored as unknown as { totalMarks: number }).totalMarks = 999
    }).toThrow() // deep frozen
  })

  test('stored rows that fail validation raise a typed error, never a silent profile', () => {
    const columns = profileToRecordColumns(UGC_NET_DEC_2026)
    const row = {
      id: 'row-2',
      ...columns,
      profileJson: { ...columns.profileJson, totalQuestions: 999999 },
      source: 'seed',
      createdById: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    expect(() => recordToProfile(row)).toThrow('failed validation')
  })
})

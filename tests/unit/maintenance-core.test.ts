/**
 * Pure-function tests for the annual maintenance engine (Prompt 26):
 * syllabus change detection and the question-mapping migration planner.
 *
 * Run: bun test tests/unit/maintenance-core.test.ts
 */

import { describe, expect, test } from 'bun:test'
import {
  diffExamPattern,
  diffSyllabus,
  extractSyllabusUnits,
  summarizeDiff,
} from '../../src/lib/cbt/maintenance/syllabus-diff.ts'
import { planMigrationFromDiff } from '../../src/lib/cbt/maintenance/question-migration.ts'
import { UGC_UNIT_PRACTICE_PROFILES } from '../../src/lib/exam/profiles/index.ts'
import { GATE_CS_2027 } from '../../src/lib/exam/profiles/index.ts'
import { cloneExamProfile } from '../../src/lib/exam/blueprint.ts'
import type { ExamProfile } from '../../src/lib/exam/types.ts'
import type { SyllabusDiff } from '../../src/lib/cbt/maintenance/types.ts'

const unitOne = UGC_UNIT_PRACTICE_PROFILES.find(
  (profile) => profile.code === 'UGC-NET-DEC-2026-P2-U01',
) as ExamProfile
const unitTwo = UGC_UNIT_PRACTICE_PROFILES.find(
  (profile) => profile.code === 'UGC-NET-DEC-2026-P2-U02',
) as ExamProfile

function withUnits(
  profile: ExamProfile,
  syllabusUnits: string[],
  overrides: Partial<ExamProfile> = {},
): ExamProfile {
  return {
    ...cloneExamProfile(profile),
    ...overrides,
    metadata: {
      ...(profile.metadata ?? {}),
      syllabusUnits,
    },
  }
}

function diffWith(
  baselineUnits: string[],
  candidateUnits: string[],
  candidateOverrides: Partial<ExamProfile> = {},
): SyllabusDiff {
  return diffSyllabus(
    withUnits(unitOne, baselineUnits),
    withUnits(unitTwo, candidateUnits, candidateOverrides),
  )
}

describe('extractSyllabusUnits', () => {
  test('prefers explicitly declared unit codes over sections', () => {
    const units = extractSyllabusUnits(withUnits(unitOne, ['P2-U01', 'P2-U05']))
    expect(units.map((unit) => unit.code)).toEqual(['P2-U01', 'P2-U05'])
  })

  test('falls back to leaf sections when no units are declared', () => {
    const units = extractSyllabusUnits(GATE_CS_2027)
    const codes = units.map((unit) => unit.code)
    expect(codes.length).toBeGreaterThan(0)
    expect(codes).toContain('CS')
    expect(new Set(codes).size).toBe(codes.length)
  })
})

describe('diffSyllabus', () => {
  test('reports added and removed units with no overlap', () => {
    const diff = diffWith(['P2-U01', 'P2-U02'], ['P2-U01', 'P2-U07'])
    expect(diff.addedUnits.map((unit) => unit.code)).toEqual(['P2-U07'])
    expect(diff.removedUnits.map((unit) => unit.code)).toEqual(['P2-U02'])
    expect(diff.renamedUnits).toEqual([])
  })

  test('classifies a preserved-name code change as a rename, not remove+add', () => {
    // A GATE subject section whose CODE changes but whose NAME is preserved
    // is a rename: the questions move with the syllabus instead of being
    // retired and re-authored from scratch.
    const baseline = cloneExamProfile(GATE_CS_2027)
    const candidate = cloneExamProfile(GATE_CS_2027)
    const findLeaf = (sections: typeof candidate.sections, code: string) => {
      for (const section of sections) {
        if (section.children?.length) {
          const nested = findLeaf(section.children, code)
          if (nested) return nested
        } else if (section.code === code) {
          return section
        }
      }
      return undefined
    }
    const renamed = findLeaf(candidate.sections, 'CS')
    expect(renamed).toBeDefined()
    renamed!.code = 'CS-2028'

    const diff = diffSyllabus(baseline, candidate)
    expect(diff.renamedUnits).toEqual([
      {
        from: { code: 'CS', name: renamed!.name, sectionCode: 'CS' },
        to: { code: 'CS-2028', name: renamed!.name, sectionCode: 'CS-2028' },
      },
    ])
    expect(diff.removedUnits).toEqual([])
    expect(diff.addedUnits).toEqual([])
  })

  test('detects pattern changes across versions', () => {
    const baseline = withUnits(unitOne, ['P2-U01'])
    const candidate = withUnits(unitTwo, ['P2-U01'], {
      durationMinutes: baseline.durationMinutes + 10,
    })
    const changes = diffExamPattern(baseline, candidate)
    expect(changes.some((change) => change.path === 'durationMinutes')).toBe(true)
  })

  test('an identical taxonomy and pattern produces an empty diff', () => {
    const diff = diffSyllabus(unitOne, unitOne)
    expect(summarizeDiff(diff).hasChanges).toBe(false)
  })

  test('summary counts mirror the structured diff', () => {
    const diff = diffWith(['P2-U01', 'P2-U02'], ['P2-U01', 'P2-U07'])
    const summary = summarizeDiff(diff)
    expect(summary.addedUnits).toBe(1)
    expect(summary.removedUnits).toBe(1)
    expect(summary.hasRemovals).toBe(true)
    expect(summary.hasChanges).toBe(true)
  })
})

describe('planMigrationFromDiff', () => {
  test('renamed units remap; removed units retire by default', () => {
    const diff: SyllabusDiff = {
      baseline: { code: 'A', version: '1' },
      candidate: { code: 'A', version: '2' },
      addedUnits: [],
      removedUnits: [{ code: 'P2-U02', name: 'Operating Systems' }],
      renamedUnits: [
        {
          from: { code: 'P2-U03', name: 'Databases' },
          to: { code: 'P2-U11', name: 'Databases' },
        },
      ],
      addedSections: [],
      removedSections: [],
      patternChanges: [],
    }
    const actions = planMigrationFromDiff(diff)
    expect(actions).toEqual([
      { action: 'remap', from: 'P2-U03', to: 'P2-U11', reason: 'Unit P2-U03 renamed to P2-U11' },
      {
        action: 'retire',
        from: 'P2-U02',
        to: null,
        reason: 'Unit P2-U02 (Operating Systems) removed from the syllabus',
      },
    ])
  })

  test('per-unit overrides can retire a renamed unit or remap a removed one', () => {
    const diff: SyllabusDiff = {
      baseline: { code: 'A', version: '1' },
      candidate: { code: 'A', version: '2' },
      addedUnits: [],
      removedUnits: [{ code: 'P2-U02', name: 'Operating Systems' }],
      renamedUnits: [
        {
          from: { code: 'P2-U03', name: 'Databases' },
          to: { code: 'P2-U11', name: 'Databases' },
        },
      ],
      addedSections: [],
      removedSections: [],
      patternChanges: [],
    }
    const actions = planMigrationFromDiff(diff, [
      { fromUnitCode: 'P2-U03', toUnitCode: null },
      { fromUnitCode: 'P2-U02', toUnitCode: 'P2-U09' },
    ])
    expect(actions.find((action) => action.from === 'P2-U03')?.action).toBe('retire')
    expect(actions.find((action) => action.from === 'P2-U02')?.to).toBe('P2-U09')
  })

  test('a diff without removals plans nothing', () => {
    const diff: SyllabusDiff = {
      baseline: { code: 'A', version: '1' },
      candidate: { code: 'A', version: '2' },
      addedUnits: [{ code: 'P2-U07', name: 'New Unit' }],
      removedUnits: [],
      renamedUnits: [],
      addedSections: [],
      removedSections: [],
      patternChanges: [],
    }
    expect(planMigrationFromDiff(diff)).toEqual([])
  })
})

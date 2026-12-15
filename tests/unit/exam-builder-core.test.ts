/**
 * Advanced examination builder tests (Prompt 14).
 *
 * Run: bun test tests/unit/exam-builder-core.test.ts
 *
 * Pins the pure core of the exam builder:
 *   - blueprint slot expansion honors marks / type / difficulty distributions
 *     exactly and refuses inconsistent mixes;
 *   - controlled allocation is seeded (same seed -> same paper), duplicate-free
 *     across the whole paper unless a section explicitly allows repeats (and
 *     repeats get unique delivered ids);
 *   - the adaptive ladder ramps difficulty and the derived profile stays
 *     self-consistent for the engine validators;
 *   - result-release policy gates manual and scheduled releases.
 */

import { describe, expect, test } from 'bun:test'
import {
  adaptiveDifficultyLadder,
  blueprintResponseTypes,
  blueprintTotals,
  difficultyQueue,
  expandSectionSlots,
  examBlueprintSchema,
  parseBlueprint,
  sectionMarks,
  validateBlueprint,
  type ExamBlueprint,
  type SectionSpec,
} from '../../src/lib/exam-builder/blueprint.ts'
import {
  ManagedAllocationError,
  allocateManagedExam,
  blueprintRequirements,
  candidatesForSource,
  seedFromString,
} from '../../src/lib/exam-builder/allocation.ts'
import { deriveProfileForManagedExam } from '../../src/lib/exam-builder/derived-profile.ts'
import {
  isResultReleased,
  resultReleaseState,
} from '../../src/lib/exam-builder/release-policy.ts'
import { validateExamPaper } from '../../src/lib/exam/paper.ts'
import type { CbtQuestionCandidate } from '../../src/lib/cbt/types.ts'
import { UGC_NET_DEC_2026_P2_CS } from '../../src/lib/exam/profiles/ugc-net-dec-2026-p2-cs.ts'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

let candidateCounter = 0

function candidate(patch: Partial<CbtQuestionCandidate> = {}): CbtQuestionCandidate {
  candidateCounter += 1
  const id = `q-${candidateCounter}`
  return {
    id,
    paper: 'II',
    responseType: 'single',
    presentationType: 'text',
    difficulty: 'medium',
    topicId: `topic-${candidateCounter % 3}`,
    topicName: null,
    unitName: null,
    syllabusUnit: `P2-U0${(candidateCounter % 10) + 1}`,
    syllabusUnitName: null,
    gateSection: null,
    verified: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    questionText: `Question ${id}`,
    optionA: 'A',
    optionB: 'B',
    optionC: 'C',
    optionD: 'D',
    correctAnswer: 'A',
    explanation: '',
    correctOptions: null,
    numericAnswer: null,
    numericTolerance: null,
    numericToleranceMode: null,
    numericPrecision: null,
    passage: null,
    codeSnippet: null,
    tableMarkdown: null,
    imageUrl: null,
    hindi: null,
    questionCode: `QCODE-${id}`,
    revision: 1,
    fingerprint: `fp-${id}`,
    isPYQ: false,
    pyqYear: null,
    pyqPaperId: null,
    ...patch,
  }
}

function poolFor(mix: Array<Partial<CbtQuestionCandidate>>): CbtQuestionCandidate[] {
  return mix.map((patch) => candidate(patch))
}

const BASE_SOURCE = { strategy: 'random' as const }

function section(patch: Partial<SectionSpec> = {}): SectionSpec {
  return {
    id: 'sec-a',
    code: 'A',
    name: 'Section A',
    count: 4,
    marksPerQuestion: 2,
    source: { ...BASE_SOURCE },
    difficultyMix: null,
    typeMix: null,
    marksDistribution: null,
    allowDuplicates: false,
    requireVerified: true,
    ...patch,
  }
}

function blueprint(patch: Partial<ExamBlueprint> = {}): ExamBlueprint {
  return {
    schemaVersion: 1,
    mode: 'custom',
    baseProfileCode: 'UGC-NET-DEC-2026-P2-CS',
    bankCodes: [],
    randomization: { questionOrder: 'fixed', optionOrder: 'fixed', perAttemptSeed: true, seed: null },
    durationMinutes: null,
    negativeMarking: 'inherit',
    instructions: [],
    sections: [section()],
    ...patch,
  }
}

// ---------------------------------------------------------------------------
// Slot expansion + blueprint validation
// ---------------------------------------------------------------------------

describe('expandSectionSlots', () => {
  test('defaults to all single-response at the per-question denomination', () => {
    const slots = expandSectionSlots(section({ count: 3, marksPerQuestion: 2 }))
    expect(slots.length).toBe(3)
    expect(slots.every((slot) => slot.responseType === 'single' && slot.marks === 2)).toBe(true)
    expect(slots.every((slot) => slot.difficulty === null)).toBe(true)
  })

  test('type mix expands exact response-type counts', () => {
    const slots = expandSectionSlots(
      section({ count: 5, typeMix: { single: 3, multiple: 1, numeric: 1 } }),
    )
    const byType = slots.reduce<Record<string, number>>((acc, slot) => {
      acc[slot.responseType] = (acc[slot.responseType] ?? 0) + 1
      return acc
    }, {})
    expect(byType).toEqual({ single: 3, multiple: 1, numeric: 1 })
  })

  test('marks distribution defines both type and marks', () => {
    const slots = expandSectionSlots(
      section({
        count: 4,
        marksDistribution: [
          { responseType: 'single', count: 3, marks: 1 },
          { responseType: 'numeric', count: 1, marks: 2 },
        ],
      }),
    )
    expect(slots.filter((slot) => slot.marks === 1).length).toBe(3)
    expect(slots.filter((slot) => slot.marks === 2 && slot.responseType === 'numeric').length).toBe(1)
    expect(sectionMarks(section({ count: 4, marksDistribution: [
      { responseType: 'single', count: 3, marks: 1 },
      { responseType: 'numeric', count: 1, marks: 2 },
    ] }))).toBe(5)
  })

  test('difficulty mix interleaves difficulties evenly', () => {
    const queue = difficultyQueue({ easy: 2, medium: 2, hard: 0 })
    expect(queue).toEqual(['easy', 'medium', 'easy', 'medium'])
    const slots = expandSectionSlots(section({ count: 4, difficultyMix: { easy: 2, medium: 2, hard: 0 } }))
    expect(slots.map((slot) => slot.difficulty)).toEqual(['easy', 'medium', 'easy', 'medium'])
  })

  test('adaptive ladder ramps from the start difficulty and clamps at hard', () => {
    const ladder = adaptiveDifficultyLadder('easy', 6)
    expect(ladder).toEqual(['easy', 'easy', 'medium', 'medium', 'hard', 'hard'])
    expect(adaptiveDifficultyLadder('hard', 4)).toEqual(['hard', 'hard', 'hard', 'hard'])
  })
})

describe('validateBlueprint', () => {
  test('rejects single-section modes with multiple sections', () => {
    const issues = validateBlueprint(
      blueprint({ mode: 'sectional', sections: [section(), section({ id: 'sec-b', code: 'B' })] }),
    )
    expect(issues.some((issue) => issue.path === 'sections')).toBe(true)
  })

  test('requires the PYQ source for PYQ modes', () => {
    const issues = validateBlueprint(blueprint({ mode: 'pyq' }))
    expect(issues.some((issue) => issue.message.includes('PYQ source'))).toBe(true)
  })

  test('rejects a difficulty mix that does not sum to the count', () => {
    const issues = validateBlueprint(
      blueprint({ sections: [section({ count: 4, difficultyMix: { easy: 2, medium: 1, hard: 0 } })] }),
    )
    expect(issues.some((issue) => issue.path === 'sections.0.difficultyMix')).toBe(true)
  })

  test('rejects a stable-seed blueprint without a seed', () => {
    const issues = validateBlueprint(
      blueprint({ randomization: { questionOrder: 'seeded', optionOrder: 'fixed', perAttemptSeed: false, seed: null } }),
    )
    expect(issues.some((issue) => issue.path === 'randomization.seed')).toBe(true)
  })

  test('accepts a consistent marks distribution and type mix', () => {
    const spec = section({
      count: 4,
      typeMix: { single: 3, multiple: 0, numeric: 1 },
      marksDistribution: [
        { responseType: 'single', count: 3, marks: 2 },
        { responseType: 'numeric', count: 1, marks: 2 },
      ],
    })
    expect(validateBlueprint(blueprint({ sections: [spec] }))).toEqual([])
  })

  test('parseBlueprint round-trips and rejects bad documents', () => {
    const parsed = parseBlueprint(JSON.stringify(blueprint()))
    expect(parsed.baseProfileCode).toBe('UGC-NET-DEC-2026-P2-CS')
    expect(() => parseBlueprint('not json')).toThrow()
    expect(() =>
      parseBlueprint(JSON.stringify({ ...blueprint(), schemaVersion: 99 })),
    ).toThrow()
  })

  test('blueprint totals and response types derive from sections', () => {
    const exam = blueprint({
      sections: [
        section({ id: 's1', code: 'S1', count: 4, marksPerQuestion: 2 }),
        section({
          id: 's2',
          code: 'S2',
          count: 3,
          marksDistribution: [
            { responseType: 'single', count: 1, marks: 1 },
            { responseType: 'numeric', count: 2, marks: 2 },
          ],
        }),
      ],
    })
    expect(blueprintTotals(exam)).toEqual({ totalQuestions: 7, totalMarks: 13 })
    expect(blueprintResponseTypes(exam).sort()).toEqual(['numeric', 'single'])
  })
})

// ---------------------------------------------------------------------------
// Source filtering + allocation
// ---------------------------------------------------------------------------

describe('candidatesForSource', () => {
  test('syllabus filter selects only the named units', () => {
    const pool = poolFor([{ syllabusUnit: 'P2-U01' }, { syllabusUnit: 'P2-U04' }, { syllabusUnit: 'P2-U04' }])
    const eligible = candidatesForSource(pool, { strategy: 'syllabus_unit', syllabusUnits: ['P2-U04'] })
    expect(eligible.length).toBe(2)
    expect(eligible.every((q) => q.syllabusUnit === 'P2-U04')).toBe(true)
  })

  test('PYQ filter honours isPYQ and the year list', () => {
    const pool = poolFor([
      { isPYQ: true, pyqYear: 2023 },
      { isPYQ: true, pyqYear: 2024 },
      { isPYQ: false },
    ])
    const eligible = candidatesForSource(pool, { strategy: 'pyq', pyqYears: [2024] })
    expect(eligible.length).toBe(1)
    expect(eligible[0]?.pyqYear).toBe(2024)
  })

  test('manual strategy keeps the authored order', () => {
    const pool = poolFor([{}, {}, {}])
    const order = [pool[2].id, pool[0].id, pool[1].id]
    const eligible = candidatesForSource(pool, { strategy: 'manual', questionIds: order })
    expect(eligible.map((q) => q.id)).toEqual(order)
  })
})

describe('allocateManagedExam', () => {
  test('satisfies difficulty and type distributions exactly', () => {
    const pool = poolFor([
      { difficulty: 'easy', responseType: 'single' },
      { difficulty: 'easy', responseType: 'single' },
      { difficulty: 'medium', responseType: 'single' },
      { difficulty: 'medium', responseType: 'single' },
      { difficulty: 'hard', responseType: 'single' },
      { difficulty: 'hard', responseType: 'single' },
      { difficulty: 'easy', responseType: 'numeric', numericAnswer: 5 },
      { difficulty: 'medium', responseType: 'numeric', numericAnswer: 6 },
      { difficulty: 'hard', responseType: 'numeric', numericAnswer: 7 },
      { difficulty: 'hard', responseType: 'numeric', numericAnswer: 8 },
    ])
    const exam = blueprint({
      sections: [
        section({
          id: 'sec-mix',
          code: 'MIX',
          count: 6,
          marksPerQuestion: 2,
          typeMix: { single: 4, multiple: 0, numeric: 2 },
          difficultyMix: { easy: 2, medium: 2, hard: 2 },
        }),
      ],
    })
    const allocation = allocateManagedExam(exam, pool, 42)
    const difficulties = allocation.records.map((record) => {
      const question = allocation.assignments.find((a) => a.candidate.id === record.deliveredId)?.candidate
      return question?.difficulty
    })
    const counts = { easy: 0, medium: 0, hard: 0 }
    for (const difficulty of difficulties) counts[difficulty as 'easy'] += 1
    expect(counts).toEqual({ easy: 2, medium: 2, hard: 2 })
    const numeric = allocation.records.filter((record) =>
      ['numeric'].includes(
        allocation.assignments.find((a) => a.candidate.id === record.deliveredId)?.candidate.responseType ?? '',
      ),
    )
    expect(numeric.length).toBe(2)
    expect(allocation.totalMarks).toBe(12)
  })

  test('never repeats a question across the paper by default', () => {
    const pool = poolFor(Array.from({ length: 6 }, () => ({})))
    const exam = blueprint({
      sections: [
        section({ id: 's1', code: 'S1', count: 3 }),
        section({ id: 's2', code: 'S2', count: 3 }),
      ],
    })
    const allocation = allocateManagedExam(exam, pool, 7)
    const ids = allocation.records.map((record) => record.questionId)
    expect(new Set(ids).size).toBe(ids.length)

    // Duplicate avoidance is a hard constraint: when the pool is smaller than
    // the paper the allocation fails loudly instead of repeating questions.
    const tinyPool = poolFor(Array.from({ length: 3 }, () => ({})))
    expect(() => allocateManagedExam(exam, tinyPool, 7)).toThrow(
      ManagedAllocationError,
    )
  })

  test('explicitly allowed repeats carry unique instance-suffixed ids', () => {
    const pool = poolFor([{ id: 'only-one' }, { id: 'only-two' }])
    const exam = blueprint({
      sections: [
        section({ id: 's1', code: 'S1', count: 2, allowDuplicates: false }),
        section({ id: 's2', code: 'S2', count: 3, allowDuplicates: true }),
      ],
    })
    const allocation = allocateManagedExam(exam, pool, 11)
    const deliveredIds = allocation.assignments.map((a) => a.candidate.id)
    expect(new Set(deliveredIds).size).toBe(deliveredIds.length)
    expect(allocation.duplicateCount).toBe(3)
    const repeated = allocation.records.filter((record) => record.instance > 1)
    expect(repeated.every((record) => record.deliveredId.includes('::d'))).toBe(true)
    expect(allocation.records.filter((record) => record.instance === 1).length).toBe(2)
  })

  test('same seed reproduces the same paper; a different seed varies it', () => {
    const pool = poolFor(Array.from({ length: 24 }, () => ({})))
    const exam = blueprint({
      randomization: { questionOrder: 'seeded', optionOrder: 'seeded', perAttemptSeed: true, seed: null },
      sections: [section({ id: 's1', code: 'S1', count: 12 })],
    })
    const first = allocateManagedExam(exam, pool, 100)
    const second = allocateManagedExam(exam, pool, 100)
    const third = allocateManagedExam(exam, pool, 200)
    expect(
      JSON.stringify(first.assignments.map((a) => a.candidate.id)),
    ).toBe(JSON.stringify(second.assignments.map((a) => a.candidate.id)))
    expect(
      JSON.stringify(first.assignments.map((a) => a.candidate.id)),
    ).not.toBe(JSON.stringify(third.assignments.map((a) => a.candidate.id)))
  })

  test('manual selection keeps the authored order regardless of seed', () => {
    const pool = poolFor([{}, {}, {}])
    const exam = blueprint({
      sections: [
        section({
          id: 's1',
          code: 'S1',
          count: 3,
          source: { strategy: 'manual', questionIds: [pool[2].id, pool[0].id, pool[1].id] },
        }),
      ],
    })
    const allocation = allocateManagedExam(exam, pool, 3)
    expect(allocation.records.map((r) => r.questionId)).toEqual([pool[2].id, pool[0].id, pool[1].id])
  })

  test('shortfalls produce precise errors instead of a partial paper', () => {
    const pool = poolFor([{ difficulty: 'easy' }, { difficulty: 'easy' }])
    const exam = blueprint({
      sections: [section({ count: 3, difficultyMix: { easy: 3, medium: 0, hard: 0 } })],
    })
    expect(() => allocateManagedExam(exam, pool, 1)).toThrow(/only 2 available/)
  })

  test('unverified questions are excluded unless the section allows them', () => {
    const pool = poolFor([{ verified: false }, { verified: false }, { verified: true }, { verified: true }])
    const strict = allocateManagedExam(blueprint({ sections: [section({ count: 2 })] }), pool, 5)
    expect(strict.records.every((record) => {
      const question = strict.assignments.find((a) => a.candidate.id === record.deliveredId)?.candidate
      return question?.verified === true
    })).toBe(true)
    const lax = allocateManagedExam(
      blueprint({ sections: [section({ count: 4, requireVerified: false })] }),
      pool,
      5,
    )
    expect(lax.totalQuestions).toBe(4)
  })

  test('allocation records capture ids, codes, revisions and fingerprints', () => {
    const pool = poolFor([{}, {}])
    const allocation = allocateManagedExam(blueprint({ sections: [section({ count: 2 })] }), pool, 9)
    expect(allocation.records[0]).toMatchObject({
      questionId: expect.any(String),
      questionCode: expect.any(String),
      revision: 1,
      fingerprint: expect.any(String),
      sectionId: 'sec-a',
      marks: 2,
      instance: 1,
    })
  })

  test('requirement report counts available slots per group', () => {
    const pool = poolFor([{ difficulty: 'easy' }, { difficulty: 'medium' }, { difficulty: 'medium' }])
    const report = blueprintRequirements(
      blueprint({ sections: [section({ count: 4, difficultyMix: { easy: 2, medium: 2, hard: 0 } })] }),
      pool,
    )
    expect(report.available).toBe(false)
    const easyLine = report.requirements.find((line) => line.label.includes('easy'))
    expect(easyLine?.available).toBe(1)
    expect(easyLine?.required).toBe(2)
  })
})

// ---------------------------------------------------------------------------
// Derived profile + engine validation
// ---------------------------------------------------------------------------

describe('deriveProfileForManagedExam', () => {
  const base = UGC_NET_DEC_2026_P2_CS
  const exam = blueprint({
    mode: 'custom',
    baseProfileCode: base.code,
    durationMinutes: 45,
    negativeMarking: 'none',
    instructions: ['Carry scratch paper.'],
    sections: [
      section({ id: 's1', code: 'S1', count: 5, marksPerQuestion: 2 }),
      section({
        id: 's2',
        code: 'S2',
        count: 3,
        marksDistribution: [
          { responseType: 'single', count: 1, marks: 1 },
          { responseType: 'numeric', count: 2, marks: 2 },
        ],
      }),
    ],
  })

  test('totals, duration and instructions derive from the blueprint', () => {
    const derived = deriveProfileForManagedExam({
      code: 'MX-TEST-01',
      title: 'Weekly Mock — Derived',
      blueprintVersion: 1,
      blueprint: exam,
      base,
    })
    expect(derived.code).toBe('MX-TEST-01')
    expect(derived.totalQuestions).toBe(8)
    expect(derived.totalMarks).toBe(10 + 5)
    expect(derived.durationMinutes).toBe(45)
    expect(derived.instructions).toEqual([...base.instructions, 'Carry scratch paper.'])
    expect(derived.metadata?.managedExam).toBe(true)
    expect(derived.marking.incorrect.single).toEqual({ mode: 'none' })
    expect(derived.questionTypes).toContain('numeric')
  })

  test('an allocation against the derived profile passes the engine validator', () => {
    const derived = deriveProfileForManagedExam({
      code: 'MX-TEST-01',
      title: 'Weekly Mock — Derived',
      blueprintVersion: 1,
      blueprint: exam,
      base,
    })
    const pool: CbtQuestionCandidate[] = [
      ...poolFor(Array.from({ length: 6 }, () => ({ responseType: 'single' as const, difficulty: 'medium' as const }))),
      ...poolFor(Array.from({ length: 2 }, () => ({
        responseType: 'numeric' as const,
        difficulty: 'medium' as const,
        numericAnswer: 3,
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correctAnswer: '',
      }))),
    ]
    const allocation = allocateManagedExam(exam, pool, 21)
    const paper = {
      id: 'paper-1',
      profileCode: derived.code,
      profileVersion: derived.version,
      questions: allocation.assignments.map((assignment) => ({
        id: assignment.candidate.id,
        sectionId: assignment.sectionId,
        responseType: assignment.candidate.responseType,
        marks: assignment.marks,
        presentationType: 'text' as const,
        correctOptionId: assignment.candidate.responseType === 'single' ? 'A' : null,
        correctOptionIds: null,
        numericAnswer:
          assignment.candidate.responseType === 'numeric'
            ? { value: assignment.candidate.numericAnswer ?? 0 }
            : null,
        status: 'active' as const,
      })),
    }
    const validation = validateExamPaper(derived, paper)
    expect(validation.ok).toBe(true)
    expect(validation.errors).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// Release policy
// ---------------------------------------------------------------------------

describe('result release policy', () => {
  const now = new Date('2026-12-15T10:00:00Z')

  test('auto releases immediately', () => {
    expect(isResultReleased({ title: 'T', resultRelease: 'auto', resultReleaseAt: null, resultsReleasedAt: null }, now)).toBe(true)
  })

  test('manual withholds until the release stamp', () => {
    const exam = { title: 'T', resultRelease: 'manual', resultReleaseAt: null, resultsReleasedAt: null }
    expect(isResultReleased(exam, now)).toBe(false)
    expect(isResultReleased({ ...exam, resultsReleasedAt: now }, now)).toBe(true)
  })

  test('scheduled releases exactly at the configured instant', () => {
    const exam = {
      title: 'T',
      resultRelease: 'scheduled',
      resultReleaseAt: new Date('2026-12-15T12:00:00Z'),
      resultsReleasedAt: null,
    }
    expect(isResultReleased(exam, now)).toBe(false)
    expect(resultReleaseState(exam, new Date('2026-12-15T12:00:01Z')).released).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Determinism helpers
// ---------------------------------------------------------------------------

describe('seedFromString', () => {
  test('stable per input and distinct across inputs', () => {
    expect(seedFromString('abc')).toBe(seedFromString('abc'))
    expect(seedFromString('abc')).not.toBe(seedFromString('abd'))
  })
})

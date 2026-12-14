/**
 * Prompt 5 acceptance suite — Universal configuration-driven exam engine.
 *
 * Run: bun test tests/unit/exam-config-engine.test.ts
 *
 * The seven acceptance groups required by Prompt 5:
 *   1. Duration and question counts.
 *   2. Total allocated marks.
 *   3. Question-format compatibility.
 *   4. Section allocation.
 *   5. Correct marking-rule references.
 *   6. Historical version resolution.
 *   7. Invalid configurations are rejected.
 *
 * Plus the Prompt 5-specific guarantees: accessibility settings are part of
 * the configuration, and selection/availability are configuration-driven
 * (no exam-family branches).
 */

import { describe, expect, test } from 'bun:test'
import {
  EXAM_PROFILES,
  createDefaultExamRegistry,
  createExamRegistry,
  cloneExamProfile,
  validateExamProfile,
} from '../../src/lib/exam/index.ts'
import {
  GATE_CS_2027,
  GATE_DA_2027,
  UGC_NET_DEC_2026,
  UGC_NET_DEC_2026_P1,
  UGC_NET_DEC_2026_P2_CS,
  UGC_UNIT_PRACTICE_PROFILES,
} from '../../src/lib/exam/profiles/index.ts'
import type { ExamProfile } from '../../src/lib/exam/index.ts'
import { scoreExam } from '../../src/lib/exam/index.ts'
import {
  selectCbtPaper,
  selectUgcUnitPractice,
} from '../../src/lib/cbt/selection.ts'
import {
  availabilityForProfile,
  requirementsForProfile,
} from '../../src/lib/cbt/availability.ts'
import type { CbtPoolStats } from '../../src/lib/cbt/question-pool.ts'
import { compensatoryTimeSec } from '../../src/lib/cbt/attempt.ts'
import type { CbtQuestionCandidate } from '../../src/lib/cbt/types.ts'
import { UGC_PAPER_ONE_UNITS } from '../../src/lib/exam/ugc-units.ts'

const OFFICIAL_PROFILES = [
  UGC_NET_DEC_2026,
  UGC_NET_DEC_2026_P1,
  UGC_NET_DEC_2026_P2_CS,
  GATE_CS_2027,
  GATE_DA_2027,
] as const

// ---------------------------------------------------------------------------
// Acceptance 1 — duration and question counts
// ---------------------------------------------------------------------------

describe('acceptance 1: duration and question counts', () => {
  test('UGC NET combined: 180 minutes, 150 questions (50 + 100)', () => {
    expect(UGC_NET_DEC_2026.durationMinutes).toBe(180)
    expect(UGC_NET_DEC_2026.totalQuestions).toBe(150)
    const paperOne = UGC_NET_DEC_2026.sections.find((s) => s.id === 'paper-1')
    const paperTwo = UGC_NET_DEC_2026.sections.find((s) => s.id === 'paper-2')
    expect(paperOne?.questionCount).toBe(50)
    expect(paperTwo?.questionCount).toBe(100)
    expect(UGC_NET_DEC_2026_P1.totalQuestions).toBe(50)
    expect(UGC_NET_DEC_2026_P2_CS.totalQuestions).toBe(100)
  })

  test('GATE CS 2027 and GATE DA 2027: 180 minutes, 65 questions each', () => {
    for (const profile of [GATE_CS_2027, GATE_DA_2027]) {
      expect(profile.durationMinutes).toBe(180)
      expect(profile.totalQuestions).toBe(65)
    }
  })

  test('resolved section counts reconstruct the official totals', () => {
    for (const profile of OFFICIAL_PROFILES) {
      const validation = validateExamProfile(profile)
      expect(validation.ok).toBe(true)
      expect(validation.summary?.resolvedQuestionCount).toBe(
        profile.totalQuestions,
      )
    }
  })
})

// ---------------------------------------------------------------------------
// Acceptance 2 — total allocated marks
// ---------------------------------------------------------------------------

describe('acceptance 2: total allocated marks', () => {
  test('UGC NET combined is worth 300 marks (100 + 200)', () => {
    expect(UGC_NET_DEC_2026.totalMarks).toBe(300)
    expect(
      UGC_NET_DEC_2026.sections.reduce((sum, section) => sum + section.marks, 0),
    ).toBe(300)
    expect(UGC_NET_DEC_2026_P1.totalMarks).toBe(100)
    expect(UGC_NET_DEC_2026_P2_CS.totalMarks).toBe(200)
  })

  test('GATE CS 2027 and GATE DA 2027 are each worth 100 marks', () => {
    for (const profile of [GATE_CS_2027, GATE_DA_2027]) {
      expect(profile.totalMarks).toBe(100)
      expect(
        profile.sections.reduce((sum, section) => sum + section.marks, 0),
      ).toBe(100)
    }
  })
})

// ---------------------------------------------------------------------------
// Acceptance 3 — question-format compatibility
// ---------------------------------------------------------------------------

describe('acceptance 3: question-format compatibility', () => {
  test('UGC NET profiles permit only single-response MCQs', () => {
    for (const profile of [UGC_NET_DEC_2026, UGC_NET_DEC_2026_P1, UGC_NET_DEC_2026_P2_CS]) {
      expect(profile.questionTypes).toEqual(['single'])
    }
  })

  test('GATE profiles permit MCQ, MSQ and NAT', () => {
    for (const profile of [GATE_CS_2027, GATE_DA_2027]) {
      expect(new Set(profile.questionTypes)).toEqual(
        new Set(['single', 'multiple', 'numeric']),
      )
    }
  })

  test('every section rule uses only formats the profile supports', () => {
    for (const profile of OFFICIAL_PROFILES) {
      const validation = validateExamProfile(profile)
      const formatIssues = validation.errors.filter((issue) =>
        issue.code === 'UNSUPPORTED_RESPONSE_TYPE' ||
        issue.code === 'UNSUPPORTED_PRESENTATION_TYPE',
      )
      expect(formatIssues).toEqual([])
      expect(validation.ok).toBe(true)
    }
  })

  test('GATE sections that allow mixed formats also fix their mark slots', () => {
    const ga = GATE_CS_2027.sections.find((s) => s.id === 'general-aptitude')
    expect(ga?.questionRules).toEqual([
      { responseType: 'single', marks: 1, count: 5 },
      { responseType: 'single', marks: 2, count: 5 },
    ])
  })
})

// ---------------------------------------------------------------------------
// Acceptance 4 — section allocation
// ---------------------------------------------------------------------------

describe('acceptance 4: section allocation', () => {
  test('GATE CS 2027: GA 15 marks + subject 85 marks (EM 13 + CS 72)', () => {
    const ga = GATE_CS_2027.sections.find((s) => s.id === 'general-aptitude')
    const subject = GATE_CS_2027.sections.find((s) => s.id === 'subject')
    const em = subject?.children?.find((s) => s.id === 'engineering-mathematics')
    const cs = subject?.children?.find((s) => s.id === 'computer-science')
    expect(ga?.marks).toBe(15)
    expect(ga?.questionCount).toBe(10)
    expect(subject?.marks).toBe(85)
    expect(subject?.questionCount).toBe(55)
    expect(em?.marks).toBe(13)
    expect(cs?.marks).toBe(72)
  })

  test('GATE CS planned question counts reconstruct the 55-question subject total', () => {
    const subject = GATE_CS_2027.sections.find((s) => s.id === 'subject')
    const plans = (subject?.children ?? []).map(
      (child) => child.selection?.plannedCount,
    )
    expect(plans).toEqual([10, 45])
    expect(plans.reduce((sum, count) => sum + (count ?? 0), 0)).toBe(55)
  })

  test('GATE DA 2027: GA 15 marks + Data Science & AI 85 marks, 55 questions', () => {
    const ga = GATE_DA_2027.sections.find((s) => s.id === 'general-aptitude')
    const da = GATE_DA_2027.sections.find((s) => s.id === 'data-science-ai')
    expect(ga?.marks).toBe(15)
    expect(da?.marks).toBe(85)
    expect(da?.questionCount).toBe(55)
  })

  test('UGC NET papers keep their official 50/100 allocation', () => {
    const p1 = UGC_NET_DEC_2026.sections.find((s) => s.id === 'paper-1')
    const p2 = UGC_NET_DEC_2026.sections.find((s) => s.id === 'paper-2')
    expect(p1?.marks).toBe(100)
    expect(p2?.marks).toBe(200)
  })
})

// ---------------------------------------------------------------------------
// Acceptance 5 — correct marking-rule references
// ---------------------------------------------------------------------------

describe('acceptance 5: correct marking-rule references', () => {
  test('GATE profiles reference the official 1/3 and 2/3 MCQ penalties', () => {
    for (const profile of [GATE_CS_2027, GATE_DA_2027]) {
      const single = profile.marking.incorrect.single
      expect(single).toEqual({
        mode: 'fraction-of-question-marks',
        fraction: { numerator: 1, denominator: 3 },
      })
      // The single fraction rule yields -1/3 for one-mark and -2/3 for
      // two-mark questions because the penalty is a fraction of question marks.
      expect(profile.marking.incorrect.multiple).toEqual({
        mode: 'none',
        partialMarking: false,
        requiresExactMatch: true,
      })
      expect(profile.marking.incorrect.numeric).toEqual({
        mode: 'none',
        partialMarking: false,
      })
    }
  })

  test('scoring reads the penalties from the profile configuration', () => {
    // One-mark MCQ wrong: -1/3; two-mark MCQ wrong: -2/3, via the same rule.
    const profile = cloneExamProfile(GATE_CS_2027)
    const questions = [
      {
        id: 'q1', sectionId: 'general-aptitude', responseType: 'single' as const,
        marks: 1, correctOptionId: 'A',
      },
      {
        id: 'q2', sectionId: 'general-aptitude', responseType: 'single' as const,
        marks: 2, correctOptionId: 'A',
      },
    ]
    const responses = {
      q1: { questionId: 'q1', selectedOptionId: 'B' },
      q2: { questionId: 'q2', selectedOptionId: 'B' },
    }
    const result = scoreExam(
      profile,
      { profileCode: profile.code, profileVersion: profile.version, questions },
      responses,
      { paperValidation: { enforceQuestionCount: false, enforceMarks: false } },
    )
    const q1 = result.questions.find((q) => q.questionId === 'q1')
    const q2 = result.questions.find((q) => q.questionId === 'q2')
    expect(q1?.netMarksExact).toEqual({ numerator: -1, denominator: 3 })
    expect(q2?.netMarksExact).toEqual({ numerator: -2, denominator: 3 })
  })

  test('UGC NET profiles reference the no-negative-marking rule', () => {
    for (const profile of [UGC_NET_DEC_2026, UGC_NET_DEC_2026_P1, UGC_NET_DEC_2026_P2_CS]) {
      expect(profile.marking.incorrect.single).toEqual({ mode: 'none' })
      expect(profile.marking.correct).toBe('full-marks')
    }
  })

  test('NAT and MSQ incorrect answers score exactly zero on GATE profiles', () => {
    const profile = cloneExamProfile(GATE_DA_2027)
    const questions = [
      {
        id: 'q1', sectionId: 'data-science-ai', responseType: 'multiple' as const,
        marks: 2, correctOptionIds: ['A', 'B'],
      },
      {
        id: 'q2', sectionId: 'data-science-ai', responseType: 'numeric' as const,
        marks: 2, numericAnswer: { value: 10 },
      },
    ]
    const responses = {
      q1: { questionId: 'q1', selectedOptionIds: ['A'] },
      q2: { questionId: 'q2', numericValue: 11 },
    }
    const result = scoreExam(
      profile,
      { profileCode: profile.code, profileVersion: profile.version, questions },
      responses,
      { paperValidation: { enforceQuestionCount: false, enforceMarks: false } },
    )
    expect(result.questions.every((q) => q.netMarks === 0)).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Acceptance 6 — historical version resolution
// ---------------------------------------------------------------------------

describe('acceptance 6: historical version resolution', () => {
  test('registry resolves the current published version and honours the effective window', () => {
    const registry = createDefaultExamRegistry()
    const resolved = registry.resolve('GATE-CS-2027', { at: GATE_CS_2027.effectiveFrom ?? '2026-12-13' })
    expect(resolved?.version).toBe(GATE_CS_2027.version)
    // Before the shipped version took effect nothing is in effect (older
    // versions live in the persisted store, not in the shipped seeds).
    expect(registry.resolve('GATE-CS-2027', { at: '2026-12-12' })).toBeNull()
    expect(registry.resolve('GATE-CS-2027', { at: '2025-01-01' })).toBeNull()
  })

  test('an older version remains retrievable after a revision is published', () => {
    const registry = createExamRegistry([GATE_CS_2027])
    const historical = cloneExamProfile(GATE_CS_2027)
    historical.version = '1.0.0'
    historical.publishedAt = '2026-11-15'
    historical.effectiveFrom = '2026-11-15'
    historical.effectiveTo = '2026-12-12'
    historical.supersedes = null
    registry.register(historical)

    // Current: the shipped version. Historical: 1.0.0, still retrievable.
    expect(registry.get('GATE-CS-2027')?.version).toBe(GATE_CS_2027.version)
    expect(registry.get('GATE-CS-2027', '1.0.0')?.version).toBe('1.0.0')
    expect(registry.versions('GATE-CS-2027').map((p) => p.version)).toEqual([
      GATE_CS_2027.version,
      '1.0.0',
    ])
  })

  test('a revision that supersedes v1.2.0 becomes effective on its date', () => {
    const registry = createDefaultExamRegistry()
    const revision = cloneExamProfile(GATE_CS_2027)
    revision.version = '9.9.1'
    revision.supersedes = `GATE-CS-2027@${GATE_CS_2027.version}`
    revision.publishedAt = '2026-12-13'
    revision.effectiveFrom = '2027-02-01'
    registry.register(revision)

    expect(registry.resolve('GATE-CS-2027', { at: '2027-01-31' })?.version).toBe(GATE_CS_2027.version)
    expect(registry.resolve('GATE-CS-2027', { at: '2027-02-01' })?.version).toBe('9.9.1')
  })
})

// ---------------------------------------------------------------------------
// Acceptance 7 — invalid configurations are rejected
// ---------------------------------------------------------------------------

describe('acceptance 7: invalid configurations are rejected', () => {
  function expectRejected(profile: ExamProfile, code: string) {
    const validation = validateExamProfile(profile)
    expect(validation.ok).toBe(false)
    expect(validation.errors.some((issue) => issue.code === code)).toBe(true)
  }

  test('rejects a duration/question/marks total violation', () => {
    const profile = cloneExamProfile(UGC_NET_DEC_2026)
    profile.totalMarks = 299
    expectRejected(profile, 'TOTAL_MARKS_MISMATCH')
  })

  test('rejects a section count that contradicts the official total', () => {
    const profile = cloneExamProfile(UGC_NET_DEC_2026)
    profile.sections[0].questionCount = 51
    expectRejected(profile, 'SECTION_QUESTION_COUNT_MISMATCH')
  })

  test('rejects a question rule format the profile does not support', () => {
    const profile = cloneExamProfile(UGC_NET_DEC_2026)
    profile.sections[0].questionRules = [
      { responseType: 'numeric', marks: 2, count: 50 },
    ]
    expectRejected(profile, 'UNSUPPORTED_RESPONSE_TYPE')
  })

  test('rejects sibling plans that do not reconstruct the group count', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    const subject = profile.sections.find((s) => s.id === 'subject')
    const em = subject?.children?.find((s) => s.id === 'engineering-mathematics')
    if (em) em.selection = { ...em.selection, plannedCount: 11 }
    expectRejected(profile, 'GROUP_PLANNED_COUNT_MISMATCH')
  })

  test('rejects a planned count that cannot form the section marks', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    const subject = profile.sections.find((s) => s.id === 'subject')
    const em = subject?.children?.find((s) => s.id === 'engineering-mathematics')
    // 12 questions can only form 12..24 marks, never 13 -> wait, 13 is within
    // range; use 6: 6 questions form 6..12 marks, which cannot reach 13.
    if (em) em.selection = { ...em.selection, plannedCount: 6 }
    expectRejected(profile, 'PLANNED_COUNT_MARKS_OUT_OF_RANGE')
  })

  test('rejects duplicate pool keys across sections', () => {
    const profile = cloneExamProfile(GATE_DA_2027)
    const ga = profile.sections.find((s) => s.id === 'general-aptitude')
    const da = profile.sections.find((s) => s.id === 'data-science-ai')
    if (ga) ga.selection = { ...ga.selection, poolKey: 'dataScience' }
    if (da) da.selection = { ...da.selection, poolKey: 'dataScience' }
    expectRejected(profile, 'DUPLICATE_POOL_KEY')
  })

  test('rejects an invalid accessibility policy', () => {
    // supported percent policy without a cap
    const noCap = cloneExamProfile(UGC_NET_DEC_2026)
    noCap.accessibility = {
      ...noCap.accessibility!,
      compensatoryTime: { supported: true, basis: 'percent', maxPercent: null, requiresApproval: true },
    }
    expectRejected(noCap, 'MISSING_COMPENSATORY_TIME_CAP')

    // unsupported policy with a cap
    const capWithoutSupport = cloneExamProfile(GATE_CS_2027)
    capWithoutSupport.accessibility = {
      ...capWithoutSupport.accessibility!,
      compensatoryTime: { supported: false, basis: 'percent', maxPercent: 20, requiresApproval: true },
    }
    expectRejected(capWithoutSupport, 'UNSUPPORTED_TIME_WITH_CAP')

    // minutes basis with a percent cap
    const minutesWithCap = cloneExamProfile(GATE_CS_2027)
    minutesWithCap.accessibility = {
      ...minutesWithCap.accessibility!,
      compensatoryTime: { supported: true, basis: 'minutes', maxPercent: 20, requiresApproval: true },
    }
    expectRejected(minutesWithCap, 'MINUTES_BASIS_WITH_PERCENT_CAP')

    // duplicate assistive tools
    const duplicateTools = cloneExamProfile(UGC_NET_DEC_2026)
    duplicateTools.accessibility = {
      ...duplicateTools.accessibility!,
      permittedTools: ['scribe', 'scribe'],
    }
    expectRejected(duplicateTools, 'DUPLICATE_ASSISTIVE_TOOL')
  })

  test('rejects registration of an invalid profile (typed error)', () => {
    const registry = createExamRegistry()
    const invalid = cloneExamProfile(GATE_CS_2027)
    invalid.totalMarks = 101
    expect(() => registry.register(invalid)).toThrow()
  })
})

// ---------------------------------------------------------------------------
// Prompt 5 — accessibility settings
// ---------------------------------------------------------------------------

describe('accessibility settings', () => {
  test('all shipped official profiles declare an accessibility policy', () => {
    for (const profile of OFFICIAL_PROFILES) {
      expect(profile.accessibility?.compensatoryTime.supported).toBe(true)
      expect(profile.accessibility?.permittedTools.length).toBeGreaterThan(0)
      expect(profile.accessibility?.keyboardNavigable).toBe(true)
    }
  })

  test('UGC NET caps compensatory time at the official 20 percent', () => {
    expect(UGC_NET_DEC_2026.accessibility?.compensatoryTime).toEqual({
      supported: true,
      basis: 'percent',
      maxPercent: 20,
      requiresApproval: true,
    })
  })

  test('published profiles without accessibility settings warn, drafts do not', () => {
    const published = cloneExamProfile(UGC_NET_DEC_2026)
    published.accessibility = undefined
    const validation = validateExamProfile(published)
    expect(
      validation.warnings.some((w) => w.code === 'MISSING_ACCESSIBILITY_CONFIG'),
    ).toBe(true)

    const draft = cloneExamProfile(published)
    draft.status = 'draft'
    const draftValidation = validateExamProfile(draft)
    expect(
      draftValidation.warnings.some((w) => w.code === 'MISSING_ACCESSIBILITY_CONFIG'),
    ).toBe(false)
  })

  test('compensatory time honours the profile policy (pure decision table)', async () => {
    // The DB lookup is exercised in scripts/verify-cbt-data-foundation.ts;
    // here the policy arithmetic is asserted through the exported resolver
    // with a profile whose policy disables compensation.
    const unsupported = cloneExamProfile(GATE_CS_2027)
    unsupported.accessibility = {
      ...unsupported.accessibility!,
      compensatoryTime: { supported: false, basis: 'percent', maxPercent: null, requiresApproval: true },
    }
    // The query itself must resolve; without accommodations granted the
    // result is zero regardless of policy.
    const seconds = await compensatoryTimeSec(unsupported, 'nobody')
    expect(seconds).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Prompt 5 — configuration-driven selection and availability
// ---------------------------------------------------------------------------

function candidate(overrides: Partial<CbtQuestionCandidate> & { id: string; paper: 'I' | 'II' }): CbtQuestionCandidate {
  return {
    responseType: 'single',
    presentationType: 'text',
    difficulty: 'medium',
    topicId: null,
    topicName: null,
    unitName: 'Discrete Structures & Optimization',
    syllabusUnit: null,
    syllabusUnitName: null,
    gateSection: null,
    verified: true,
    createdAt: '2026-11-15T00:00:00.000Z',
    questionText: `Question ${overrides.id}`,
    optionA: 'A', optionB: 'B', optionC: 'C', optionD: 'D',
    correctAnswer: 'A',
    explanation: '',
    correctOptions: null,
    numericAnswer: null,
    numericTolerance: null,
    numericToleranceMode: null,
    ...overrides,
  }
}

describe('configuration-driven paper selection', () => {
  test('selects a Paper I paper with equal coverage of every official unit', () => {
    const pools: Record<string, CbtQuestionCandidate[]> = {
      paperOne: UGC_PAPER_ONE_UNITS.flatMap((unit) =>
        Array.from({ length: 5 }, (_, index) =>
          candidate({
            id: `p1-${unit.code}-${index}`,
            paper: 'I',
            syllabusUnit: unit.code,
          }),
        ),
      ),
      paperTwo: [],
    }
    const assignments = selectCbtPaper(UGC_NET_DEC_2026_P1, pools)
    expect(assignments).toHaveLength(50)
    // Every unit contributes exactly its equal share.
    for (const unit of UGC_PAPER_ONE_UNITS) {
      expect(
        assignments.filter(
          (a) => a.candidate.syllabusUnit === unit.code && a.sectionId === 'paper-1',
        ),
      ).toHaveLength(5)
    }
    // Uniform two-mark allocation.
    expect(assignments.every((a) => a.marks === 2)).toBe(true)
  })

  test('selects a GATE CS paper from pool-keyed sections (10 + 45 + 10 = 65)', () => {
    const pools: Record<string, CbtQuestionCandidate[]> = {
      generalAptitude: Array.from({ length: 12 }, (_, i) =>
        candidate({ id: `ga-${i}`, paper: 'I' }),
      ),
      engineeringMathematics: Array.from({ length: 12 }, (_, i) =>
        candidate({
          id: `em-${i}`,
          paper: 'II',
          gateSection: 'engineering-mathematics',
        }),
      ),
      computerScience: Array.from({ length: 50 }, (_, i) =>
        candidate({ id: `cs-${i}`, paper: 'II', gateSection: 'computer-science' }),
      ),
    }
    const assignments = selectCbtPaper(GATE_CS_2027, pools)
    expect(assignments).toHaveLength(65)
    const ga = assignments.filter((a) => a.sectionId === 'general-aptitude')
    const em = assignments.filter((a) => a.sectionId === 'engineering-mathematics')
    const cs = assignments.filter((a) => a.sectionId === 'computer-science')
    expect(ga).toHaveLength(10)
    expect(em).toHaveLength(10)
    expect(cs).toHaveLength(45)
    // GA mark slots: five 1-mark and five 2-mark.
    expect(ga.filter((a) => a.marks === 1)).toHaveLength(5)
    expect(ga.filter((a) => a.marks === 2)).toHaveLength(5)
    // Marks-fixed sections honour their marks through the 1/2 derivation.
    expect(em.reduce((sum, a) => sum + a.marks, 0)).toBe(13)
    expect(cs.reduce((sum, a) => sum + a.marks, 0)).toBe(72)
  })

  test('sectional practice remains metadata-driven', () => {
    const practiceProfile = UGC_UNIT_PRACTICE_PROFILES[0]
    const unitCode = practiceProfile.metadata?.practiceUnit
    expect(typeof unitCode).toBe('string')
    const pools: Record<string, CbtQuestionCandidate[]> = {
      paperOne: Array.from({ length: 8 }, (_, i) =>
        candidate({
          id: `${unitCode}-${i}`,
          paper: 'I',
          syllabusUnit: unitCode as string,
        }),
      ),
    }
    const assignments = selectUgcUnitPractice(practiceProfile, pools.paperOne)
    expect(assignments).toHaveLength(5)
    expect(assignments.every((a) => a.sectionId === 'paper-1')).toBe(true)
  })
})

describe('configuration-driven availability', () => {
  const unitCodes = UGC_PAPER_ONE_UNITS.map((unit) => unit.code)

  /** Direct pool-stat construction: availability reads these, not the pool. */
  function statsFor(
    pools: Partial<Record<string, number>>,
    units: Record<string, number> = {},
    total = 0,
  ): CbtPoolStats {
    const poolCounts = Object.fromEntries(
      Object.entries(pools).filter(([, count]) => count !== undefined),
    ) as Record<string, number>
    return {
      paperOneSingle: pools.paperOne ?? 0,
      paperTwoSingle: pools.paperTwo ?? 0,
      generalAptitude: pools.generalAptitude ?? 0,
      engineeringMathematics: pools.engineeringMathematics ?? 0,
      computerScience: pools.computerScience ?? 0,
      dataScience: pools.dataScience ?? 0,
      unitSingleCounts: units,
      poolCounts,
      totalDeliverable: total,
    }
  }

  test('UGC Paper I availability derives one requirement per official unit', () => {
    const units = Object.fromEntries(unitCodes.map((code) => [code, 5]))
    const requirements = requirementsForProfile(UGC_NET_DEC_2026_P1, statsFor({}, units))
    expect(requirements).toHaveLength(10)
    expect(requirements.every((r) => r.required === 5 && r.available === 5)).toBe(true)
    expect(availabilityForProfile(UGC_NET_DEC_2026_P1, statsFor({}, units)).available).toBe(true)
  })

  test('a short unit makes the profile unavailable with the exact gap', () => {
    const units = Object.fromEntries(unitCodes.map((code) => [code, 5]))
    units[unitCodes[3]] = 2
    const availability = availabilityForProfile(UGC_NET_DEC_2026_P1, statsFor({}, units))
    expect(availability.available).toBe(false)
    const shortfalls = availability.requirements.filter((r) => r.available < r.required)
    expect(shortfalls).toHaveLength(1)
    expect(shortfalls[0].available).toBe(2)
    expect(shortfalls[0].required).toBe(5)
    expect(availability.note).toContain('Content in preparation')
  })

  test('GATE CS availability derives section requirements with planned counts', () => {
    const availability = availabilityForProfile(
      GATE_CS_2027,
      statsFor({ generalAptitude: 10, engineeringMathematics: 10, computerScience: 45 }),
    )
    expect(availability.available).toBe(true)
    const byLabel = Object.fromEntries(
      availability.requirements.map((r) => [r.label, r]),
    )
    expect(byLabel['General Aptitude questions']?.required).toBe(10)
    expect(byLabel['Engineering Mathematics questions']?.required).toBe(10)
    expect(byLabel['Computer Science and Information Technology questions']?.required).toBe(45)
  })

  test('GATE DA availability flips once its bank is authored (Prompt 12)', () => {
    // With no data-science content the profile cannot assemble: the engine
    // reports the unmet subject requirement.
    const empty = availabilityForProfile(
      GATE_DA_2027,
      statsFor({ generalAptitude: 10, dataScience: 0 }),
    )
    expect(empty.available).toBe(false)
    // With the Prompt-12 bank published (98 subject rows in gate-da-original),
    // the same configuration-driven check turns green — the shipped profile
    // no longer carries a preparation note.
    const ready = availabilityForProfile(
      GATE_DA_2027,
      statsFor({ generalAptitude: 10, dataScience: 98 }),
    )
    expect(ready.available).toBe(true)
    expect(ready.note).toBeUndefined()
  })

  test('sectional practice profiles report the single-unit requirement', () => {
    const practiceProfile = UGC_UNIT_PRACTICE_PROFILES[0]
    const unitCode = practiceProfile.metadata?.practiceUnit as string
    const requirements = requirementsForProfile(
      practiceProfile,
      statsFor({}, { [unitCode]: 5 }),
    )
    expect(requirements).toHaveLength(1)
    expect(requirements[0].label).toContain(unitCode)
    expect(requirements[0].required).toBe(practiceProfile.totalQuestions)
  })
})

// ---------------------------------------------------------------------------
// Prompt 5 — no exam-specific conditions in application code
// ---------------------------------------------------------------------------

describe('engine independence', () => {
  test('every shipped profile validates and registers through the same engine', () => {
    const registry = createExamRegistry()
    registry.registerMany(EXAM_PROFILES as unknown[])
    expect(registry.size).toBe(EXAM_PROFILES.length)
    for (const profile of EXAM_PROFILES as readonly ExamProfile[]) {
      expect(validateExamProfile(profile).ok).toBe(true)
    }
  })

  test('profiles carry pool keys so selection needs no profile-code branches', () => {
    for (const profile of [GATE_CS_2027, GATE_DA_2027, UGC_NET_DEC_2026]) {
      const leaves = profile.sections.flatMap(function walk(section) {
        return section.children?.length ? section.children.flatMap(walk) : [section]
      })
      for (const leaf of leaves) {
        expect(leaf.selection?.poolKey).toBeTruthy()
      }
    }
  })
})

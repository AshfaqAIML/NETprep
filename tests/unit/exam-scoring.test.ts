/**
 * Server-side scoring tests for the centralized examination engine.
 *
 * Run: bun test tests/unit/exam-scoring.test.ts
 */

import { describe, expect, test } from 'bun:test'
import {
  GATE_CS_2027,
  GATE_DA_2027,
  UGC_NET_DEC_2026,
  ExamScoringError,
  cloneExamProfile,
  findScoringStrategy,
  getLeafSections,
  listScoringStrategies,
  scoreExam,
  scoreQuestion,
  validateExamPaper,
  validateExamProfile,
} from '../../src/lib/exam/index.ts'
import type { ExamQuestion } from '../../src/lib/exam/index.ts'
import {
  answerAll,
  buildGateCsPaper,
  buildGateDaPaper,
  buildUgcPaper,
  partialPaper,
  singleQuestion,
} from './exam-fixtures.ts'

const partialValidation = {
  enforceQuestionCount: false,
  enforceMarks: false,
} as const

const fixedNow = '2026-11-15T00:00:00.000Z'

function resultFor(
  profile: typeof GATE_CS_2027,
  questions: ExamQuestion[],
  responses: Record<string, { questionId: string; selectedOptionId?: string; selectedOptionIds?: string[]; numericValue?: number | string | null }>,
) {
  return scoreExam(profile, partialPaper(profile, questions), responses, {
    paperValidation: partialValidation,
    now: fixedNow,
  })
}

describe('UGC NET scoring', () => {
  test('awards +2 per correct answer with no negative marking', () => {
    const paper = buildUgcPaper()
    const responses = answerAll(paper)
    responses['ugc-p1-0'] = { questionId: 'ugc-p1-0', selectedOptionId: 'B' }
    delete responses['ugc-p1-1']

    const result = scoreExam(UGC_NET_DEC_2026, paper, responses, { now: fixedNow })
    expect(result.totals.correct).toBe(148)
    expect(result.totals.incorrect).toBe(1)
    expect(result.totals.unanswered).toBe(1)
    expect(result.totals.marksAwarded).toBe(296)
    expect(result.totals.penalty).toBe(0)
    expect(result.totals.finalScore).toBe(296)
    expect(result.totals.maxMarks).toBe(300)
    expect(result.exact.finalScore).toEqual({ numerator: 296, denominator: 1 })

    const paper1 = result.sections.find((section) => section.sectionId === 'paper-1')
    const paper2 = result.sections.find((section) => section.sectionId === 'paper-2')
    expect(paper1?.correct).toBe(48)
    expect(paper1?.finalScore).toBe(96)
    expect(paper2?.correct).toBe(100)
    expect(paper2?.finalScore).toBe(200)
  })

  test('computes accuracy on the attempted basis by default', () => {
    const questions = [
      singleQuestion('u1', 'paper-1', 2),
      singleQuestion('u2', 'paper-1', 2),
      singleQuestion('u3', 'paper-1', 2),
      singleQuestion('u4', 'paper-1', 2),
    ]
    const responses = {
      u1: { questionId: 'u1', selectedOptionId: 'A' },
      u2: { questionId: 'u2', selectedOptionId: 'A' },
      u3: { questionId: 'u3', selectedOptionId: 'B' },
    }
    const result = resultFor(UGC_NET_DEC_2026, questions, responses)
    expect(result.totals.correct).toBe(2)
    expect(result.totals.incorrect).toBe(1)
    expect(result.totals.unanswered).toBe(1)
    expect(result.totals.finalScore).toBe(4)
    expect(result.totals.accuracy).toBe(66.67)
  })

  test('can compute accuracy on the total-question basis when configured', () => {
    const profile = cloneExamProfile(UGC_NET_DEC_2026)
    profile.result.accuracyBasis = 'total'
    const questions = [
      singleQuestion('u1', 'paper-1', 2),
      singleQuestion('u2', 'paper-1', 2),
      singleQuestion('u3', 'paper-1', 2),
      singleQuestion('u4', 'paper-1', 2),
    ]
    const result = scoreExam(
      profile,
      partialPaper(profile, questions),
      {
        u1: { questionId: 'u1', selectedOptionId: 'A' },
        u2: { questionId: 'u2', selectedOptionId: 'A' },
        u3: { questionId: 'u3', selectedOptionId: 'B' },
      },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.accuracy).toBe(50)
  })
})

describe('GATE MCQ negative marking', () => {
  test('deducts exactly 1/3 for a wrong 1-mark MCQ and 2/3 for a wrong 2-mark MCQ', () => {
    const questions = [
      singleQuestion('g1', 'computer-science', 1),
      singleQuestion('g2', 'computer-science', 2),
    ]
    const result = resultFor(GATE_CS_2027, questions, {
      g1: { questionId: 'g1', selectedOptionId: 'B' },
      g2: { questionId: 'g2', selectedOptionId: 'B' },
    })

    expect(result.questions[0].outcome).toBe('incorrect')
    expect(result.questions[0].marksAwardedExact).toEqual({ numerator: 0, denominator: 1 })
    expect(result.questions[0].penaltyExact).toEqual({ numerator: 1, denominator: 3 })
    expect(result.questions[0].netMarksExact).toEqual({ numerator: -1, denominator: 3 })

    expect(result.questions[1].outcome).toBe('incorrect')
    expect(result.questions[1].penaltyExact).toEqual({ numerator: 2, denominator: 3 })
    expect(result.questions[1].netMarksExact).toEqual({ numerator: -2, denominator: 3 })

    expect(result.exact.rawScore).toEqual({ numerator: -1, denominator: 1 })
    expect(result.totals.rawScore).toBe(-1)
    expect(result.totals.penalty).toBe(1)
  })

  test('awards full marks for correct MCQs and zero for skipped MCQs', () => {
    const questions = [
      singleQuestion('g1', 'computer-science', 1),
      singleQuestion('g2', 'computer-science', 2),
    ]
    const result = resultFor(GATE_CS_2027, questions, {
      g1: { questionId: 'g1', selectedOptionId: 'A' },
    })
    expect(result.totals.correct).toBe(1)
    expect(result.totals.unanswered).toBe(1)
    expect(result.totals.finalScore).toBe(1)
    expect(result.exact.finalScore).toEqual({ numerator: 1, denominator: 1 })
  })

  test('preserves the exact fraction while rounding only the display score', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    profile.result.roundingDecimals = 3
    const result = scoreExam(
      profile,
      partialPaper(profile, [singleQuestion('g1', 'computer-science', 1)]),
      { g1: { questionId: 'g1', selectedOptionId: 'B' } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.rawScore).toBe(-0.333)
    expect(result.totals.finalScore).toBe(-0.333)
    expect(result.exact.finalScore).toEqual({ numerator: -1, denominator: 3 })
  })

  test('clamps a negative total only when the profile requests it', () => {
    const wrong = { g1: { questionId: 'g1', selectedOptionId: 'B' } }
    const normal = resultFor(
      GATE_CS_2027,
      [singleQuestion('g1', 'computer-science', 1)],
      wrong,
    )
    expect(normal.totals.rawScore).toBe(-0.33)
    expect(normal.totals.finalScore).toBe(-0.33)
    expect(normal.exact.finalScore).toEqual({ numerator: -1, denominator: 3 })

    const clampedProfile = cloneExamProfile(GATE_CS_2027)
    clampedProfile.result.clampTotalToZero = true
    const clamped = scoreExam(
      clampedProfile,
      partialPaper(clampedProfile, [singleQuestion('g1', 'computer-science', 1)]),
      wrong,
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(clamped.totals.rawScore).toBe(-0.33)
    expect(clamped.totals.finalScore).toBe(0)
    expect(clamped.exact.rawScore).toEqual({ numerator: -1, denominator: 3 })
    expect(clamped.exact.finalScore).toEqual({ numerator: 0, denominator: 1 })
  })

  test('clamping the total does not rewrite signed section scores', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    profile.result.clampTotalToZero = true
    const questions = [
      singleQuestion('ga-correct', 'general-aptitude', 1),
      singleQuestion('cs-wrong-1', 'computer-science', 2),
      singleQuestion('cs-wrong-2', 'computer-science', 2),
      singleQuestion('cs-wrong-3', 'computer-science', 2),
    ]
    const result = scoreExam(
      profile,
      partialPaper(profile, questions),
      {
        'ga-correct': { questionId: 'ga-correct', selectedOptionId: 'A' },
        'cs-wrong-1': { questionId: 'cs-wrong-1', selectedOptionId: 'B' },
        'cs-wrong-2': { questionId: 'cs-wrong-2', selectedOptionId: 'B' },
        'cs-wrong-3': { questionId: 'cs-wrong-3', selectedOptionId: 'B' },
      },
      { paperValidation: partialValidation, now: fixedNow },
    )
    const ga = result.sections.find((section) => section.sectionId === 'general-aptitude')
    const cs = result.sections.find((section) => section.sectionId === 'computer-science')
    expect(result.totals.finalScore).toBe(0)
    expect(result.exact.finalScore).toEqual({ numerator: 0, denominator: 1 })
    expect(ga?.finalScore).toBe(1)
    expect(cs?.finalScore).toBe(-2)
  })
})

describe('GATE MSQ scoring', () => {
  const msq: ExamQuestion = {
    id: 'msq',
    sectionId: 'computer-science',
    responseType: 'multiple',
    marks: 2,
    correctOptionIds: ['A', 'C'],
    presentationType: 'text',
  }

  test('awards full marks only for the exact correct combination', () => {
    const exact = scoreQuestion(GATE_CS_2027, msq, {
      questionId: 'msq',
      selectedOptionIds: ['C', 'A'],
    })
    expect(exact.outcome).toBe('correct')
    expect(exact.marksAwarded).toBe(2)
    expect(exact.penalty).toBe(0)

    const subset = scoreQuestion(GATE_CS_2027, msq, {
      questionId: 'msq',
      selectedOptionIds: ['A'],
    })
    expect(subset.outcome).toBe('incorrect')
    expect(subset.marksAwarded).toBe(0)
    expect(subset.penalty).toBe(0)

    const superset = scoreQuestion(GATE_CS_2027, msq, {
      questionId: 'msq',
      selectedOptionIds: ['A', 'B', 'C'],
    })
    expect(superset.outcome).toBe('incorrect')
    expect(superset.marksAwarded).toBe(0)
    expect(superset.penalty).toBe(0)

    const unanswered = scoreQuestion(GATE_CS_2027, msq, null)
    expect(unanswered.outcome).toBe('unanswered')
    expect(unanswered.netMarks).toBe(0)
  })

  test('never applies partial marking through scoreExam', () => {
    const result = resultFor(GATE_CS_2027, [msq], {
      msq: { questionId: 'msq', selectedOptionIds: ['A'] },
    })
    expect(result.totals.correct).toBe(0)
    expect(result.totals.incorrect).toBe(1)
    expect(result.totals.finalScore).toBe(0)
    expect(result.totals.penalty).toBe(0)
  })
})

describe('GATE NAT scoring', () => {
  const nat: ExamQuestion = {
    id: 'nat',
    sectionId: 'computer-science',
    responseType: 'numeric',
    marks: 2,
    numericAnswer: { value: 3.14, precision: 2 },
    presentationType: 'text',
  }

  test('honours the configured decimal precision', () => {
    expect(
      scoreQuestion(GATE_CS_2027, nat, { questionId: 'nat', numericValue: 3.141 }).outcome,
    ).toBe('correct')
    expect(
      scoreQuestion(GATE_CS_2027, nat, { questionId: 'nat', numericValue: 3.146 }).outcome,
    ).toBe('incorrect')
    expect(
      scoreQuestion(GATE_CS_2027, nat, { questionId: 'nat', numericValue: '3.14' }).outcome,
    ).toBe('correct')
    expect(
      scoreQuestion(GATE_CS_2027, nat, { questionId: 'nat', numericValue: null }).outcome,
    ).toBe('unanswered')
  })

  test('honours absolute tolerance overrides', () => {
    const tolerant: ExamQuestion = {
      ...nat,
      numericAnswer: {
        value: 3.14,
        precision: 2,
        tolerance: 0.01,
        toleranceMode: 'absolute',
      },
    }
    expect(
      scoreQuestion(GATE_CS_2027, tolerant, {
        questionId: 'nat',
        numericValue: 3.145,
      }).outcome,
    ).toBe('correct')
    expect(
      scoreQuestion(GATE_CS_2027, tolerant, {
        questionId: 'nat',
        numericValue: 3.16,
      }).outcome,
    ).toBe('incorrect')
  })

  test('honours relative tolerance overrides', () => {
    const relative: ExamQuestion = {
      ...nat,
      numericAnswer: {
        value: 100,
        precision: 2,
        tolerance: 0.01,
        toleranceMode: 'relative',
      },
    }
    expect(
      scoreQuestion(GATE_CS_2027, relative, {
        questionId: 'nat',
        numericValue: 100.5,
      }).outcome,
    ).toBe('correct')
    expect(
      scoreQuestion(GATE_CS_2027, relative, {
        questionId: 'nat',
        numericValue: 101.5,
      }).outcome,
    ).toBe('incorrect')
  })

  test('toleranceMode none requires an exact rounded match', () => {
    const strict: ExamQuestion = {
      ...nat,
      numericAnswer: {
        value: 3.14,
        precision: 2,
        tolerance: 0.01,
        toleranceMode: 'none',
      },
    }
    expect(
      scoreQuestion(GATE_CS_2027, strict, {
        questionId: 'nat',
        numericValue: 3.145,
      }).outcome,
    ).toBe('incorrect')
    expect(
      scoreQuestion(GATE_CS_2027, strict, {
        questionId: 'nat',
        numericValue: 3.14,
      }).outcome,
    ).toBe('correct')
  })

  test('NAT never applies negative marking', () => {
    const result = resultFor(GATE_CS_2027, [nat], {
      nat: { questionId: 'nat', numericValue: 99 },
    })
    expect(result.totals.incorrect).toBe(1)
    expect(result.totals.penalty).toBe(0)
    expect(result.totals.finalScore).toBe(0)
  })
})

describe('dropped-question policy', () => {
  const dropped: ExamQuestion = {
    id: 'dropped',
    sectionId: 'computer-science',
    responseType: 'single',
    marks: 2,
    status: 'dropped',
  }

  test('award-all gives every candidate the question marks', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    profile.marking.droppedQuestion = 'award-all'
    const unanswered = scoreQuestion(profile, dropped, null)
    expect(unanswered.outcome).toBe('dropped-bonus')
    expect(unanswered.marksAwarded).toBe(2)
    expect(unanswered.netMarks).toBe(2)
    expect(unanswered.answered).toBe(false)

    const result = scoreExam(
      profile,
      partialPaper(profile, [dropped]),
      {},
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.dropped).toBe(1)
    expect(result.totals.finalScore).toBe(2)
  })

  test('award-attempted only gives marks to candidates who answered', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    profile.marking.droppedQuestion = 'award-attempted'
    expect(scoreQuestion(profile, dropped, null).outcome).toBe('dropped')
    expect(scoreQuestion(profile, dropped, null).netMarks).toBe(0)

    const answered = scoreQuestion(profile, dropped, {
      questionId: 'dropped',
      selectedOptionId: 'B',
    })
    expect(answered.outcome).toBe('dropped-bonus')
    expect(answered.netMarks).toBe(2)
  })

  test('none gives no marks under any circumstances', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    profile.marking.droppedQuestion = 'none'
    expect(scoreQuestion(profile, dropped, null).netMarks).toBe(0)
    expect(
      scoreQuestion(profile, dropped, {
        questionId: 'dropped',
        selectedOptionId: 'A',
      }).netMarks,
    ).toBe(0)
  })
})

describe('full-paper totals and section breakdowns', () => {
  test('UGC combined paper totals 300 with Paper I and Paper II sections', () => {
    const paper = buildUgcPaper()
    const result = scoreExam(UGC_NET_DEC_2026, paper, answerAll(paper), { now: fixedNow })
    expect(result.totals.finalScore).toBe(300)
    expect(result.totals.correct).toBe(150)
    expect(result.totals.accuracy).toBe(100)
    expect(result.sections.find((section) => section.sectionId === 'paper-1')?.finalScore).toBe(100)
    expect(result.sections.find((section) => section.sectionId === 'paper-2')?.finalScore).toBe(200)
  })

  test('GATE CS totals 100 and exposes GA, subject, EM and CS sections', () => {
    const paper = buildGateCsPaper()
    const result = scoreExam(GATE_CS_2027, paper, answerAll(paper), { now: fixedNow })
    expect(result.totals.finalScore).toBe(100)
    expect(result.totals.correct).toBe(65)
    expect(result.totals.accuracy).toBe(100)

    const sections = new Map(result.sections.map((section) => [section.sectionId, section]))
    expect(sections.get('general-aptitude')?.questionCount).toBe(10)
    expect(sections.get('general-aptitude')?.maxMarks).toBe(15)
    expect(sections.get('general-aptitude')?.finalScore).toBe(15)
    expect(sections.get('subject')?.questionCount).toBe(55)
    expect(sections.get('subject')?.maxMarks).toBe(85)
    expect(sections.get('subject')?.finalScore).toBe(85)
    expect(sections.get('engineering-mathematics')?.questionCount).toBe(9)
    expect(sections.get('engineering-mathematics')?.maxMarks).toBe(13)
    expect(sections.get('engineering-mathematics')?.finalScore).toBe(13)
    expect(sections.get('engineering-mathematics')?.parentSectionIds).toEqual(['subject'])
    expect(sections.get('computer-science')?.questionCount).toBe(46)
    expect(sections.get('computer-science')?.maxMarks).toBe(72)
    expect(sections.get('computer-science')?.finalScore).toBe(72)
    expect(sections.get('computer-science')?.parentSectionIds).toEqual(['subject'])
  })

  test('GATE DA totals 100 with a 55-question/85-mark DS&AI section', () => {
    const paper = buildGateDaPaper()
    const result = scoreExam(GATE_DA_2027, paper, answerAll(paper), { now: fixedNow })
    expect(result.totals.finalScore).toBe(100)
    const ds = result.sections.find((section) => section.sectionId === 'data-science-ai')
    expect(ds?.questionCount).toBe(55)
    expect(ds?.maxMarks).toBe(85)
    expect(ds?.finalScore).toBe(85)
  })
})

describe('scoring safety', () => {
  test('refuses to score a paper that fails validation', () => {
    const paper = buildUgcPaper()
    paper.questions[0].correctOptionId = null
    expect(() => scoreExam(UGC_NET_DEC_2026, paper, {})).toThrow(ExamScoringError)
  })

  test('refuses to score with an invalid profile', () => {
    const invalid = cloneExamProfile(GATE_CS_2027)
    invalid.totalMarks = 101
    expect(() => scoreExam(invalid, buildGateCsPaper(), {})).toThrow(ExamScoringError)
  })

  test('rejects duplicate responses for the same question', () => {
    const paper = partialPaper(GATE_CS_2027, [
      singleQuestion('g1', 'computer-science', 1),
    ])
    expect(() =>
      scoreExam(
        GATE_CS_2027,
        paper,
        [
          { questionId: 'g1', selectedOptionId: 'A' },
          { questionId: 'g1', selectedOptionId: 'B' },
        ],
        { paperValidation: partialValidation, now: fixedNow },
      ),
    ).toThrow('Duplicate response')
  })
})

describe('scoring strategy selection (Prompt 8)', () => {
  test('stamps the default strategy when the profile predates marking.strategy', () => {
    const legacy = cloneExamProfile(GATE_CS_2027)
    delete legacy.marking.strategy
    const result = scoreExam(
      legacy,
      partialPaper(legacy, [singleQuestion('g1', 'computer-science', 1)]),
      { g1: { questionId: 'g1', selectedOptionId: 'A' } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.strategy).toEqual({
      id: 'netprep-standard',
      version: 1,
      name: 'NETPrep standard marking (MCQ/MSQ/NAT)',
    })
  })

  test('stamps the strategy the shipped profiles declare', () => {
    const firstSectionFor = (profile: typeof GATE_CS_2027): string =>
      getLeafSections(profile)[0].section.id
    for (const profile of [UGC_NET_DEC_2026, GATE_CS_2027, GATE_DA_2027]) {
      const result = scoreExam(
        profile,
        partialPaper(profile, [
          singleQuestion(`${profile.id}-q1`, firstSectionFor(profile), 2),
        ]),
        {},
        { paperValidation: partialValidation, now: fixedNow },
      )
      expect(result.strategy.id).toBe('netprep-standard')
      expect(result.strategy.version).toBe(1)
    }
  })

  test('an unknown strategy fails profile validation before scoring', () => {
    const broken = cloneExamProfile(GATE_CS_2027)
    broken.marking.strategy = { id: 'does-not-exist', version: 7 }
    const validation = validateExamProfile(broken)
    expect(validation.ok).toBe(false)
    expect(
      validation.errors.some((entry) => entry.code === 'UNKNOWN_SCORING_STRATEGY'),
    ).toBe(true)
    expect(() =>
      scoreExam(broken, buildGateCsPaper(), {}),
    ).toThrow(ExamScoringError)
  })

  test('a malformed strategy reference fails profile validation', () => {
    const broken = cloneExamProfile(GATE_CS_2027)
    broken.marking.strategy = { id: 'netprep-standard', version: 0 }
    const validation = validateExamProfile(broken)
    expect(validation.ok).toBe(false)
    // The structural schema rejects the malformed reference first.
    expect(
      validation.errors.some((entry) => entry.code === 'SCHEMA_INVALID'),
    ).toBe(true)
  })

  test('scoring skips validation only on request and still refuses unknown strategies', () => {
    const broken = cloneExamProfile(GATE_CS_2027)
    broken.marking.strategy = { id: 'does-not-exist', version: 1 }
    expect(() =>
      scoreExam(
        broken,
        partialPaper(broken, [singleQuestion('g1', 'computer-science', 1)]),
        {},
        {
          validateProfile: false,
          paperValidation: {
            enforceQuestionCount: false,
            enforceMarks: false,
            enforceProfileVersion: false,
          },
          now: fixedNow,
        },
      ),
    ).toThrow(ExamScoringError)
  })

  test('the registry lists the standard strategy and nothing unversioned', () => {
    const strategies = listScoringStrategies()
    expect(strategies.length).toBeGreaterThanOrEqual(1)
    expect(strategies.every((entry) => Number.isInteger(entry.version) && entry.version >= 1)).toBe(true)
    expect(findScoringStrategy({ id: 'netprep-standard', version: 1 })).not.toBeNull()
    expect(findScoringStrategy({ id: 'netprep-standard', version: 2 })).toBeNull()
  })
})

describe('NAT range answer keys (Prompt 8)', () => {
  const rangeQuestion = (
    id: string,
    marks: number,
    range: { min: number; max: number },
    precision = 2,
  ): ExamQuestion => ({
    ...singleQuestion(id, 'computer-science', marks),
    responseType: 'numeric',
    correctOptionId: null,
    numericAnswer: { value: range.min, range, precision },
  })

  test('accepts both interval endpoints inclusively', () => {
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [rangeQuestion('nat-1', 2, { min: 3.5, max: 7.25 })]),
      {
        'nat-1': { questionId: 'nat-1', numericValue: 3.5 },
      },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.correct).toBe(1)
    expect(result.exact.finalScore).toEqual({ numerator: 2, denominator: 1 })
  })

  test('accepts values strictly inside the interval and rejects values outside it', () => {
    const inside = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [rangeQuestion('nat-1', 2, { min: 3.5, max: 7.25 })]),
      { 'nat-1': { questionId: 'nat-1', numericValue: 5 } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(inside.totals.finalScore).toBe(2)

    const tooLow = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [rangeQuestion('nat-1', 2, { min: 3.5, max: 7.25 })]),
      { 'nat-1': { questionId: 'nat-1', numericValue: 3.49 } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(tooLow.totals.finalScore).toBe(0)
    expect(tooLow.totals.incorrect).toBe(1)
    expect(tooLow.totals.penalty).toBe(0)
  })

  test('the range wins over value/tolerance and honours precision rounding', () => {
    // The key says value 1 tolerance 0 (exact match on 1), but the explicit
    // range [1.2, 2.0] must govern instead.
    const question: ExamQuestion = {
      ...singleQuestion('nat-1', 'computer-science', 1, 'A'),
      responseType: 'numeric',
      correctOptionId: null,
      numericAnswer: { value: 1, tolerance: 0, precision: 1, range: { min: 1.2, max: 2 } },
    }
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [question]),
      { 'nat-1': { questionId: 'nat-1', numericValue: 1.25 } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    // 1.25 rounds to 1.2 at precision 1, which is the inclusive lower bound.
    expect(result.totals.correct).toBe(1)
  })

  test('rejects a malformed range in paper validation', () => {
    const paper = partialPaper(GATE_CS_2027, [
      rangeQuestion('nat-1', 2, { min: 7.25, max: 3.5 }),
    ])
    const validation = validateExamPaper(GATE_CS_2027, paper, partialValidation)
    expect(validation.ok).toBe(false)
    expect(
      validation.errors.some((entry) => entry.code === 'INVALID_ANSWER_KEY'),
    ).toBe(true)
  })
})

describe('question-type performance rollup (Prompt 8)', () => {
  test('separates MCQ, MSQ and NAT performance with official arithmetic', () => {
    const profile = cloneExamProfile(GATE_CS_2027)
    const questions: ExamQuestion[] = [
      singleQuestion('mcq-c1', 'computer-science', 1),
      singleQuestion('mcq-c2', 'computer-science', 2),
      singleQuestion('mcq-w1', 'computer-science', 1),
      singleQuestion('mcq-w2', 'computer-science', 2),
      singleQuestion('mcq-u', 'computer-science', 1),
      {
        ...singleQuestion('msq-c', 'computer-science', 2, 'A'),
        responseType: 'multiple',
        correctOptionIds: ['A', 'C'],
      },
      {
        ...singleQuestion('msq-w', 'computer-science', 2, 'A'),
        responseType: 'multiple',
        correctOptionIds: ['A', 'C'],
      },
      {
        ...singleQuestion('nat-c', 'computer-science', 2, 'A'),
        responseType: 'numeric',
        correctOptionId: null,
        numericAnswer: { value: 4.5, tolerance: 0.05, toleranceMode: 'absolute', precision: 2 },
      },
      {
        ...singleQuestion('nat-u', 'computer-science', 1, 'A'),
        responseType: 'numeric',
        correctOptionId: null,
        numericAnswer: { value: 10, precision: 2 },
      },
    ]
    const result = scoreExam(
      profile,
      partialPaper(profile, questions),
      {
        'mcq-c1': { questionId: 'mcq-c1', selectedOptionId: 'A', timeSpentSec: 30 },
        'mcq-c2': { questionId: 'mcq-c2', selectedOptionId: 'A', timeSpentSec: 40 },
        'mcq-w1': { questionId: 'mcq-w1', selectedOptionId: 'B', timeSpentSec: 20 },
        'mcq-w2': { questionId: 'mcq-w2', selectedOptionId: 'B', timeSpentSec: 25 },
        'msq-c': { questionId: 'msq-c', selectedOptionIds: ['C', 'A'], timeSpentSec: 60 },
        'msq-w': { questionId: 'msq-w', selectedOptionIds: ['A'], timeSpentSec: 50 },
        'nat-c': { questionId: 'nat-c', numericValue: '4.52', timeSpentSec: 70 },
      },
      { paperValidation: partialValidation, now: fixedNow },
    )

    const byType = new Map(result.responseTypes.map((row) => [row.responseType, row]))
    const mcq = byType.get('single')
    const msq = byType.get('multiple')
    const nat = byType.get('numeric')

    // MCQ: 2 correct (1+2 marks), 2 wrong (-1/3, -2/3), 1 unanswered.
    expect(mcq).toMatchObject({
      questionCount: 5,
      answered: 4,
      correct: 2,
      incorrect: 2,
      unanswered: 1,
      marksAvailable: 7,
      marksAwarded: 3,
      penalty: 1,
      netMarks: 2,
      accuracy: 50,
      timeSpentSec: 115,
    })
    // MSQ: exact-match correct only, no penalty for the wrong combination.
    expect(msq).toMatchObject({
      questionCount: 2,
      answered: 2,
      correct: 1,
      incorrect: 1,
      unanswered: 0,
      marksAvailable: 4,
      marksAwarded: 2,
      penalty: 0,
      netMarks: 2,
      accuracy: 50,
      timeSpentSec: 110,
    })
    // NAT: correct within tolerance, no penalty, one unanswered.
    expect(nat).toMatchObject({
      questionCount: 2,
      answered: 1,
      correct: 1,
      incorrect: 0,
      unanswered: 1,
      marksAvailable: 3,
      marksAwarded: 2,
      penalty: 0,
      netMarks: 2,
      accuracy: 100,
      timeSpentSec: 70,
    })

    // The rollup is additive: it must reconcile with the official totals.
    expect(result.totals.finalScore).toBe(6)
    expect(result.totals.penalty).toBe(1)
    expect(result.totals.correct).toBe(4)
    expect(result.totals.incorrect).toBe(3)
    expect(result.totals.unanswered).toBe(2)
  })

  test('follows the profile question-type order', () => {
    const result = resultFor(GATE_CS_2027, [
      singleQuestion('mcq-1', 'computer-science', 1),
      {
        ...singleQuestion('nat-1', 'computer-science', 2, 'A'),
        responseType: 'numeric',
        correctOptionId: null,
        numericAnswer: { value: 3, precision: 2 },
      },
    ], {})
    expect(result.responseTypes.map((row) => row.responseType)).toEqual(['single', 'numeric'])
  })

  test('UGC single-type papers produce one rollup row', () => {
    const result = scoreExam(
      UGC_NET_DEC_2026,
      partialPaper(UGC_NET_DEC_2026, [
        singleQuestion('ugc-1', 'paper-1', 2),
        singleQuestion('ugc-2', 'paper-1', 2),
      ]),
      { 'ugc-1': { questionId: 'ugc-1', selectedOptionId: 'A' } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.responseTypes.length).toBe(1)
    expect(result.responseTypes[0]).toMatchObject({
      responseType: 'single',
      questionCount: 2,
      correct: 1,
      incorrect: 0,
      unanswered: 1,
      marksAwarded: 2,
    })
  })
})

describe('corrupted answer data (Prompt 8)', () => {
  test('responses for unknown questions are ignored, not scored', () => {
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [singleQuestion('g1', 'computer-science', 1)]),
      {
        g1: { questionId: 'g1', selectedOptionId: 'A' },
        ghost: { questionId: 'ghost', selectedOptionId: 'A' },
      },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.questionCount).toBe(1)
    expect(result.totals.finalScore).toBe(1)
    expect(result.questions.every((entry) => entry.questionId !== 'ghost')).toBe(true)
  })

  test('garbage numeric values score as unanswered, never as correct', () => {
    const nat = (id: string, value: number | string): ExamQuestion => ({
      ...singleQuestion(id, 'computer-science', 2, 'A'),
      responseType: 'numeric',
      correctOptionId: null,
      numericAnswer: { value: 4.5, precision: 2 },
    })
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [
        nat('nat-empty', ''),
        nat('nat-text', 'four point five'),
        nat('nat-nan', Number.NaN),
        nat('nat-inf', Number.POSITIVE_INFINITY),
        nat('nat-null', null),
      ]),
      {
        'nat-empty': { questionId: 'nat-empty', numericValue: '' },
        'nat-text': { questionId: 'nat-text', numericValue: 'four point five' },
        'nat-nan': { questionId: 'nat-nan', numericValue: Number.NaN },
        'nat-inf': { questionId: 'nat-inf', numericValue: Number.POSITIVE_INFINITY },
        'nat-null': { questionId: 'nat-null', numericValue: null },
      },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.answered).toBe(0)
    expect(result.totals.unanswered).toBe(5)
    expect(result.totals.finalScore).toBe(0)
    expect(result.totals.penalty).toBe(0)
  })

  test('blank single-choice selections score as unanswered', () => {
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [singleQuestion('g1', 'computer-science', 1)]),
      { g1: { questionId: 'g1', selectedOptionId: '   ' } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.unanswered).toBe(1)
    expect(result.totals.penalty).toBe(0)
  })

  test('MSQ selections are normalized: duplicates and blanks cannot flip exact-match', () => {
    const msq: ExamQuestion = {
      ...singleQuestion('msq-1', 'computer-science', 2, 'A'),
      responseType: 'multiple',
      correctOptionIds: ['A', 'B'],
    }
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [msq]),
      { 'msq-1': { questionId: 'msq-1', selectedOptionIds: ['B', 'A', 'A', ' ', 'B'] } },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.correct).toBe(1)
    expect(result.totals.finalScore).toBe(2)
  })

  test('null response entries and negative time are tolerated and clamped', () => {
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [singleQuestion('g1', 'computer-science', 1)]),
      {
        g1: { questionId: 'g1', selectedOptionId: 'A', timeSpentSec: -45 },
        unused: null as unknown as undefined,
      },
      { paperValidation: partialValidation, now: fixedNow },
    )
    expect(result.totals.correct).toBe(1)
    expect(result.questions[0].timeSpentSec).toBe(0)
  })

  test('a missing answer key can never award marks, even with paper validation off', () => {
    const keyless: ExamQuestion = {
      ...singleQuestion('g1', 'computer-science', 1, ''),
      correctOptionId: null,
    }
    const result = scoreExam(
      GATE_CS_2027,
      partialPaper(GATE_CS_2027, [keyless]),
      { g1: { questionId: 'g1', selectedOptionId: 'A' } },
      { validatePaper: false, now: fixedNow },
    )
    expect(result.totals.correct).toBe(0)
    expect(result.totals.incorrect).toBe(1)
    // GATE: the safe direction is the official penalty, never free marks.
    expect(result.exact.finalScore).toEqual({ numerator: -1, denominator: 3 })
  })
})

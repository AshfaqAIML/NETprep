/**
 * Result analytics tests (Prompt 16).
 *
 * Run: bun test tests/unit/cbt-result-analytics.test.ts
 *
 * Pins the pure per-attempt analytics contract:
 *   - topic rollups classify strengths (≥70%) and weaknesses (≤50%) with a
 *     ≥3-question engagement gate, partial credit counted half;
 *   - unit rollups come from the stored result's unit rows;
 *   - difficulty rollups order easy→hard and compute attempt rates;
 *   - section attempt analysis separates attempt rate from accuracy;
 *   - time allocation aggregates per section and outcome.
 */

import { describe, expect, test } from 'bun:test'
import {
  difficultyRollups,
  sectionAttempts,
  timeAllocation,
  topicRollups,
  unitRollups,
} from '../../src/lib/cbt/result-analytics.ts'
import type { CbtResult } from '../../src/lib/cbt/types.ts'
import type { ExamFamily } from '../../src/lib/exam/types.ts'

function reviewQuestion(overrides: Record<string, unknown>) {
  return {
    id: 'q1',
    number: 1,
    sectionId: 'sec',
    sectionCode: 'SEC',
    sectionName: 'Section A',
    responseType: 'single',
    marks: 2,
    presentationType: 'plain',
    questionText: 'Question',
    options: [],
    numericPrecision: 0,
    explanation: '',
    outcome: 'correct',
    marksAwarded: 2,
    penalty: 0,
    netMarks: 2,
    answered: true,
    markedForReview: false,
    timeSpentSec: 30,
    topicName: 'Operating Systems',
    topicId: 'topic-1',
    unitName: null,
    syllabusUnit: 'UGC-CS-II-3',
    syllabusUnitName: 'Operating Systems',
    difficulty: 'easy',
    ...overrides,
  }
}

function result(overrides: Partial<CbtResult>): CbtResult {
  return {
    attemptId: 'attempt-1',
    profile: {
      id: 'p1',
      code: 'UGC-NET-DEC-2026',
      name: 'UGC NET December 2026',
      version: '1.0.0',
      family: 'UGC_NET' as ExamFamily,
    },
    candidate: { name: 'Verifier', id: 'NETP-2026-000001' },
    submittedAt: '2026-10-01T12:00:00.000Z',
    submittedReason: 'manual',
    durationSec: 10800,
    timeSpentSec: 7200,
    totals: {
      questionCount: 10,
      answered: 6,
      correct: 4,
      incorrect: 2,
      unanswered: 4,
      marksAwarded: 10,
      penalty: 2,
      finalScore: 10,
      maxMarks: 20,
      percent: 50,
    } as CbtResult['totals'],
    sections: [],
    exact: {
      rawScore: { numerator: 10, denominator: 20 },
      finalScore: { numerator: 10, denominator: 20 },
    },
    review: [],
    ...overrides,
  }
}

describe('topic rollups (Prompt 16)', () => {
  test('strengths and weaknesses classify with the engagement gate', () => {
    const topics = topicRollups(
      result({
        review: [
          // Strong topic: 3/3 correct → ≥70% → strength
          reviewQuestion({ topicName: 'Arrays', outcome: 'correct' }),
          reviewQuestion({ topicName: 'Arrays', outcome: 'correct' }),
          reviewQuestion({ topicName: 'Arrays', outcome: 'correct' }),
          // Weak topic: 1/3 correct → 33% → weakness
          reviewQuestion({ topicName: 'Graphs', outcome: 'correct' }),
          reviewQuestion({ topicName: 'Graphs', outcome: 'incorrect', netMarks: -2, penalty: 2 }),
          reviewQuestion({ topicName: 'Graphs', outcome: 'unanswered', answered: false }),
          // Too little data: 2 questions → neutral regardless
          reviewQuestion({ topicName: 'Tiny', outcome: 'incorrect' }),
          reviewQuestion({ topicName: 'Tiny', outcome: 'incorrect' }),
        ],
      }),
    )
    const arrays = topics.find((topic) => topic.topicName === 'Arrays')
    expect(arrays?.classification).toBe('strength')
    expect(arrays?.accuracy).toBe(100)
    expect(arrays?.attemptRate).toBe(100)
    const graphs = topics.find((topic) => topic.topicName === 'Graphs')
    expect(graphs?.classification).toBe('weakness')
    expect(graphs?.accuracy).toBe(33.3)
    const tiny = topics.find((topic) => topic.topicName === 'Tiny')
    expect(tiny?.classification).toBe('neutral')
  })

  test('partial credit counts half and falls back through labels', () => {
    const topics = topicRollups(
      result({
        review: [
          reviewQuestion({ topicName: null, unitName: null, syllabusUnitName: 'DBMS', outcome: 'partial' }),
          reviewQuestion({ topicName: null, unitName: null, syllabusUnitName: 'DBMS', outcome: 'correct' }),
        ],
      }),
    )
    const dbms = topics.find((topic) => topic.topicName === 'DBMS')
    // (1 + 0.5) / 2 = 75%
    expect(dbms?.accuracy).toBe(75)
    expect(dbms?.partial).toBe(1)
  })

  test('weakest topics sort first', () => {
    const topics = topicRollups(
      result({
        review: [
          reviewQuestion({ topicName: 'Best', outcome: 'correct' }),
          reviewQuestion({ topicName: 'Worst', outcome: 'incorrect' }),
        ],
      }),
    )
    expect(topics[0].topicName).toBe('Worst')
  })
})

describe('unit rollups (Prompt 16)', () => {
  test('accuracy and marks derive from stored unit rows', () => {
    const units = unitRollups(
      result({
        units: [
          {
            id: 'u1',
            code: 'P2-U03',
            name: 'Operating Systems',
            paper: 'II' as const,
            unitCode: 'P2-U03',
            unitName: 'Operating Systems',
            unitOrder: 3,
            questionCount: 10,
            answered: 8,
            correct: 6,
            incorrect: 2,
            unanswered: 2,
            marksAwarded: 12,
            penalty: 2,
            finalScore: 12,
            maxMarks: 20,
            accuracy: 75,
            timeSpentSec: 600,
          },
        ],
      }),
    )
    expect(units.length).toBe(1)
    expect(units[0].unitName).toBe('Operating Systems')
    expect(units[0].accuracy).toBe(75)
    expect(units[0].marksPercent).toBe(60)
  })
})

describe('difficulty rollups (Prompt 16)', () => {
  test('easy, medium, hard order with attempt rates', () => {
    const difficulties = difficultyRollups(
      result({
        review: [
          reviewQuestion({ difficulty: 'hard', outcome: 'unanswered', answered: false }),
          reviewQuestion({ difficulty: 'easy', outcome: 'correct' }),
          reviewQuestion({ difficulty: 'medium', outcome: 'incorrect' }),
          reviewQuestion({ difficulty: 'easy', outcome: 'correct', timeSpentSec: 60 }),
        ],
      }),
    )
    expect(difficulties.map((row) => row.difficulty)).toEqual(['easy', 'medium', 'hard'])
    const easy = difficulties[0]
    expect(easy.questions).toBe(2)
    expect(easy.accuracy).toBe(100)
    expect(easy.avgTimeSec).toBe(45)
    const hard = difficulties[2]
    expect(hard.attemptRate).toBe(0)
  })
})

describe('section attempt analysis (Prompt 16)', () => {
  test('attempt rate and accuracy are separate measures', () => {
    const sections = sectionAttempts(
      result({
        review: [
          reviewQuestion({ sectionId: 'a', sectionName: 'GA', outcome: 'correct' }),
          reviewQuestion({ sectionId: 'a', sectionName: 'GA', outcome: 'correct' }),
          reviewQuestion({ sectionId: 'a', sectionName: 'GA', outcome: 'incorrect' }),
          reviewQuestion({ sectionId: 'a', sectionName: 'GA', outcome: 'unanswered', answered: false }),
          reviewQuestion({ sectionId: 'b', sectionName: 'CS', outcome: 'unanswered', answered: false }),
        ],
      }),
    )
    const ga = sections.find((section) => section.sectionName === 'GA')
    expect(ga?.attemptRate).toBe(75)
    expect(ga?.accuracy).toBe(66.7)
    const cs = sections.find((section) => section.sectionName === 'CS')
    expect(cs?.attemptRate).toBe(0)
    expect(cs?.accuracy).toBe(0)
  })
})

describe('time allocation (Prompt 16)', () => {
  test('aggregates per section and outcome', () => {
    const timing = timeAllocation(
      result({
        review: [
          reviewQuestion({ timeSpentSec: 60 }),
          reviewQuestion({ timeSpentSec: 30, outcome: 'incorrect' }),
          reviewQuestion({ timeSpentSec: 240, outcome: 'unanswered', answered: false, sectionId: 'z', sectionName: 'Aptitude' }),
        ],
      }),
    )
    expect(timing.totalSec).toBe(330)
    expect(timing.avgSecPerQuestion).toBe(110)
    expect(timing.slowestQuestionPctOfTime).toBe(72.7)
    const aptitude = timing.bySection.find((section) => section.sectionName === 'Aptitude')
    expect(aptitude?.totalSec).toBe(240)
    const unanswered = timing.byOutcome.find((row) => row.outcome === 'unanswered')
    expect(unanswered?.avgSec).toBe(240)
  })
})

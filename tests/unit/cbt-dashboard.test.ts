/**
 * Candidate dashboard analytics tests (Prompt 15).
 *
 * Run: bun test tests/unit/cbt-dashboard.test.ts
 *
 * Pins the pure aggregation contract behind the candidate dashboard:
 *   - history entries expose scores only for submitted + released attempts;
 *   - trends are chronological and improvement maths is exact;
 *   - subject rollups come from the stored result snapshots (papers/units);
 *   - topic rollups fall back through topic → unit → syllabus labels;
 *   - question-type rollups classify outcomes correctly;
 *   - time-management indicators summarise pacing;
 *   - revision recommendations prioritise weakest engaged topics.
 *
 * These tests are pure — no database — because the whole point of the split
 * is that the read model never touches the live question bank.
 */

import { describe, expect, test } from 'bun:test'
import {
  attemptedExams,
  improvement,
  revisionRecommendations,
  subjectPerformance,
  timeManagement,
  topicPerformance,
  trendPoints,
  type CbtDashboardAttempt,
  typePerformance,
} from '../../src/lib/cbt/dashboard-analytics.ts'
import type { CbtHistoryEntry, CbtResult } from '../../src/lib/cbt/types.ts'
import type { ExamFamily } from '../../src/lib/exam/types.ts'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function historyEntry(overrides: Partial<CbtHistoryEntry>): CbtHistoryEntry {
  return {
    attemptId: 'attempt-1',
    examCode: 'UGC-NET-DEC-2026',
    examName: 'UGC NET December 2026',
    family: 'UGC_NET',
    managed: false,
    examDefinitionId: null,
    status: 'submitted',
    startedAt: '2026-10-01T10:00:00.000Z',
    expiresAt: '2026-10-01T13:00:00.000Z',
    submittedAt: '2026-10-01T12:00:00.000Z',
    submittedReason: 'manual',
    durationSec: 10800,
    timeSpentSec: 7200,
    totalQuestions: 100,
    answered: 60,
    marked: 5,
    visited: 80,
    score: 120,
    maxMarks: 200,
    percent: 60,
    correct: 48,
    incorrect: 12,
    penalty: -6,
    accuracy: 80,
    questionTypes: ['single', 'numeric'],
    resultAvailable: true,
    resultPendingReason: null,
    ...overrides,
  }
}

function reviewQuestion(overrides: Record<string, unknown>) {
  return {
    id: 'q1',
    number: 1,
    sectionId: 'sec',
    sectionCode: 'SEC',
    sectionName: 'Section',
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
    timeSpentSec: 40,
    topicName: 'Operating Systems',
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
      questionCount: 100,
      answered: 60,
      correct: 48,
      incorrect: 12,
      unanswered: 40,
      marksAwarded: 120,
      penalty: 6,
      finalScore: 120,
      maxMarks: 200,
      percent: 60,
    } as CbtResult['totals'],
    sections: [],
    exact: {
      rawScore: { numerator: 120, denominator: 200 },
      finalScore: { numerator: 120, denominator: 200 },
    },
    review: [],
    ...overrides,
  }
}

function attempt(
  entry: Partial<CbtHistoryEntry>,
  resultOverrides: Partial<CbtResult> = {},
): CbtDashboardAttempt {
  return { entry: historyEntry(entry), result: result(resultOverrides) }
}

// ---------------------------------------------------------------------------
// Trends
// ---------------------------------------------------------------------------

describe('dashboard trends', () => {
  test('points are chronological and carry both ratios', () => {
    const attempts = [
      attempt({ attemptId: 'b', percent: 70, accuracy: 75, timeSpentSec: 900, durationSec: 1800, submittedAt: '2026-10-05T10:00:00.000Z' }),
      attempt({ attemptId: 'a', percent: 50, accuracy: 60, timeSpentSec: 1700, durationSec: 1800, submittedAt: '2026-10-01T10:00:00.000Z' }),
    ]
    const points = trendPoints(attempts)
    expect(points.length).toBe(2)
    expect(points[0].attemptId).toBe('a')
    expect(points[0].percent).toBe(50)
    expect(points[0].timeUsedRatio).toBeCloseTo(0.94, 2)
    expect(points[1].percent).toBe(70)
  })

  test('improvement compares latest vs first and halves', () => {
    const one = improvement(trendPoints([attempt({ percent: 40 })]))
    expect(one.latestVsFirst).toBeNull()

    const points = trendPoints([
      attempt({ attemptId: 'a', percent: 40, submittedAt: '2026-10-01T10:00:00.000Z' }),
      attempt({ attemptId: 'b', percent: 50, submittedAt: '2026-10-02T10:00:00.000Z' }),
      attempt({ attemptId: 'c', percent: 60, submittedAt: '2026-10-03T10:00:00.000Z' }),
      attempt({ attemptId: 'd', percent: 70, submittedAt: '2026-10-04T10:00:00.000Z' }),
    ])
    const delta = improvement(points)
    expect(delta.latestVsFirst).toBe(30)
    // second half avg (65) − first half avg (45) = 20
    expect(delta.secondHalfVsFirstHalf).toBe(20)
  })
})

// ---------------------------------------------------------------------------
// Subject rollups
// ---------------------------------------------------------------------------

describe('subject performance', () => {
  test('papers and units roll up from stored snapshots', () => {
    const paperRow = {
      id: 'I',
      code: 'I',
      name: 'Paper I',
      questionCount: 50,
      answered: 30,
      correct: 24,
      incorrect: 6,
      unanswered: 20,
      marksAwarded: 60,
      penalty: 3,
      finalScore: 60,
      maxMarks: 100,
      accuracy: 80,
      timeSpentSec: 3600,
    }
    const unitRow = {
      ...paperRow,
      paper: 'II' as const,
      unitCode: 'UGC-CS-II-3',
      unitName: 'Operating Systems',
      unitOrder: 3,
      correct: 12,
      incorrect: 8,
      marksAwarded: 24,
      finalScore: 24,
      maxMarks: 50,
      questionCount: 20,
      answered: 20,
      unanswered: 0,
    }
    const subjects = subjectPerformance([
      attempt(
        { attemptId: 'a1' },
        { papers: [paperRow], units: [unitRow] },
      ),
    ])
    const paper = subjects.find((subject) => subject.scope === 'paper')
    const unit = subjects.find((subject) => subject.scope === 'unit')
    expect(paper?.name).toBe('Paper I')
    expect(paper?.percent).toBe(60)
    expect(paper?.attempts).toBe(1)
    expect(unit?.name).toBe('Operating Systems')
    expect(unit?.percent).toBe(48)
    expect(unit?.accuracy).toBe(60)
  })

  test('strongest sort puts highest percent first', () => {
    const subjects = subjectPerformance([
      attempt(
        { attemptId: 'a1' },
        {
          papers: [
            { id: 'I', code: 'I', name: 'Paper I', questionCount: 10, answered: 10, correct: 9, incorrect: 1, unanswered: 0, marksAwarded: 18, penalty: 1, finalScore: 18, maxMarks: 20, accuracy: 90, timeSpentSec: 600 },
            { id: 'II', code: 'II', name: 'Paper II', questionCount: 10, answered: 10, correct: 3, incorrect: 7, unanswered: 0, marksAwarded: 6, penalty: 7, finalScore: 6, maxMarks: 20, accuracy: 30, timeSpentSec: 600 },
          ],
        },
      ),
    ])
    expect(subjects[0].name).toBe('Paper I')
    expect(subjects[1].name).toBe('Paper II')
  })
})

// ---------------------------------------------------------------------------
// Topics
// ---------------------------------------------------------------------------

describe('topic performance', () => {
  test('outcomes bucket correctly with label fallbacks', () => {
    const topics = topicPerformance([
      attempt(
        { attemptId: 'a1' },
        {
          review: [
            reviewQuestion({ topicName: 'Queues', outcome: 'correct' }),
            reviewQuestion({ topicName: 'Queues', outcome: 'incorrect', timeSpentSec: 80 }),
            reviewQuestion({ topicName: null, unitName: null, syllabusUnitName: 'Discrete Structures', outcome: 'correct' }),
            reviewQuestion({ topicName: null, unitName: null, syllabusUnitName: 'Discrete Structures', outcome: 'unanswered', answered: false }),
          ],
        },
      ),
    ])
    const queues = topics.find((topic) => topic.topicName === 'Queues')
    expect(queues?.questions).toBe(2)
    expect(queues?.correct).toBe(1)
    expect(queues?.incorrect).toBe(1)
    expect(queues?.avgTimeSec).toBe(60)
    // Unlabelled questions fall back to the official unit name.
    const discrete = topics.find((topic) => topic.topicName === 'Discrete Structures')
    expect(discrete).toBeTruthy()
    expect(discrete?.unanswered).toBe(1)
  })

  test('partial outcomes count toward correct', () => {
    const topics = topicPerformance([
      attempt(
        { attemptId: 'a1' },
        {
          review: [
            reviewQuestion({ topicName: 'Graphs', outcome: 'partial' }),
            reviewQuestion({ topicName: 'Graphs', outcome: 'incorrect' }),
          ],
        },
      ),
    ])
    const graphs = topics.find((topic) => topic.topicName === 'Graphs')
    expect(graphs?.correct).toBe(1)
    expect(graphs?.incorrect).toBe(1)
    expect(graphs?.accuracy).toBe(50)
  })
})

// ---------------------------------------------------------------------------
// Question types
// ---------------------------------------------------------------------------

describe('question-type performance', () => {
  test('types classify outcomes and skip empty types', () => {
    const types = typePerformance([
      attempt(
        { attemptId: 'a1' },
        {
          review: [
            reviewQuestion({ responseType: 'single', outcome: 'correct' }),
            reviewQuestion({ responseType: 'single', outcome: 'incorrect', netMarks: -2, penalty: 2 }),
            reviewQuestion({ responseType: 'numeric', outcome: 'correct' }),
            reviewQuestion({ responseType: 'multiple', outcome: 'partial', netMarks: 1 }),
          ],
        },
      ),
    ])
    const single = types.find((row) => row.type === 'single')
    expect(single?.questions).toBe(2)
    expect(single?.correct).toBe(1)
    expect(single?.penalty).toBe(2)
    const multiple = types.find((row) => row.type === 'multiple')
    expect(multiple?.partial).toBe(1)
    expect(multiple?.accuracy).toBe(100)
    expect(types.find((row) => row.type === 'numeric')?.questions).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Time management
// ---------------------------------------------------------------------------

describe('time management', () => {
  test('averages per outcome and flags slow topics', () => {
    const timing = timeManagement([
      attempt(
        { attemptId: 'a1', timeSpentSec: 1800, durationSec: 3600 },
        {
          review: [
            reviewQuestion({ topicName: 'DBMS', outcome: 'correct', timeSpentSec: 30 }),
            reviewQuestion({ topicName: 'DBMS', outcome: 'incorrect', timeSpentSec: 90 }),
            reviewQuestion({ topicName: 'TOC', outcome: 'unanswered', timeSpentSec: 45, answered: false }),
          ],
        },
      ),
    ])
    expect(timing.avgSecPerQuestion).toBe(55)
    expect(timing.avgSecOnCorrect).toBe(30)
    expect(timing.avgSecOnIncorrect).toBe(90)
    expect(timing.avgSecOnUnanswered).toBe(45)
    expect(timing.avgTimeUsedRatio).toBe(0.5)
    expect(timing.slowestTopicName).toBe('DBMS')
    expect(timing.slowestTopicAvgSec).toBe(60)
    expect(
      timing.indicators.some((line) => line.includes('longer on questions you get wrong')),
    ).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Recommendations
// ---------------------------------------------------------------------------

describe('revision recommendations', () => {
  function topic(name: string, questions: number, accuracy: number) {
    return {
      topicName: name,
      unitName: null,
      syllabusUnit: null,
      attempts: 1,
      questions,
      correct: Math.round((questions * accuracy) / 100),
      incorrect: questions - Math.round((questions * accuracy) / 100),
      unanswered: 0,
      accuracy,
      answeredAccuracy: accuracy,
      avgTimeSec: 30,
      marksPercent: accuracy,
    }
  }

  test('high priority below 50, medium below 70, minimum engagement gate', () => {
    const recommendations = revisionRecommendations([
      topic('Tough Topic', 6, 30),
      topic('Middle Topic', 5, 60),
      topic('Fine Topic', 5, 90),
      topic('Too Little Data', 2, 10),
    ])
    const names = recommendations.map((item) => item.topicName)
    expect(names).toContain('Tough Topic')
    expect(names).toContain('Middle Topic')
    expect(names).not.toContain('Fine Topic')
    expect(names).not.toContain('Too Little Data')
    expect(recommendations[0].priority).toBe('high')
    expect(recommendations[0].reason).toContain('start here')
    expect(
      recommendations.find((item) => item.topicName === 'Middle Topic')?.priority,
    ).toBe('medium')
  })
})

// ---------------------------------------------------------------------------
// Attempted exams and history rollups
// ---------------------------------------------------------------------------

describe('attempted exams', () => {
  test('groups by code with best and latest percentages', () => {
    const exams = attemptedExams([
      historyEntry({
        attemptId: 'later',
        startedAt: '2026-11-01T10:00:00.000Z',
        percent: 55,
      }),
      historyEntry({
        attemptId: 'earlier',
        startedAt: '2026-10-01T10:00:00.000Z',
        percent: 45,
      }),
      historyEntry({
        attemptId: 'other-exam',
        examCode: 'GATE-CS-2027',
        examName: 'GATE CS 2027',
        family: 'GATE',
        startedAt: '2026-10-15T10:00:00.000Z',
        percent: 70,
      }),
    ])
    expect(exams.length).toBe(2)
    const ugc = exams.find((exam) => exam.examCode === 'UGC-NET-DEC-2026')
    expect(ugc?.attempts).toBe(2)
    expect(ugc?.bestPercent).toBe(55)
    expect(ugc?.latestPercent).toBe(55) // newest-first history → later row
    expect(ugc?.latestAttemptId).toBe('later')
    const gate = exams.find((exam) => exam.examCode === 'GATE-CS-2027')
    expect(gate?.family).toBe('GATE')
  })
})

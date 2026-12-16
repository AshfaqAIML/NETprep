/**
 * Unit tests for the adaptive practice engine (Prompt 25).
 *
 * Run: bun test tests/unit/adaptive-engine.test.ts
 *
 * Pins the pure arithmetic the insights and session servers rely on:
 * proficiency weighting, gap detection, SM-2 spaced revision, the
 * next-session recommendation, block planning / adaptation and the
 * formative grading rules.
 */

import { describe, expect, test } from 'bun:test'
import type { Question } from '@prisma/client'
import {
  PROFICIENCY_MIN_QUESTIONS,
  adaptDifficulty,
  applySm2,
  buildBlock,
  computeTopicProficiency,
  detectGaps,
  planBlocks,
  recommendNextSession,
  reviewQualityForOutcome,
  seededShuffle,
  topicKeyFor,
  weakTopicsFrom,
} from '../../src/lib/cbt/adaptive/engine'
import {
  correctOptionSet,
  gradePracticeItem,
  questionOptions,
} from '../../src/lib/cbt/adaptive/grading'
import type { AdaptivePracticeEvent, AdaptiveScheduleEntry } from '../../src/lib/cbt/types'

const NOW = new Date('2026-12-16T12:00:00.000Z')

function event(overrides: Partial<AdaptivePracticeEvent>): AdaptivePracticeEvent {
  return {
    topicKey: 'alpha',
    topicName: 'Alpha',
    family: 'UGC_NET',
    unitName: null,
    syllabusUnit: null,
    difficulty: 'medium',
    responseType: 'single',
    outcome: 'correct',
    timeSpentSec: 30,
    occurredAt: NOW.toISOString(),
    source: 'legacy',
    ...overrides,
  }
}

describe('topic keys', () => {
  test('falls back unit then syllabus then a stable placeholder', () => {
    expect(topicKeyFor({ topicName: ' Queues ', unitName: null, syllabusUnit: null })).toBe('queues')
    expect(topicKeyFor({ topicName: null, unitName: 'DSA', syllabusUnit: null })).toBe('dsa')
    expect(topicKeyFor({ topicName: null, unitName: '  ', syllabusUnit: 'P2-U07' })).toBe('p2-u07')
    expect(topicKeyFor({ topicName: null, unitName: null, syllabusUnit: null })).toBe(
      'unlabelled content',
    )
  })
})

describe('computeTopicProficiency', () => {
  test('all-correct recent history yields a high mastery score', () => {
    const events = [
      event({ outcome: 'correct' }),
      event({ outcome: 'correct', difficulty: 'hard' }),
      event({ outcome: 'correct', difficulty: 'easy' }),
    ]
    const [topic] = computeTopicProficiency(events, NOW)
    expect(topic.proficiency).toBeGreaterThanOrEqual(95)
    expect(topic.level).toBe('strong')
    expect(topic.accuracy).toBe(100)
    expect(topic.questions).toBe(3)
  })

  test('all-wrong history lands at zero and beginner level', () => {
    const events = [event({ outcome: 'incorrect' }), event({ outcome: 'incorrect' })]
    const [topic] = computeTopicProficiency(events, NOW)
    expect(topic.proficiency).toBe(0)
    expect(topic.level).toBe('beginner')
  })

  test('partial credit counts half', () => {
    const events = [event({ outcome: 'correct' }), event({ outcome: 'partial' })]
    const [topic] = computeTopicProficiency(events, NOW)
    expect(topic.accuracy).toBe(75)
  })

  test('slow-but-right answers reduce mastery (shaky recall)', () => {
    const fast = [event({ timeSpentSec: 20 }), event({ timeSpentSec: 20 })]
    const slow = [event({ timeSpentSec: 200 }), event({ timeSpentSec: 200 })]
    const fastScore = computeTopicProficiency(fast, NOW)[0].proficiency ?? 0
    const slowScore = computeTopicProficiency(slow, NOW)[0].proficiency ?? 0
    expect(slowScore).toBeLessThan(fastScore)
    expect(slowScore).toBeLessThanOrEqual(90)
  })

  test('single-question topics are not judged', () => {
    const [topic] = computeTopicProficiency([event()], NOW)
    expect(topic.questions).toBeLessThan(PROFICIENCY_MIN_QUESTIONS)
    expect(topic.level).toBeNull()
  })

  test('unanswered rows count as delivered but not as answered', () => {
    const events = [event({ outcome: 'unanswered' }), event({ outcome: 'correct' })]
    const [topic] = computeTopicProficiency(events, NOW)
    expect(topic.questions).toBe(2)
    expect(topic.accuracy).toBe(100)
    expect(topic.unanswered).toBe(1)
  })
})

describe('detectGaps', () => {
  test('flags severe low accuracy', () => {
    const events = [
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect' }),
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect' }),
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect' }),
    ]
    const proficiency = computeTopicProficiency(events, NOW)
    const gaps = detectGaps(proficiency, [])
    expect(gaps.some((gap) => gap.kind === 'low-accuracy' && gap.severity === 3)).toBeTrue()
  })

  test('flags a confident misconception from quick wrong answers', () => {
    const events = [
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect', timeSpentSec: 10 }),
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect', timeSpentSec: 10 }),
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect', timeSpentSec: 10 }),
      event({ topicKey: 'beta', topicName: 'Beta', timeSpentSec: 120 }),
      event({ topicKey: 'beta', topicName: 'Beta', timeSpentSec: 120 }),
      event({ topicKey: 'beta', topicName: 'Beta', timeSpentSec: 120 }),
    ]
    const proficiency = computeTopicProficiency(events, NOW)
    const gaps = detectGaps(proficiency, [])
    expect(gaps.some((gap) => gap.kind === 'misconception' && gap.topicKey === 'alpha')).toBeTrue()
  })

  test('flags heavily unattempted topics', () => {
    const events = [
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'unanswered' }),
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'unanswered' }),
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'correct' }),
    ]
    const proficiency = computeTopicProficiency(events, NOW)
    const gaps = detectGaps(proficiency, [])
    expect(gaps.some((gap) => gap.kind === 'unattempted')).toBeTrue()
  })

  test('flags stale strong topics past their revision date', () => {
    const events = [
      event({ topicKey: 'alpha', topicName: 'Alpha' }),
      event({ topicKey: 'alpha', topicName: 'Alpha' }),
    ]
    const proficiency = computeTopicProficiency(events, NOW)
    const schedule: AdaptiveScheduleEntry[] = [
      {
        topicKey: 'alpha',
        topicName: 'Alpha',
        family: 'UGC_NET',
        intervalDays: 6,
        repetitions: 2,
        dueAt: '2026-12-08T12:00:00.000Z',
        overdueDays: 8,
        status: 'overdue',
        lastReviewedAt: null,
      },
    ]
    const gaps = detectGaps(proficiency, schedule)
    expect(gaps.some((gap) => gap.kind === 'stale' && gap.topicKey === 'alpha')).toBeTrue()
  })
})

describe('spaced revision (SM-2)', () => {
  test('quality below 3 resets the ladder to a 1-day interval', () => {
    const result = applySm2({ easiness: 2.2, intervalDays: 12, repetitions: 4 }, 1)
    expect(result.repetitions).toBe(0)
    expect(result.intervalDays).toBe(1)
  })

  test('successful reviews climb 1 day then 6 days then scaled', () => {
    const first = applySm2({ easiness: 2.5, intervalDays: 0, repetitions: 0 }, 5)
    expect(first.intervalDays).toBe(1)
    expect(first.repetitions).toBe(1)
    const second = applySm2({ easiness: first.easiness, intervalDays: first.intervalDays, repetitions: first.repetitions }, 5)
    expect(second.intervalDays).toBe(6)
    expect(second.repetitions).toBe(2)
    const third = applySm2({ easiness: second.easiness, intervalDays: second.intervalDays, repetitions: second.repetitions }, 5)
    expect(third.intervalDays).toBe(Math.min(60, Math.round(6 * second.easiness)))
  })

  test('easiness is clamped to [1.3, 2.5]', () => {
    const worst = applySm2({ easiness: 1.35, intervalDays: 1, repetitions: 0 }, 0)
    expect(worst.easiness).toBeGreaterThanOrEqual(1.3)
    const best = applySm2({ easiness: 2.45, intervalDays: 1, repetitions: 0 }, 5)
    expect(best.easiness).toBeLessThanOrEqual(2.5)
  })

  test('outcome-to-quality mapping', () => {
    expect(reviewQualityForOutcome('correct', 30)).toBe(5)
    expect(reviewQualityForOutcome('correct', 60)).toBe(4)
    expect(reviewQualityForOutcome('correct', 200)).toBe(3)
    expect(reviewQualityForOutcome('partial', 50)).toBe(3)
    expect(reviewQualityForOutcome('partial', 150)).toBe(2)
    expect(reviewQualityForOutcome('incorrect', 20)).toBe(2)
    expect(reviewQualityForOutcome('incorrect', 150)).toBe(1)
  })
})

describe('recommendNextSession', () => {
  test('cold start returns a medium sampler with no topics', () => {
    const recommendation = recommendNextSession([], [], [])
    expect(recommendation.coldStart).toBeTrue()
    expect(recommendation.targetDifficulty).toBe('medium')
    expect(recommendation.topics).toHaveLength(0)
  })

  test('overdue revisions beat weak topics and low proficiency targets easy', () => {
    const events = [
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect' }),
      event({ topicKey: 'alpha', topicName: 'Alpha', outcome: 'incorrect' }),
    ]
    const proficiency = computeTopicProficiency(events, NOW)
    const schedule: AdaptiveScheduleEntry[] = [
      {
        topicKey: 'alpha',
        topicName: 'Alpha',
        family: null,
        intervalDays: 6,
        repetitions: 2,
        dueAt: '2026-12-10T12:00:00.000Z',
        overdueDays: 6,
        status: 'overdue',
        lastReviewedAt: null,
      },
    ]
    const recommendation = recommendNextSession(proficiency, detectGaps(proficiency, schedule), schedule)
    expect(recommendation.topics[0]?.topicKey).toBe('alpha')
    expect(recommendation.topics[0]?.reason).toContain('Overdue')
    expect(recommendation.targetDifficulty).toBe('easy')
    expect(recommendation.coldStart).toBeFalse()
  })

  test('weak topics list keeps only judged topics below 70', () => {
    const events = [
      event({ topicKey: 'weak', topicName: 'Weak', outcome: 'incorrect' }),
      event({ topicKey: 'weak', topicName: 'Weak', outcome: 'incorrect' }),
      event({ topicKey: 'strong', topicName: 'Strong', outcome: 'correct' }),
      event({ topicKey: 'strong', topicName: 'Strong', outcome: 'correct' }),
    ]
    const proficiency = computeTopicProficiency(events, NOW)
    const weak = weakTopicsFrom(proficiency)
    expect(weak.some((topic) => topic.topicKey === 'weak')).toBeTrue()
    expect(weak.some((topic) => topic.topicKey === 'strong')).toBeFalse()
  })
})

describe('block planning and adaptation', () => {
  test('plan sizes: 6 -> 2 blocks, 10 -> 3 blocks, 20 -> 4 blocks', () => {
    expect(planBlocks(6, 'easy').map((block) => block.count)).toEqual([3, 3])
    expect(planBlocks(10, 'medium').map((block) => block.count)).toEqual([4, 3, 3])
    expect(planBlocks(20, 'hard').map((block) => block.count)).toEqual([5, 5, 5, 5])
    expect(planBlocks(10, 'hard').every((block) => block.difficulty === 'hard')).toBeTrue()
  })

  test('adaptDifficulty steps up at 70%, down at 40%, holds in between', () => {
    expect(adaptDifficulty(100, 'easy')).toBe('medium')
    expect(adaptDifficulty(70, 'medium')).toBe('hard')
    expect(adaptDifficulty(40, 'hard')).toBe('medium')
    expect(adaptDifficulty(55, 'medium')).toBe('medium')
    expect(adaptDifficulty(100, 'hard')).toBe('hard')
    expect(adaptDifficulty(null, 'easy')).toBe('easy')
  })

  test('seededShuffle is deterministic and permutes the input', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8]
    const first = seededShuffle(items, 'seed-1')
    const second = seededShuffle(items, 'seed-1')
    expect(first).toEqual(second)
    expect([...first].sort((a, b) => a - b)).toEqual(items)
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  test('buildBlock snapshots the served block', () => {
    const block = buildBlock(2, 'hard', ['q1', 'q2'], 'Adapted from 100% accuracy')
    expect(block.index).toBe(2)
    expect(block.difficulty).toBe('hard')
    expect(block.questionIds).toEqual(['q1', 'q2'])
    expect(block.rationale).toContain('100%')
  })
})

describe('formative grading', () => {
  function question(overrides: Partial<Question>): Question {
    return {
      optionA: 'Alpha',
      optionB: 'Beta',
      optionC: 'Gamma',
      optionD: 'Delta',
      correctAnswer: 'A',
      correctOptions: null,
      numericAnswer: null,
      numericTolerance: null,
      numericToleranceMode: null,
      numericPrecision: null,
      responseType: 'single',
      marks: 2,
      ...overrides,
    } as Question
  }

  test('single: exact option match', () => {
    const row = question({})
    expect(gradePracticeItem(row, { selectedOptionId: 'A' }).outcome).toBe('correct')
    expect(gradePracticeItem(row, { selectedOptionId: 'C' }).outcome).toBe('incorrect')
    expect(gradePracticeItem(row, { selectedOptionId: 'A' }).marksAwarded).toBe(2)
    expect(gradePracticeItem(row, { selectedOptionId: 'C' }).marksAwarded).toBe(0)
  })

  test('multiple: full set correct, subset partial, wrong pick incorrect', () => {
    const row = question({ responseType: 'multiple', correctAnswer: 'A,C', correctOptions: '["A","C"]' })
    expect(correctOptionSet(row)).toEqual(new Set(['A', 'C']))
    expect(gradePracticeItem(row, { selectedOptionIds: ['A', 'C'] }).outcome).toBe('correct')
    expect(gradePracticeItem(row, { selectedOptionIds: ['A'] }).outcome).toBe('partial')
    expect(gradePracticeItem(row, { selectedOptionIds: ['A', 'B'] }).outcome).toBe('incorrect')
    expect(gradePracticeItem(row, { selectedOptionIds: [] }).outcome).toBe('incorrect')
    expect(gradePracticeItem(row, { selectedOptionIds: ['A'] }).marksAwarded).toBe(1)
  })

  test('multiple: comma-joined mirror is honoured when JSON is missing', () => {
    const row = question({ responseType: 'multiple', correctAnswer: 'A,D', correctOptions: null })
    expect(correctOptionSet(row)).toEqual(new Set(['A', 'D']))
  })

  test('numeric: absolute and relative tolerance', () => {
    const absolute = question({ responseType: 'numeric', numericAnswer: 6, numericTolerance: 0.5, numericToleranceMode: 'absolute', optionA: '', optionB: '', optionC: '', optionD: '' })
    expect(gradePracticeItem(absolute, { numericValue: '6.3' }).outcome).toBe('correct')
    expect(gradePracticeItem(absolute, { numericValue: '6.6' }).outcome).toBe('incorrect')
    const relative = question({ responseType: 'numeric', numericAnswer: 100, numericTolerance: 2, numericToleranceMode: 'relative' })
    expect(gradePracticeItem(relative, { numericValue: '101' }).outcome).toBe('correct')
    expect(gradePracticeItem(relative, { numericValue: '103' }).outcome).toBe('incorrect')
  })

  test('delivery options skip blank columns (NAT rows show no options)', () => {
    const row = question({ responseType: 'numeric', optionA: '', optionB: '', optionC: '', optionD: '' })
    expect(questionOptions(row)).toHaveLength(0)
    expect(questionOptions(question({}))).toHaveLength(4)
  })
})

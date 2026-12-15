/**
 * Pure aggregation helpers for the candidate dashboard (Prompt 15).
 *
 * Everything here is database-free: the caller feeds history entries with
 * their already-release-gated stored results, and these functions roll them
 * into trends, subject / topic / question-type performance, time management
 * indicators and revision recommendations. That keeps the arithmetic unit
 * testable and guarantees the dashboard never reaches into the live question
 * bank — historical figures come exclusively from the per-attempt result
 * snapshots.
 */

import type {
  CbtAttemptedExam,
  CbtHistoryEntry,
  CbtRevisionRecommendation,
  CbtResult,
  CbtSubjectPerformance,
  CbtTimeManagement,
  CbtTopicPerformance,
  CbtTrendPoint,
  CbtTypePerformance,
} from './types'

/** One submitted attempt plus its stored, release-approved result. */
export interface CbtDashboardAttempt {
  entry: CbtHistoryEntry
  result: CbtResult
}

/** Attempts considered for per-topic / per-question analytics. */
export const ANALYTICS_WINDOW = 40

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function percent(score: number, maxMarks: number): number | null {
  if (maxMarks <= 0) return null
  return round((score / maxMarks) * 100)
}

function safeDiv(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null
  return round((numerator / denominator) * 100)
}

/**
 * Order-of-appearance labels for chart axes ("1", "2", …). Attempt titles are
 * too long for an axis; the identity mapping lives in `points`.
 */
export function chronologyLabel(points: CbtTrendPoint[]): Map<string, string> {
  const labels = new Map<string, string>()
  points.forEach((point, index) => labels.set(point.attemptId, `#${index + 1}`))
  return labels
}

/** Chronological trend points over submitted, released attempts. */
export function trendPoints(attempts: CbtDashboardAttempt[]): CbtTrendPoint[] {
  return attempts
    .slice()
    .sort(
      (left, right) =>
        new Date(left.entry.submittedAt ?? left.entry.startedAt).getTime() -
        new Date(right.entry.submittedAt ?? right.entry.startedAt).getTime(),
    )
    .map((attempt) => ({
      attemptId: attempt.entry.attemptId,
      examName: attempt.entry.examName,
      submittedAt: attempt.entry.submittedAt ?? attempt.entry.startedAt,
      percent: attempt.entry.percent ?? 0,
      accuracy: attempt.entry.accuracy ?? 0,
      timeUsedRatio:
        attempt.entry.timeSpentSec != null && attempt.entry.durationSec > 0
          ? round(attempt.entry.timeSpentSec / attempt.entry.durationSec, 2)
          : null,
    }))
}

/**
 * Improvement in percentage points: latest vs first attempt, and the average
 * of the second half vs the first half of the series (a moving picture that
 * tolerates one bad day).
 */
export function improvement(points: CbtTrendPoint[]): {
  latestVsFirst: number | null
  secondHalfVsFirstHalf: number | null
} {
  if (points.length < 2) {
    return { latestVsFirst: null, secondHalfVsFirstHalf: null }
  }
  const percents = points.map((point) => point.percent)
  const latestVsFirst = round(percents[percents.length - 1] - percents[0])
  const half = Math.floor(points.length / 2)
  const firstHalf = percents.slice(0, half)
  const secondHalf = percents.slice(points.length - half)
  if (firstHalf.length === 0 || secondHalf.length === 0) {
    return { latestVsFirst, secondHalfVsFirstHalf: null }
  }
  const avg = (values: number[]) =>
    values.reduce((total, value) => total + value, 0) / values.length
  return {
    latestVsFirst,
    secondHalfVsFirstHalf: round(avg(secondHalf) - avg(firstHalf)),
  }
}

/**
 * Subject-level performance. "Subjects" are the official papers (Paper I /
 * Paper II for UGC attempts) and, when the stored result carries them, the
 * official syllabus units — both come from the persisted result, so a later
 * syllabus re-mapping of a live bank question cannot rewrite history.
 */
export function subjectPerformance(
  attempts: CbtDashboardAttempt[],
): CbtSubjectPerformance[] {
  interface Bucket {
    name: string
    scope: CbtSubjectPerformance['scope']
    family: string
    attemptIds: Set<string>
    questions: number
    correct: number
    incorrect: number
    unanswered: number
    marksAwarded: number
    maxMarks: number
  }

  const buckets = new Map<string, Bucket>()

  const add = (
    key: string,
    scope: CbtSubjectPerformance['scope'],
    name: string,
    family: string,
    attemptId: string,
    row: {
      questionCount: number
      correct: number
      incorrect: number
      unanswered: number
      marksAwarded: number
      maxMarks: number
    },
  ) => {
    const bucket = buckets.get(key) ?? {
      name,
      scope,
      family,
      attemptIds: new Set<string>(),
      questions: 0,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
      marksAwarded: 0,
      maxMarks: 0,
    }
    bucket.attemptIds.add(attemptId)
    bucket.questions += row.questionCount
    bucket.correct += row.correct
    bucket.incorrect += row.incorrect
    bucket.unanswered += row.unanswered
    bucket.marksAwarded += row.marksAwarded
    bucket.maxMarks += row.maxMarks
    buckets.set(key, bucket)
  }

  for (const attempt of attempts) {
    const family = attempt.result.profile.family
    const attemptId = attempt.entry.attemptId

    const papers = attempt.result.papers ?? []
    for (const paper of papers) {
      add(`paper:${family}:${paper.code}`, 'paper', paper.name, family, attemptId, {
        questionCount: paper.questionCount,
        correct: paper.correct,
        incorrect: paper.incorrect,
        unanswered: paper.unanswered,
        marksAwarded: paper.marksAwarded,
        maxMarks: paper.maxMarks,
      })
    }

    const units = attempt.result.units ?? []
    for (const unit of units) {
      add(
        `unit:${family}:${unit.unitCode}`,
        'unit',
        unit.unitName,
        family,
        attemptId,
        {
          questionCount: unit.questionCount,
          correct: unit.correct,
          incorrect: unit.incorrect,
          unanswered: unit.unanswered,
          marksAwarded: unit.marksAwarded,
          maxMarks: unit.maxMarks,
        },
      )
    }
  }

  return Array.from(buckets.entries())
    .map(([key, bucket]) => ({
      key,
      name: bucket.name,
      scope: bucket.scope,
      family: bucket.family,
      attempts: bucket.attemptIds.size,
      questions: bucket.questions,
      correct: bucket.correct,
      incorrect: bucket.incorrect,
      unanswered: bucket.unanswered,
      marksAwarded: round(bucket.marksAwarded),
      maxMarks: bucket.maxMarks,
      percent: percent(bucket.marksAwarded, bucket.maxMarks) ?? 0,
      accuracy: safeDiv(bucket.correct, bucket.correct + bucket.incorrect) ?? 0,
    }))
    .filter((subject) => subject.questions > 0)
    .sort(
      (left, right) =>
        right.percent - left.percent || right.questions - left.questions,
    )
}

/**
 * Topic-wise performance from the stored per-question review. Questions
 * without a topic fall back to their unit name so GATE papers (bank topics
 * without the UGC unit tree) still aggregate.
 */
export function topicPerformance(
  attempts: CbtDashboardAttempt[],
): CbtTopicPerformance[] {
  interface Bucket {
    topicName: string
    unitName: string | null
    syllabusUnit: string | null
    attempts: Set<string>
    questions: number
    correct: number
    incorrect: number
    unanswered: number
    timeSpentSec: number
    marksAwarded: number
    marksAvailable: number
  }

  const buckets = new Map<string, Bucket>()

  for (const attempt of attempts) {
    for (const question of attempt.result.review) {
      const topicName =
        question.topicName?.trim() ||
        question.unitName?.trim() ||
        question.syllabusUnitName?.trim() ||
        'Unlabelled content'
      const key = topicName.toLowerCase()
      const bucket = buckets.get(key) ?? {
        topicName,
        unitName: question.unitName ?? null,
        syllabusUnit: question.syllabusUnit ?? null,
        attempts: new Set<string>(),
        questions: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
        timeSpentSec: 0,
        marksAwarded: 0,
        marksAvailable: 0,
      }
      bucket.attempts.add(attempt.entry.attemptId)
      bucket.questions += 1
      bucket.timeSpentSec += question.timeSpentSec
      bucket.marksAwarded += question.netMarks
      bucket.marksAvailable += question.marks
      if (question.outcome === 'correct' || question.outcome === 'partial') {
        bucket.correct += 1
      } else if (question.outcome === 'incorrect') {
        bucket.incorrect += 1
      } else {
        bucket.unanswered += 1
      }
      buckets.set(key, bucket)
    }
  }

  return Array.from(buckets.values())
    .map((bucket) => ({
      topicName: bucket.topicName,
      unitName: bucket.unitName,
      syllabusUnit: bucket.syllabusUnit,
      attempts: bucket.attempts.size,
      questions: bucket.questions,
      correct: bucket.correct,
      incorrect: bucket.incorrect,
      unanswered: bucket.unanswered,
      accuracy: round(
        ((bucket.correct + bucket.incorrect + bucket.unanswered) > 0
          ? bucket.correct / (bucket.correct + bucket.incorrect + bucket.unanswered)
          : 0) * 100,
      ),
      answeredAccuracy: safeDiv(bucket.correct, bucket.correct + bucket.incorrect),
      avgTimeSec: Math.round(bucket.timeSpentSec / bucket.questions),
      marksPercent: percent(bucket.marksAwarded, bucket.marksAvailable),
    }))
    .sort((left, right) => left.accuracy - right.accuracy || right.questions - left.questions)
}

/** Question-type rollup across stored results. */
export function typePerformance(
  attempts: CbtDashboardAttempt[],
): CbtTypePerformance[] {
  const order: CbtTypePerformance['type'][] = ['single', 'multiple', 'numeric']
  const buckets = new Map<
    CbtTypePerformance['type'],
    {
      questions: number
      correct: number
      partial: number
      incorrect: number
      unanswered: number
      marksAwarded: number
      penalty: number
    }
  >()
  for (const type of order) {
    buckets.set(type, {
      questions: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      unanswered: 0,
      marksAwarded: 0,
      penalty: 0,
    })
  }

  for (const attempt of attempts) {
    const byType = new Map<
      string,
      { questions: number; correct: number; partial: number; incorrect: number; unanswered: number }
    >()
    const marks = new Map<string, { awarded: number; penalty: number }>()

    for (const question of attempt.result.review) {
      const bucket = byType.get(question.responseType) ?? {
        questions: 0,
        correct: 0,
        partial: 0,
        incorrect: 0,
        unanswered: 0,
      }
      bucket.questions += 1
      if (question.outcome === 'correct') bucket.correct += 1
      else if (question.outcome === 'partial') bucket.partial += 1
      else if (question.outcome === 'incorrect') bucket.incorrect += 1
      else bucket.unanswered += 1
      byType.set(question.responseType, bucket)

      const marksBucket = marks.get(question.responseType) ?? { awarded: 0, penalty: 0 }
      marksBucket.awarded += question.netMarks
      marksBucket.penalty += question.penalty
      marks.set(question.responseType, marksBucket)
    }

    for (const [type, bucket] of byType) {
      const target = buckets.get(type as CbtTypePerformance['type'])
      if (!target) continue
      target.questions += bucket.questions
      target.correct += bucket.correct
      target.partial += bucket.partial
      target.incorrect += bucket.incorrect
      target.unanswered += bucket.unanswered
    }
    for (const [type, marksBucket] of marks) {
      const target = buckets.get(type as CbtTypePerformance['type'])
      if (!target) continue
      target.marksAwarded += marksBucket.awarded
      target.penalty += marksBucket.penalty
    }
  }

  return order
    .map((type) => {
      const bucket = buckets.get(type)
      if (!bucket || bucket.questions === 0) {
        return {
          type,
          questions: 0,
          correct: 0,
          partial: 0,
          incorrect: 0,
          unanswered: 0,
          accuracy: 0,
          marksAwarded: 0,
          penalty: 0,
          netMarks: 0,
        }
      }
      return {
        type,
        questions: bucket.questions,
        correct: bucket.correct,
        partial: bucket.partial,
        incorrect: bucket.incorrect,
        unanswered: bucket.unanswered,
        // Partial marks are a measure of success, exactly like the topic
        // rollup counts partial as correct-side.
        accuracy: round(
          ((bucket.correct + bucket.partial) /
            Math.max(1, bucket.correct + bucket.partial + bucket.incorrect)) *
            100,
        ),
        marksAwarded: round(bucket.marksAwarded),
        penalty: round(bucket.penalty),
        netMarks: round(bucket.marksAwarded),
      }
    })
    .filter((row) => row.questions > 0)
}

/** Time-management indicators from per-question timings and wall clocks. */
export function timeManagement(
  attempts: CbtDashboardAttempt[],
): CbtTimeManagement {
  const ratios: number[] = []
  let totalTime = 0
  let totalQuestions = 0
  let onCorrectTime = 0
  let onCorrectCount = 0
  let onIncorrectTime = 0
  let onIncorrectCount = 0
  let onUnansweredTime = 0
  let onUnansweredCount = 0
  const slowest = new Map<string, { name: string; time: number; count: number }>()

  for (const attempt of attempts) {
    const timeSpent = attempt.entry.timeSpentSec
    if (timeSpent != null && attempt.entry.durationSec > 0) {
      ratios.push(round(timeSpent / attempt.entry.durationSec, 2))
    }
    for (const question of attempt.result.review) {
      totalTime += question.timeSpentSec
      totalQuestions += 1
      if (question.outcome === 'correct' || question.outcome === 'partial') {
        onCorrectTime += question.timeSpentSec
        onCorrectCount += 1
      } else if (question.outcome === 'incorrect') {
        onIncorrectTime += question.timeSpentSec
        onIncorrectCount += 1
      } else {
        onUnansweredTime += question.timeSpentSec
        onUnansweredCount += 1
      }
      const topicName =
        question.topicName?.trim() ||
        question.unitName?.trim() ||
        question.syllabusUnitName?.trim()
      if (topicName) {
        const bucket = slowest.get(topicName.toLowerCase()) ?? {
          name: topicName,
          time: 0,
          count: 0,
        }
        bucket.time += question.timeSpentSec
        bucket.count += 1
        slowest.set(topicName.toLowerCase(), bucket)
      }
    }
  }

  const avgRatio = ratios.length > 0
    ? round(ratios.reduce((total, value) => total + value, 0) / ratios.length, 2)
    : null
  const slowestTopic = Array.from(slowest.values())
    .filter((bucket) => bucket.count >= 2)
    .map((bucket) => ({
      name: bucket.name,
      avg: bucket.time / bucket.count,
    }))
    .sort((left, right) => right.avg - left.avg)[0]

  const indicators: string[] = []
  if (avgRatio != null) {
    if (avgRatio >= 0.95) {
      indicators.push('You are using nearly the full duration — watch the clock on long papers.')
    } else if (avgRatio <= 0.4 && ratios.length > 0) {
      indicators.push('You are finishing with a lot of time left — use it to review marked questions.')
    } else {
      indicators.push('Your pacing is comfortable: not rushed, not running out of time.')
    }
  }
  if (onCorrectCount > 0 && onIncorrectCount > 0) {
    const onCorrectAvg = onCorrectTime / onCorrectCount
    const onIncorrectAvg = onIncorrectTime / onIncorrectCount
    if (onIncorrectAvg > onCorrectAvg * 1.5) {
      indicators.push(
        'You spend noticeably longer on questions you get wrong — learn to move on and revisit later.',
      )
    }
  }
  if (slowestTopic) {
    indicators.push(
      `Slowest topic: ${slowestTopic.name} (${Math.round(slowestTopic.avg)}s per question on average).`,
    )
  }

  return {
    avgSecPerQuestion: totalQuestions > 0 ? Math.round(totalTime / totalQuestions) : 0,
    avgSecOnCorrect: onCorrectCount > 0 ? Math.round(onCorrectTime / onCorrectCount) : null,
    avgSecOnIncorrect: onIncorrectCount > 0 ? Math.round(onIncorrectTime / onIncorrectCount) : null,
    avgSecOnUnanswered: onUnansweredCount > 0 ? Math.round(onUnansweredTime / onUnansweredCount) : null,
    avgTimeUsedRatio: avgRatio,
    slowestTopicName: slowestTopic?.name ?? null,
    slowestTopicAvgSec: slowestTopic ? Math.round(slowestTopic.avg) : null,
    indicators,
  }
}

/**
 * Recommended revision: the weakest topics with at least three answered
 * questions. High priority below 50% accuracy, medium below 70%, low for the
 * rest of the bottom five.
 */
export function revisionRecommendations(
  topics: CbtTopicPerformance[],
  limit = 6,
): CbtRevisionRecommendation[] {
  return topics
    // A topic enters the list only once the candidate has actually engaged
    // with it — at least three questions delivered and one answered — and
    // only if there is something to fix: strong topics are not noise here.
    .filter(
      (topic) =>
        topic.questions >= 3 &&
        topic.unanswered < topic.questions &&
        topic.accuracy < 70,
    )
    .slice(0, limit)
    .map((topic, index) => {
      const priority: CbtRevisionRecommendation['priority'] =
        topic.accuracy < 50 ? 'high' : topic.accuracy < 70 ? 'medium' : 'low'
      const reason =
        topic.answeredAccuracy == null
          ? `${topic.questions} questions seen, none answered`
          : `${topic.accuracy}% accuracy over ${topic.questions} questions`
      return {
        topicName: topic.topicName,
        unitName: topic.unitName,
        syllabusUnit: topic.syllabusUnit,
        attempts: topic.attempts,
        questions: topic.questions,
        accuracy: topic.accuracy,
        priority,
        reason: index === 0 && priority === 'high' ? `${reason} — start here` : reason,
      }
    })
}

/** Distinct previously-attempted examinations from history entries. */
export function attemptedExams(
  history: CbtHistoryEntry[],
): CbtAttemptedExam[] {
  interface Bucket {
    examCode: string
    examName: string
    family: string
    managed: boolean
    attempts: number
    submittedCount: number
    inProgressCount: number
    firstAttemptedAt: string
    lastAttemptedAt: string
    percents: number[]
    latestAttemptId: string
    latestPercent: number | null
    latestStatus: CbtHistoryEntry['status']
    latestResultAvailable: boolean
    questionTypes: Set<string>
  }

  const byCode = new Map<string, Bucket>()
  for (const entry of history) {
    const bucket = byCode.get(entry.examCode) ?? {
      examCode: entry.examCode,
      examName: entry.examName,
      family: entry.family,
      managed: entry.managed,
      attempts: 0,
      submittedCount: 0,
      inProgressCount: 0,
      firstAttemptedAt: entry.startedAt,
      lastAttemptedAt: entry.startedAt,
      percents: [],
      latestAttemptId: entry.attemptId,
      latestPercent: null,
      latestStatus: entry.status,
      latestResultAvailable: entry.resultAvailable,
      questionTypes: new Set(entry.questionTypes),
    }
    bucket.attempts += 1
    if (entry.status === 'submitted') bucket.submittedCount += 1
    if (entry.status === 'in_progress') bucket.inProgressCount += 1
    if (entry.startedAt < bucket.firstAttemptedAt) {
      bucket.firstAttemptedAt = entry.startedAt
    }
    if (entry.startedAt >= bucket.lastAttemptedAt) {
      bucket.lastAttemptedAt = entry.startedAt
      bucket.latestAttemptId = entry.attemptId
      bucket.latestPercent = entry.percent
      bucket.latestStatus = entry.status
      bucket.latestResultAvailable = entry.resultAvailable
    }
    if (entry.percent != null) bucket.percents.push(entry.percent)
    for (const type of entry.questionTypes) bucket.questionTypes.add(type)
    byCode.set(entry.examCode, bucket)
  }

  return Array.from(byCode.values())
    .map((bucket) => ({
      examCode: bucket.examCode,
      examName: bucket.examName,
      family: bucket.family,
      managed: bucket.managed,
      attempts: bucket.attempts,
      submittedCount: bucket.submittedCount,
      inProgressCount: bucket.inProgressCount,
      firstAttemptedAt: bucket.firstAttemptedAt,
      lastAttemptedAt: bucket.lastAttemptedAt,
      bestPercent:
        bucket.percents.length > 0 ? Math.max(...bucket.percents) : null,
      latestPercent: bucket.latestPercent,
      latestAttemptId: bucket.latestAttemptId,
      latestStatus: bucket.latestStatus,
      latestResultAvailable: bucket.latestResultAvailable,
      questionTypes: Array.from(bucket.questionTypes),
    }))
    .sort((left, right) => left.lastAttemptedAt.localeCompare(right.lastAttemptedAt))
}

export { percent as scorePercent, safeDiv as ratioPercent }

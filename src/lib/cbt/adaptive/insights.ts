/**
 * Adaptive practice insights — server assembly (Prompt 25).
 *
 * Folds three read-only history sources into one unified practice event
 * stream, then runs the pure engine over it:
 *
 *   1. released CBT attempts (the same release-gated result snapshots the
 *      candidate dashboard reads — never the live bank),
 *   2. legacy NETPrep practice attempts (the classic practice view),
 *   3. completed adaptive PracticeSessions (this feature's own records).
 *
 * Nothing here writes to the database and nothing touches official
 * examination data. Identity is the same candidate identity every other
 * candidate-facing surface uses (no separate student identity system).
 */

import { db } from '@/lib/db'
import { releaseStates } from '../dashboard'
import type { CbtIdentity } from '../candidate'
import type { CbtResult } from '../types'
import type {
  AdaptiveGap,
  AdaptiveInsightsResponse,
  AdaptiveNextSessionRecommendation,
  AdaptivePracticeEvent,
  AdaptivePracticeTrendPoint,
  AdaptiveScheduleEntry,
  AdaptiveTopicProficiency,
  AdaptiveWeakTopic,
} from '../types'
import {
  computeTopicProficiency,
  detectGaps,
  recommendNextSession,
  round1,
  topicKeyFor,
  topicLabelFor,
  weakTopicsFrom,
} from './engine'

const CBT_ATTEMPT_WINDOW = 40
const LEGACY_ATTEMPT_WINDOW = 400
const PRACTICE_SESSION_WINDOW = 60
const TREND_LIMIT = 12

/** Slim released-attempt read: every non-wide ExamAttempt column + resultJson. */
const INSIGHTS_ATTEMPT_SELECT = {
  id: true,
  userId: true,
  profileCode: true,
  profileVersion: true,
  profileName: true,
  profileFamily: true,
  subjectName: true,
  candidateName: true,
  candidateId: true,
  status: true,
  startedAt: true,
  expiresAt: true,
  acknowledgedAt: true,
  submittedAt: true,
  submittedReason: true,
  durationSec: true,
  currentSectionId: true,
  currentQuestionId: true,
  totalQuestions: true,
  answeredCount: true,
  markedCount: true,
  visitedCount: true,
  score: true,
  maxMarks: true,
  correctCount: true,
  incorrectCount: true,
  unansweredCount: true,
  penalty: true,
  examDefinitionId: true,
  accommodationApplied: true,
  lastHeartbeatAt: true,
  lastSavedAt: true,
  createdAt: true,
  updatedAt: true,
  resultJson: true,
} as const

interface StoredPracticeResult {
  questionId: string
  topicKey: string
  topicName: string
  family: string | null
  unitName: string | null
  syllabusUnit: string | null
  difficulty: string | null
  responseType: string | null
  outcome: 'correct' | 'partial' | 'incorrect'
  timeSpentSec: number
  answeredAt: string
}

async function cbtEvents(userId: string, now: Date): Promise<AdaptivePracticeEvent[]> {
  const rows = await db.examAttempt.findMany({
    where: { userId, status: 'submitted' },
    orderBy: { startedAt: 'desc' },
    take: CBT_ATTEMPT_WINDOW,
    select: INSIGHTS_ATTEMPT_SELECT,
  })
  const gates = await releaseStates(rows, now)
  const events: AdaptivePracticeEvent[] = []
  for (const row of rows) {
    const gate = gates.get(row.id)
    if (!gate?.released || !row.resultJson) continue
    let result: CbtResult
    try {
      result = JSON.parse(row.resultJson) as CbtResult
    } catch {
      continue
    }
    for (const question of result.review ?? []) {
      const label = topicLabelFor({
        topicName: question.topicName,
        unitName: question.unitName,
        syllabusUnit: question.syllabusUnitName,
      })
      events.push({
        topicKey: topicKeyFor({
          topicName: question.topicName,
          unitName: question.unitName,
          syllabusUnit: question.syllabusUnitName,
        }),
        topicName: label,
        family: result.profile?.family ?? row.profileFamily,
        unitName: question.unitName ?? null,
        syllabusUnit: question.syllabusUnit ?? null,
        difficulty: question.difficulty ?? null,
        responseType: question.responseType ?? null,
        outcome:
          question.outcome === 'correct' ||
          question.outcome === 'partial' ||
          question.outcome === 'incorrect'
            ? question.outcome
            : 'unanswered',
        timeSpentSec: question.timeSpentSec ?? 0,
        occurredAt: result.submittedAt ?? row.startedAt.toISOString(),
        source: 'cbt',
      })
    }
  }
  return events
}

async function legacyEvents(userId: string): Promise<AdaptivePracticeEvent[]> {
  const rows = await db.attempt.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: LEGACY_ATTEMPT_WINDOW,
    include: {
      question: {
        select: {
          id: true,
          difficulty: true,
          responseType: true,
          syllabusUnit: true,
          subtopic: true,
          bank: { select: { family: true } },
          topic: { select: { name: true, unit: { select: { name: true } } } },
        },
      },
    },
  })
  return rows.map((row) => {
    const topicName = row.question.topic?.name ?? null
    const unitName = row.question.topic?.unit?.name ?? null
    const label = topicLabelFor({
      topicName,
      unitName,
      syllabusUnit: row.question.syllabusUnit,
    })
    return {
      topicKey: topicKeyFor({
        topicName,
        unitName,
        syllabusUnit: row.question.syllabusUnit,
      }),
      topicName: label,
      family: row.question.bank?.family ?? null,
      unitName,
      syllabusUnit: row.question.syllabusUnit,
      difficulty: row.question.difficulty,
      responseType: row.question.responseType,
      outcome: (row.isCorrect ? 'correct' : 'incorrect') as
        | 'correct'
        | 'incorrect',
      timeSpentSec: row.timeSpentSec,
      occurredAt: row.createdAt.toISOString(),
      source: 'legacy' as const,
    }
  })
}

async function practiceEvents(
  userId: string,
  trend: AdaptivePracticeTrendPoint[],
): Promise<AdaptivePracticeEvent[]> {
  const sessions = await db.practiceSession.findMany({
    where: { userId, status: 'completed' },
    orderBy: { startedAt: 'desc' },
    take: PRACTICE_SESSION_WINDOW,
    select: {
      id: true,
      origin: true,
      startedAt: true,
      completedAt: true,
      focusJson: true,
      answeredCount: true,
      correctCount: true,
      summaryJson: true,
      resultsJson: true,
    },
  })
  const events: AdaptivePracticeEvent[] = []
  for (const session of sessions) {
    let records: StoredPracticeResult[] = []
    try {
      records = JSON.parse(session.resultsJson ?? '[]') as StoredPracticeResult[]
    } catch {
      records = []
    }
    for (const record of records) {
      events.push({
        topicKey: record.topicKey,
        topicName: record.topicName,
        family: record.family,
        unitName: record.unitName,
        syllabusUnit: record.syllabusUnit,
        difficulty: record.difficulty,
        responseType: record.responseType,
        outcome: record.outcome,
        timeSpentSec: record.timeSpentSec,
        occurredAt: record.answeredAt,
        source: 'practice',
      })
    }
    if (session.answeredCount > 0 && session.completedAt) {
      let targetDifficulty = 'medium'
      try {
        const focus = session.focusJson ? JSON.parse(session.focusJson) : null
        targetDifficulty = focus?.targetDifficulty ?? 'medium'
      } catch {
        targetDifficulty = 'medium'
      }
      // The trend must agree with the session summary, which counts MSQ
      // partials as half. summaryJson has the exact counts; the row
      // counters are the legacy fallback.
      let effectiveCorrect = session.correctCount
      try {
        const summary = session.summaryJson
          ? (JSON.parse(session.summaryJson) as {
              correctCount?: number
              partialCount?: number
            })
          : null
        if (
          typeof summary?.correctCount === 'number' &&
          typeof summary.partialCount === 'number'
        ) {
          effectiveCorrect = summary.correctCount + summary.partialCount * 0.5
        }
      } catch {
        // fall back to the stored row counters
      }
      if (trend.length < TREND_LIMIT) {
        trend.push({
          sessionId: session.id,
          origin: session.origin,
          completedAt: session.completedAt.toISOString(),
          accuracy: round1((effectiveCorrect / session.answeredCount) * 100),
          items: session.answeredCount,
          targetDifficulty: targetDifficulty as 'easy' | 'medium' | 'hard',
        })
      }
    }
  }
  return events
}

async function scheduleEntries(
  userId: string,
  now: Date,
): Promise<AdaptiveScheduleEntry[]> {
  const rows = await db.revisionSchedule.findMany({
    where: { userId },
    orderBy: { dueAt: 'asc' },
  })
  return rows.map((row) => {
    const diffDays = (row.dueAt.getTime() - now.getTime()) / 86_400_000
    const overdueDays =
      diffDays >= 0 ? -Math.ceil(diffDays) : Math.max(1, Math.ceil(-diffDays))
    const status: AdaptiveScheduleEntry['status'] =
      overdueDays >= 1 ? 'overdue' : overdueDays === 0 ? 'due' : 'upcoming'
    return {
      topicKey: row.topicKey,
      topicName: row.topicName,
      family: row.family,
      intervalDays: row.intervalDays,
      repetitions: row.repetitions,
      dueAt: row.dueAt.toISOString(),
      overdueDays,
      status,
      lastReviewedAt: row.lastReviewedAt?.toISOString() ?? null,
    }
  })
}

/**
 * Build the full adaptive-practice insights payload for one candidate.
 * Read-only by construction: every query is a findMany.
 */
export async function getAdaptiveInsights(
  identity: CbtIdentity,
  now: Date = new Date(),
): Promise<AdaptiveInsightsResponse> {
  const userId = identity.userId
  const trend: AdaptivePracticeTrendPoint[] = []
  const events = [
    ...(await cbtEvents(userId, now)),
    ...(await legacyEvents(userId)),
    ...(await practiceEvents(userId, trend)),
  ]

  const proficiency: AdaptiveTopicProficiency[] = computeTopicProficiency(events, now)
  const schedule = await scheduleEntries(userId, now)
  const gaps: AdaptiveGap[] = detectGaps(proficiency, schedule)
  const weakTopics: AdaptiveWeakTopic[] = weakTopicsFrom(proficiency)
  const recommendation: AdaptiveNextSessionRecommendation = recommendNextSession(
    proficiency,
    gaps,
    schedule,
  )

  const sessionCount = await db.practiceSession.count({
    where: { userId, status: 'completed' },
  })
  const answeredTotal = events.filter((event) => event.outcome !== 'unanswered').length
  const sessionAccuracies = trend.map((point) => point.accuracy)

  return {
    generatedAt: now.toISOString(),
    summary: {
      totalQuestions: events.length,
      sessions: sessionCount,
      avgAccuracy:
        sessionAccuracies.length > 0
          ? round1(
              sessionAccuracies.reduce((total, value) => total + value, 0) /
                sessionAccuracies.length,
            )
          : null,
      topicsTracked: proficiency.length,
      revisionsDue: schedule.filter((entry) => entry.status !== 'upcoming').length,
    },
    proficiency,
    weakTopics,
    gaps,
    schedule,
    recommendation,
    trend: trend.slice(0, TREND_LIMIT),
    safeguards: {
      practiceNote:
        'Adaptive practice is formative only — it never modifies official examination scoring, blueprints or past results.',
      explanationNote:
        'AI-assisted explanations are clearly labelled, never replace verified answer keys, and questionable answers can be flagged for human review.',
    },
  }
}

/**
 * Adaptive practice engine — pure functions (Prompt 25).
 *
 * Everything in this file is database-free and side-effect free. The server
 * assembly (insights.ts / session.ts) feeds a unified event stream and the
 * candidate's schedule rows in, and these functions compute proficiency,
 * conceptual gaps, spaced-revision updates, the next-session recommendation
 * and the block-adaptive set plan. The arithmetic is deliberately plain so the
 * verify harness can pin it end to end.
 *
 * Design rules enforced here:
 *   - practice is FORMATIVE: it never touches official examination scoring,
 *     blueprints or ExamAttempt rows;
 *   - topic identity uses a normalized key with a display fallback chain
 *     (topicName -> unitName -> syllabusUnit -> 'Unlabelled content'),
 *     mirroring the candidate dashboard so both surfaces agree;
 *   - every decision carries a human-readable rationale so the UI never has
 *     to invent one.
 */

import type {
  AdaptiveBlock,
  AdaptiveDifficulty,
  AdaptiveGap,
  AdaptiveNextSessionRecommendation,
  AdaptivePracticeEvent,
  AdaptiveProficiencyLevel,
  AdaptiveReviewQuality,
  AdaptiveScheduleEntry,
  AdaptiveTopicProficiency,
  AdaptiveWeakTopic,
} from '../types'

/** Topics with fewer delivered questions are not judged at all. */
export const PROFICIENCY_MIN_QUESTIONS = 2

/** Recency half-life (days) for the mastery signal. */
export const RECENCY_HALF_LIFE_DAYS = 30

/** Difficulty weights — harder correct answers move mastery more. */
const DIFFICULTY_WEIGHT: Record<string, number> = {
  easy: 0.8,
  medium: 1,
  hard: 1.25,
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/** Normalized topic key shared by proficiency, schedule and selection. */
export function topicKeyFor(parts: {
  topicName?: string | null
  unitName?: string | null
  syllabusUnit?: string | null
}): string {
  const label =
    parts.topicName?.trim() ||
    parts.unitName?.trim() ||
    parts.syllabusUnit?.trim() ||
    'Unlabelled content'
  return label.toLowerCase()
}

/** Display label for a topic key, following the same fallback chain. */
export function topicLabelFor(parts: {
  topicName?: string | null
  unitName?: string | null
  syllabusUnit?: string | null
}): string {
  return (
    parts.topicName?.trim() ||
    parts.unitName?.trim() ||
    parts.syllabusUnit?.trim() ||
    'Unlabelled content'
  )
}

function recencyWeight(occurredAt: string, now: Date): number {
  const ageDays = Math.max(
    0,
    (now.getTime() - new Date(occurredAt).getTime()) / 86_400_000,
  )
  return 0.5 ** (ageDays / RECENCY_HALF_LIFE_DAYS)
}

/**
 * Per-topic proficiency from the unified event stream.
 *
 * proficiency = 100 * (sum of outcomeWeight·difficultyWeight·recency) / (sum
 * of weight), with partial credit counting half, a mild speed penalty for
 * slow-but-right answers (shaky mastery) and unanswered rows excluded from
 * the numerator (they still count as delivered practice).
 */
export function computeTopicProficiency(
  events: AdaptivePracticeEvent[],
  now: Date = new Date(),
): AdaptiveTopicProficiency[] {
  interface Bucket {
    topicName: string
    family: string | null
    unitName: string | null
    syllabusUnit: string | null
    questions: number
    correct: number
    partial: number
    incorrect: number
    unanswered: number
    timeSpentSec: number
    incorrectCount: number
    lastPracticedAt: string | null
    numerator: number
    denominator: number
    slowCorrect: number
  }

  const buckets = new Map<string, Bucket>()

  for (const event of events) {
    const bucket = buckets.get(event.topicKey) ?? {
      topicName: event.topicName,
      family: event.family,
      unitName: event.unitName,
      syllabusUnit: event.syllabusUnit,
      questions: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      unanswered: 0,
      timeSpentSec: 0,
      incorrectCount: 0,
      lastPracticedAt: null,
      numerator: 0,
      denominator: 0,
      slowCorrect: 0,
    }
    bucket.questions += 1
    bucket.timeSpentSec += event.timeSpentSec
    if (event.outcome === 'correct') bucket.correct += 1
    else if (event.outcome === 'partial') bucket.partial += 1
    else if (event.outcome === 'incorrect') {
      bucket.incorrect += 1
      bucket.incorrectCount += 1
    } else bucket.unanswered += 1
    if (
      bucket.lastPracticedAt == null ||
      event.occurredAt > bucket.lastPracticedAt
    ) {
      bucket.lastPracticedAt = event.occurredAt
    }

    if (event.outcome !== 'unanswered') {
      const difficultyWeight =
        DIFFICULTY_WEIGHT[event.difficulty ?? 'medium'] ?? 1
      const recency = recencyWeight(event.occurredAt, now)
      const weight = difficultyWeight * recency
      bucket.denominator += weight
      if (event.outcome === 'correct') bucket.numerator += weight
      else if (event.outcome === 'partial') bucket.numerator += weight * 0.5
      if (
        (event.outcome === 'correct' || event.outcome === 'partial') &&
        event.timeSpentSec >= 150
      ) {
        bucket.slowCorrect += 1
      }
    }

    buckets.set(event.topicKey, bucket)
  }

  return Array.from(buckets.entries())
    .map(([topicKey, bucket]) => {
      const answered = bucket.correct + bucket.partial + bucket.incorrect
      const accuracy =
        answered > 0
          ? round1(((bucket.correct + bucket.partial * 0.5) / answered) * 100)
          : null
      let proficiency: number | null = null
      if (bucket.denominator > 0) {
        const base = (bucket.numerator / bucket.denominator) * 100
        // Slow-but-right answers signal shaky mastery: at most -10.
        const speedPenalty =
          answered > 0 ? Math.min(10, (bucket.slowCorrect / answered) * 20) : 0
        proficiency = round1(Math.max(0, Math.min(100, base - speedPenalty)))
      }
      const level: AdaptiveProficiencyLevel | null =
        bucket.questions < PROFICIENCY_MIN_QUESTIONS
          ? null
          : proficiency == null
            ? 'beginner'
            : proficiency < 40
              ? 'beginner'
              : proficiency < 60
                ? 'developing'
                : proficiency < 80
                  ? 'proficient'
                  : 'strong'
      return {
        topicKey,
        topicName: bucket.topicName,
        family: bucket.family,
        unitName: bucket.unitName,
        syllabusUnit: bucket.syllabusUnit,
        questions: bucket.questions,
        correct: bucket.correct,
        partial: bucket.partial,
        incorrect: bucket.incorrect,
        unanswered: bucket.unanswered,
        accuracy,
        proficiency,
        level,
        avgTimeSec:
          bucket.questions > 0
            ? Math.round(bucket.timeSpentSec / bucket.questions)
            : null,
        incorrectCount: bucket.incorrectCount,
        lastPracticedAt: bucket.lastPracticedAt,
        distinctQuestions: bucket.questions,
      }
    })
    .sort((left, right) => {
      const leftScore = left.proficiency ?? 101
      const rightScore = right.proficiency ?? 101
      return leftScore - rightScore || right.questions - left.questions
    })
}

/**
 * Conceptual gap detection. Gaps explain WHY a topic is weak — the runner
 * surfaces them so practice targets a diagnosed problem, not just a score.
 */
export function detectGaps(
  proficiency: AdaptiveTopicProficiency[],
  schedule: AdaptiveScheduleEntry[],
): AdaptiveGap[] {
  let globalAnswered = 0
  let globalTime = 0
  for (const topic of proficiency) {
    const answered = topic.correct + topic.partial + topic.incorrect
    globalAnswered += answered
    globalTime += topic.avgTimeSec != null ? topic.avgTimeSec * answered : 0
  }
  const globalAvgSec = globalAnswered > 0 ? globalTime / globalAnswered : 90

  const gaps: AdaptiveGap[] = []
  const seen = new Set<string>()

  const push = (gap: AdaptiveGap) => {
    const key = `${gap.kind}:${gap.topicKey}`
    if (seen.has(key)) return
    seen.add(key)
    gaps.push(gap)
  }

  for (const topic of proficiency) {
    const answered = topic.correct + topic.partial + topic.incorrect
    if (topic.questions < 3) continue

    if (topic.accuracy != null && topic.accuracy < 50 && answered >= 3) {
      push({
        kind: 'low-accuracy',
        topicKey: topic.topicKey,
        topicName: topic.topicName,
        severity: topic.accuracy < 35 ? 3 : 2,
        detail: `Accuracy ${Math.round(topic.accuracy)}% over ${answered} answered questions — the concept itself needs rebuilding.`,
      })
    }

    if (
      topic.accuracy != null &&
      topic.accuracy >= 50 &&
      topic.accuracy < 75 &&
      topic.avgTimeSec != null &&
      topic.avgTimeSec > globalAvgSec * 1.5
    ) {
      push({
        kind: 'slow-unstable',
        topicKey: topic.topicKey,
        topicName: topic.topicName,
        severity: 2,
        detail: `Answers arrive but slowly (~${topic.avgTimeSec}s per question vs ~${Math.round(globalAvgSec)}s everywhere else) — the method is not automatic yet.`,
      })
    }

    if (
      topic.incorrectCount >= 2 &&
      topic.avgTimeSec != null &&
      topic.avgTimeSec < globalAvgSec * 0.6
    ) {
      push({
        kind: 'misconception',
        topicKey: topic.topicKey,
        topicName: topic.topicName,
        severity: 2,
        detail: `${topic.incorrectCount} quick wrong answers — a confident misconception, not a knowledge hole.`,
      })
    }

    if (topic.unanswered > 0 && topic.unanswered / topic.questions >= 0.4) {
      push({
        kind: 'unattempted',
        topicKey: topic.topicKey,
        topicName: topic.topicName,
        severity: 1,
        detail: `${topic.unanswered} of ${topic.questions} delivered questions were left unanswered.`,
      })
    }
  }

  // Stale topics: previously learned, now past their spaced-revision date.
  for (const entry of schedule) {
    if (entry.status !== 'overdue' || entry.overdueDays < 2) continue
    const topic = proficiency.find((item) => item.topicKey === entry.topicKey)
    if (!topic || (topic.proficiency ?? 0) < 60) continue
    push({
      kind: 'stale',
      topicKey: entry.topicKey,
      topicName: entry.topicName,
      severity: entry.overdueDays >= 7 ? 2 : 1,
      detail: `Overdue for spaced revision by ${entry.overdueDays} days — memory decay risk.`,
    })
  }

  return gaps.sort((left, right) => right.severity - left.severity)
}

// ---------------------------------------------------------------------------
// Spaced revision (SM-2 at topic level)
// ---------------------------------------------------------------------------

/**
 * Map a practice outcome to an SM-2 review quality (0-5). Fast confident
 * answers grade higher; slow correct answers grade like a hesitant recall;
 * wrong answers grade low — slow wrong answers slightly less low because the
 * candidate at least engaged with the question.
 */
export function reviewQualityForOutcome(
  outcome: 'correct' | 'partial' | 'incorrect',
  timeSpentSec: number,
): AdaptiveReviewQuality {
  if (outcome === 'correct') {
    if (timeSpentSec <= 45) return 5
    if (timeSpentSec <= 100) return 4
    return 3
  }
  if (outcome === 'partial') {
    return timeSpentSec <= 100 ? 3 : 2
  }
  return timeSpentSec >= 100 ? 1 : 2
}

export interface Sm2State {
  easiness: number
  intervalDays: number
  repetitions: number
}

export interface Sm2Result extends Sm2State {
  dueAt: Date
}

/** Classic SM-2 with topic-level clamps (interval cap 60 days, EF floor 1.3). */
export function applySm2(
  state: Sm2State,
  quality: AdaptiveReviewQuality,
  reviewedAt: Date = new Date(),
): Sm2Result {
  const easiness = Math.max(
    1.3,
    Math.min(2.5, state.easiness + 0.1 - quality * (0.08 + quality * 0.02)),
  )
  let repetitions: number
  let intervalDays: number
  if (quality < 3) {
    repetitions = 0
    intervalDays = 1
  } else {
    repetitions = state.repetitions + 1
    if (repetitions === 1) intervalDays = 1
    else if (repetitions === 2) intervalDays = 6
    else intervalDays = Math.min(60, Math.round(state.intervalDays * easiness))
  }
  const dueAt = new Date(reviewedAt.getTime() + intervalDays * 86_400_000)
  return { easiness, intervalDays, repetitions, dueAt }
}

// ---------------------------------------------------------------------------
// Next-session recommendation
// ---------------------------------------------------------------------------

function difficultyForProficiency(proficiency: number): AdaptiveDifficulty {
  if (proficiency < 40) return 'easy'
  if (proficiency < 65) return 'medium'
  return 'hard'
}

/**
 * Recommended next practice session.
 *
 * Priority stack: overdue revisions (memory decay beats new learning), then
 * severity-3 conceptual gaps, then weakest topics by proficiency, then
 * developing topics to fill the set. A cold-start candidate gets a
 * medium-difficulty sampler with an explicit coldStart flag.
 */
export function recommendNextSession(
  proficiency: AdaptiveTopicProficiency[],
  gaps: AdaptiveGap[],
  schedule: AdaptiveScheduleEntry[],
  size = 10,
): AdaptiveNextSessionRecommendation {
  const topics: Array<{
    topicKey: string
    topicName: string
    reason: string
    score: number
    proficiency: number | null
  }> = []
  const taken = new Set<string>()

  const add = (
    topicKey: string,
    topicName: string,
    reason: string,
    score: number,
    proficiencyValue: number | null,
  ) => {
    if (taken.has(topicKey)) return
    taken.add(topicKey)
    topics.push({
      topicKey,
      topicName,
      reason,
      score,
      proficiency: proficiencyValue,
    })
  }

  for (const entry of schedule
    .filter((row) => row.status === 'overdue')
    .sort((left, right) => right.overdueDays - left.overdueDays)) {
    const topic = proficiency.find((item) => item.topicKey === entry.topicKey)
    if (!topic || topic.questions < PROFICIENCY_MIN_QUESTIONS) continue
    add(
      entry.topicKey,
      entry.topicName,
      `Overdue spaced revision (by ${entry.overdueDays} day${entry.overdueDays === 1 ? '' : 's'})`,
      100,
      topic.proficiency,
    )
    if (topics.length >= 2) break
  }

  for (const gap of gaps.filter((gap) => gap.severity >= 3)) {
    add(gap.topicKey, gap.topicName, gap.detail, 90, null)
    if (topics.length >= 3) break
  }

  for (const topic of proficiency) {
    if (topics.length >= 4) break
    if (topic.questions < PROFICIENCY_MIN_QUESTIONS) continue
    if (topic.proficiency == null || topic.proficiency >= 70) continue
    add(
      topic.topicKey,
      topic.topicName,
      `Proficiency ${Math.round(topic.proficiency)}/100 across ${topic.questions} questions`,
      80 - (topic.proficiency ?? 0),
      topic.proficiency,
    )
  }

  for (const topic of proficiency) {
    if (topics.length >= 4) break
    if (topic.questions < PROFICIENCY_MIN_QUESTIONS) continue
    if (topic.level !== 'developing') continue
    add(
      topic.topicKey,
      topic.topicName,
      `Developing mastery (${Math.round(topic.proficiency ?? 0)}/100) — consolidate it`,
      50,
      topic.proficiency,
    )
  }

  if (topics.length === 0) {
    return {
      focus: 'recommended',
      topics: [],
      targetDifficulty: 'medium',
      size,
      estimatedMin: Math.round(size * 1.2),
      rationale:
        'Not enough practice history yet — a medium-difficulty sampler across your syllabus is the fastest way to build a profile.',
      coldStart: true,
    }
  }

  const scored = topics.sort((left, right) => right.score - left.score)
  const knownProficiency = scored
    .map((topic) => topic.proficiency)
    .filter((value): value is number => value != null)
  const meanProficiency =
    knownProficiency.length > 0
      ? knownProficiency.reduce((total, value) => total + value, 0) /
        knownProficiency.length
      : 45

  return {
    focus: 'recommended',
    topics: scored.map((topic) => ({
      topicKey: topic.topicKey,
      topicName: topic.topicName,
      reason: topic.reason,
    })),
    targetDifficulty: difficultyForProficiency(meanProficiency),
    size,
    estimatedMin: Math.round(size * 1.2),
    rationale: `Targeting ${scored.length} topic${scored.length === 1 ? '' : 's'}, starting at ${difficultyForProficiency(meanProficiency)} difficulty and adapting every block from your running accuracy.`,
    coldStart: false,
  }
}

/** Weak topics for display: judged, below 70 proficiency, worst first. */
export function weakTopicsFrom(
  proficiency: AdaptiveTopicProficiency[],
  limit = 8,
): AdaptiveWeakTopic[] {
  return proficiency
    .filter(
      (topic) =>
        topic.questions >= PROFICIENCY_MIN_QUESTIONS &&
        topic.proficiency != null &&
        topic.proficiency < 70,
    )
    .slice(0, limit)
    .map((topic) => ({
      topicKey: topic.topicKey,
      topicName: topic.topicName,
      accuracy: topic.accuracy,
      proficiency: topic.proficiency,
      questions: topic.questions,
      reason:
        topic.accuracy != null
          ? `${Math.round(topic.accuracy)}% answered accuracy, proficiency ${Math.round(topic.proficiency ?? 0)}/100`
          : `Proficiency ${Math.round(topic.proficiency ?? 0)}/100 from ${topic.questions} questions`,
    }))
}

// ---------------------------------------------------------------------------
// Block-adaptive set plan
// ---------------------------------------------------------------------------

const DIFFICULTY_ORDER: AdaptiveDifficulty[] = ['easy', 'medium', 'hard']

/**
 * Split the set into consecutive blocks (2-4 blocks depending on size).
 * Block 1 opens at the target difficulty; later blocks are re-targeted after
 * each block is answered.
 */
export function planBlocks(
  size: number,
  targetDifficulty: AdaptiveDifficulty,
): Array<{ index: number; count: number; difficulty: AdaptiveDifficulty }> {
  const blockCount = size <= 6 ? 2 : size <= 12 ? 3 : 4
  const base = Math.floor(size / blockCount)
  const remainder = size % blockCount
  return Array.from({ length: blockCount }, (_, index) => ({
    index,
    count: base + (index < remainder ? 1 : 0),
    difficulty: targetDifficulty,
  }))
}

/**
 * Within-session adaptation: after a block is answered, running accuracy
 * >= 70% steps the difficulty up, <= 40% steps it down, otherwise it holds.
 * A block with no answers holds.
 */
export function adaptDifficulty(
  runningAccuracy: number | null,
  current: AdaptiveDifficulty,
): AdaptiveDifficulty {
  if (runningAccuracy == null) return current
  const position = DIFFICULTY_ORDER.indexOf(current)
  if (runningAccuracy >= 70 && position < DIFFICULTY_ORDER.length - 1) {
    return DIFFICULTY_ORDER[position + 1]
  }
  if (runningAccuracy <= 40 && position > 0) {
    return DIFFICULTY_ORDER[position - 1]
  }
  return current
}

/** Deterministic shuffle so a set plan is reproducible for tests. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let hash = 2_166_136_261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16_777_619)
  }
  const random = () => {
    hash ^= hash << 13
    hash ^= hash >>> 17
    hash ^= hash << 5
    return ((hash >>> 0) % 10_000) / 10_000
  }
  const copy = items.slice()
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    const temp = copy[index]
    copy[index] = copy[swap]
    copy[swap] = temp
  }
  return copy
}

/** Assemble one served block record. */
export function buildBlock(
  index: number,
  difficulty: AdaptiveDifficulty,
  questionIds: string[],
  rationale: string,
): AdaptiveBlock {
  return {
    index,
    difficulty,
    questionIds,
    servedAt: new Date().toISOString(),
    rationale,
  }
}

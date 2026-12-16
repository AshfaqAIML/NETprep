/**
 * Adaptive practice session lifecycle (Prompt 25).
 *
 * A practice session is a block-adaptive question walk: the engine serves a
 * block of questions at the difficulty the candidate's history justifies,
 * grades each committed answer immediately (formative feedback only) and
 * re-targets the next block from the answered block's accuracy.
 *
 * Hard separation from official examinations (Prompt 25 rules):
 *   - practice NEVER touches ExamAttempt rows, exam blueprints or the
 *     scoring engine — grading happens in ./grading against the live
 *     verified bank row;
 *   - the delivered practice set is recorded in PracticeSession.setJson, but
 *     answer keys are never stored there — keys are read from the bank at
 *     answer time, so a bank correction applies to practice immediately;
 *   - identity is the candidate identity shared with every other surface
 *     (no separate student identity system);
 *   - finishing a session updates the spaced-revision schedule (SM-2 at
 *     topic level) and writes a StudySession row so the study planner sees
 *     practice too.
 */

import { db } from '@/lib/db'
import type { Prisma, Question } from '@prisma/client'
import { CbtAttemptError } from '../attempt'
import type { CbtIdentity } from '../candidate'
import type {
  AdaptiveAnswerFeedback,
  AdaptiveDifficulty,
  AdaptivePracticeItem,
  AdaptivePracticeSessionState,
  AdaptiveSessionFocus,
  AdaptiveSessionSummary,
  AdaptiveTopicProficiency,
} from '../types'
import {
  adaptDifficulty,
  applySm2,
  planBlocks,
  reviewQualityForOutcome,
  round1,
  seededShuffle,
  topicKeyFor,
  topicLabelFor,
} from './engine'
import {
  gradePracticeItem,
  questionOptions,
  type PracticeResponse,
} from './grading'
import { getAdaptiveInsights } from './insights'

const MIN_SIZE = 4
const MAX_SIZE = 20
export const DEFAULT_SESSION_SIZE = 10

/** Sessions scanned for the recently-served exclusion window. */
const RECENT_SESSION_SCAN = 3
/** Maximum previously-missed questions the engine re-serves per block. */
const RETRY_BIAS = 2
/** Legacy attempts scanned when building the missed-question pool. */
const MISSED_SCAN = 200

const ITEM_SELECT = {
  id: true,
  questionCode: true,
  questionText: true,
  optionA: true,
  optionB: true,
  optionC: true,
  optionD: true,
  responseType: true,
  presentationType: true,
  difficulty: true,
  marks: true,
  passage: true,
  codeSnippet: true,
  tableMarkdown: true,
  imageUrl: true,
  sourceType: true,
  isPYQ: true,
  pyqYear: true,
  pyqSession: true,
  pyqShift: true,
  pyqQuestionNumber: true,
  syllabusUnit: true,
  topic: { select: { name: true, unit: { select: { name: true } } } },
  bank: { select: { family: true } },
} as const

type ItemRow = Prisma.QuestionGetPayload<{ select: typeof ITEM_SELECT }>

interface StoredBlock {
  index: number
  count: number
  difficulty: AdaptiveDifficulty
  questionIds: string[]
  retryIds: string[]
  servedAt: string | null
  rationale: string
}

interface StoredResult {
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
  marksAwarded: number
  retry: boolean
}

interface FocusSnapshot {
  origin: string
  topics: Array<{ topicKey: string; topicName: string; reason: string }>
  targetDifficulty: AdaptiveDifficulty
  rationale: string
  coldStart: boolean
}

export interface StartSessionInput {
  focus?: AdaptiveSessionFocus
  family?: string | null
  size?: number
  topicKeys?: string[]
}

function parseBlocks(row: { setJson: string }): StoredBlock[] {
  try {
    const parsed = JSON.parse(row.setJson) as StoredBlock[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseResults(row: { resultsJson: string }): StoredResult[] {
  try {
    const parsed = JSON.parse(row.resultsJson) as StoredResult[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function parseFocus(row: { focusJson: string | null }): FocusSnapshot | null {
  if (!row.focusJson) return null
  try {
    return JSON.parse(row.focusJson) as FocusSnapshot
  } catch {
    return null
  }
}

function clampSize(size: number | undefined): number {
  if (typeof size !== 'number' || !Number.isFinite(size)) return DEFAULT_SESSION_SIZE
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.floor(size)))
}

function normalizeFocus(focus: string | undefined): AdaptiveSessionFocus {
  if (
    focus === 'weak_topics' ||
    focus === 'gaps' ||
    focus === 'overdue_revision' ||
    focus === 'manual'
  ) {
    return focus
  }
  return 'recommended'
}

async function loadSessionRow(id: string, userId: string) {
  const row = await db.practiceSession.findUnique({ where: { id } })
  if (!row || row.userId !== userId) {
    throw new CbtAttemptError(
      404,
      'PRACTICE_SESSION_NOT_FOUND',
      'That practice session was not found',
    )
  }
  return row
}

/** Question ids served in the candidate's most recent practice sessions. */
async function recentlyServedIds(userId: string): Promise<Set<string>> {
  const sessions = await db.practiceSession.findMany({
    where: { userId },
    orderBy: { startedAt: 'desc' },
    take: RECENT_SESSION_SCAN,
    select: { setJson: true },
  })
  const ids = new Set<string>()
  for (const session of sessions) {
    for (const block of parseBlocks(session)) {
      for (const questionId of block.questionIds) ids.add(questionId)
    }
  }
  return ids
}

/** Questions this candidate previously answered incorrectly (retry pool). */
async function missedQuestionIds(userId: string): Promise<Set<string>> {
  const ids = new Set<string>()
  const legacy = await db.attempt.findMany({
    where: { userId, isCorrect: false },
    orderBy: { createdAt: 'desc' },
    take: MISSED_SCAN,
    distinct: ['questionId'],
    select: { questionId: true },
  })
  for (const row of legacy) ids.add(row.questionId)
  const sessions = await db.practiceSession.findMany({
    where: { userId, status: 'completed' },
    orderBy: { startedAt: 'desc' },
    take: 10,
    select: { resultsJson: true },
  })
  for (const session of sessions) {
    for (const record of parseResults(session)) {
      if (record.outcome === 'incorrect') ids.add(record.questionId)
    }
  }
  return ids
}

function familyWhere(family: string | null | undefined): Prisma.QuestionWhereInput {
  if (!family) return {}
  if (family === 'GATE') {
    return {
      OR: [
        { bank: { family: 'GATE' } },
        { bankId: null, examName: { contains: 'GATE', mode: 'insensitive' } },
      ],
    }
  }
  return {
    OR: [
      { bank: { family } },
      { bankId: null, examName: { contains: 'NET', mode: 'insensitive' } },
    ],
  }
}

function topicWhere(labels: string[]): Prisma.QuestionWhereInput {
  if (labels.length === 0) return {}
  return {
    OR: labels.flatMap((label) => [
      { topic: { name: { equals: label, mode: 'insensitive' } } },
      { topic: { unit: { name: { equals: label, mode: 'insensitive' } } } },
      { syllabusUnit: { equals: label, mode: 'insensitive' } },
    ]),
  }
}

/**
 * Widening pool query: exact topic + difficulty first, then the topic at any
 * difficulty, then the difficulty across all topics, then anything
 * published. Previously-missed questions are re-served first (bounded by
 * RETRY_BIAS), the rest are deterministically shuffled.
 */
async function selectBlockQuestions(input: {
  topicLabels: string[]
  difficulty: AdaptiveDifficulty
  exclude: Set<string>
  missed: Set<string>
  count: number
  seed: string
  family: string | null
}): Promise<ItemRow[]> {
  const { topicLabels, difficulty, exclude, missed, count, seed, family } = input
  const familyMatch = familyWhere(family)
  const topicMatch = topicWhere(topicLabels)
  const bases: Prisma.QuestionWhereInput[] = [
    { status: 'published', ...topicMatch, ...familyMatch, difficulty },
    { status: 'published', ...topicMatch, ...familyMatch },
  ]
  if (topicLabels.length > 0) {
    bases.push({ status: 'published', ...familyMatch, difficulty })
  }
  bases.push({ status: 'published' })

  const seen = new Set<string>()
  let pool: ItemRow[] = []
  for (const where of bases) {
    if (pool.length >= count * 2) break
    const rows = await db.question.findMany({
      where,
      take: 120,
      orderBy: { createdAt: 'desc' },
      select: ITEM_SELECT,
    })
    for (const row of rows) {
      if (!seen.has(row.id)) {
        seen.add(row.id)
        pool.push(row)
      }
    }
  }
  if (pool.length === 0) return []

  const nonExcluded = pool.filter((row) => !exclude.has(row.id))
  const usable = nonExcluded.length >= count ? nonExcluded : pool
  const missedPool = usable.filter((row) => missed.has(row.id))
  const others = seededShuffle(
    usable.filter((row) => !missed.has(row.id)),
    seed,
  )
  const picked: ItemRow[] = []
  const pickedIds = new Set<string>()
  for (const row of missedPool.slice(0, RETRY_BIAS)) {
    picked.push(row)
    pickedIds.add(row.id)
  }
  for (const row of others) {
    if (picked.length >= count) break
    if (!pickedIds.has(row.id)) {
      picked.push(row)
      pickedIds.add(row.id)
    }
  }
  for (const row of missedPool) {
    if (picked.length >= count) break
    if (!pickedIds.has(row.id)) {
      picked.push(row)
      pickedIds.add(row.id)
    }
  }
  return picked
}

function pyqLabel(row: ItemRow): string | null {
  if (!row.isPYQ) return null
  const parts: string[] = ['Previous-year question']
  if (row.pyqYear != null) parts.push(String(row.pyqYear))
  if (row.pyqSession) parts.push(row.pyqSession)
  if (row.pyqShift) parts.push(row.pyqShift)
  if (row.pyqQuestionNumber != null) parts.push(`Q${row.pyqQuestionNumber}`)
  return parts.join(' · ')
}

function toItemPayload(row: ItemRow, retry: boolean): AdaptivePracticeItem {
  const topicName = row.topic?.name ?? null
  const unitName = row.topic?.unit?.name ?? null
  const label = topicLabelFor({
    topicName,
    unitName,
    syllabusUnit: row.syllabusUnit,
  })
  return {
    questionId: row.id,
    questionCode: row.questionCode,
    responseType: (row.responseType === 'multiple' || row.responseType === 'numeric'
      ? row.responseType
      : 'single') as 'single' | 'multiple' | 'numeric',
    presentationType: row.presentationType,
    difficulty: row.difficulty,
    topicKey: topicKeyFor({ topicName, unitName, syllabusUnit: row.syllabusUnit }),
    topicName: label,
    unitName,
    syllabusUnitName: row.syllabusUnit,
    family: row.bank?.family ?? null,
    marks: row.marks ?? 2,
    questionText: row.questionText,
    passage: row.passage,
    codeSnippet: row.codeSnippet,
    tableMarkdown: row.tableMarkdown,
    imageUrl: row.imageUrl,
    options: questionOptions(row as unknown as Question),
    sourceType: row.sourceType,
    isPYQ: row.isPYQ,
    pyqLabel: pyqLabel(row),
    retry,
  }
}

function topicNameOf(row: Question): { topicKey: string; topicName: string; unitName: string | null; syllabusUnit: string | null } {
  const topicName =
    (row as unknown as { topic?: { name: string | null } | null }).topic?.name ?? null
  const unitName =
    (row as unknown as { topic?: { unit?: { name: string | null } | null } | null }).topic
      ?.unit?.name ?? null
  const label = topicLabelFor({ topicName, unitName, syllabusUnit: row.syllabusUnit })
  return {
    topicKey: topicKeyFor({ topicName, unitName, syllabusUnit: row.syllabusUnit }),
    topicName: label,
    unitName,
    syllabusUnit: row.syllabusUnit,
  }
}

function blockAccuracy(results: StoredResult[], block: StoredBlock): number | null {
  const answered = results.filter((record) => block.questionIds.includes(record.questionId))
  if (answered.length === 0) return null
  const score =
    answered.reduce(
      (total, record) =>
        total + (record.outcome === 'correct' ? 1 : record.outcome === 'partial' ? 0.5 : 0),
      0,
    ) / answered.length
  return score * 100
}

function buildState(
  row: Prisma.PracticeSessionGetPayload<{ select: { id: true; status: true; origin: true; family: true; focusJson: true; setJson: true; resultsJson: true; itemCount: true; answeredCount: true; startedAt: true } }>,
  items: AdaptivePracticeItem[],
): AdaptivePracticeSessionState {
  const blocks = parseBlocks(row)
  const results = parseResults(row)
  const answeredIds = new Set(results.map((record) => record.questionId))
  const served = blocks.filter((block) => block.questionIds.length > 0)
  const focus = parseFocus(row)
  const currentStored =
    row.status === 'active'
      ? (served.find((block) => block.questionIds.some((id) => !answeredIds.has(id))) ?? null)
      : null

  const currentBlock = currentStored
    ? {
        index: currentStored.index,
        difficulty: currentStored.difficulty,
        questionIds: currentStored.questionIds,
        servedAt: currentStored.servedAt ?? new Date().toISOString(),
        rationale: currentStored.rationale,
      }
    : null

  const inBlockAnswered = currentStored
    ? results.filter((record) => currentStored.questionIds.includes(record.questionId)).length
    : 0

  return {
    sessionId: row.id,
    status: row.status as 'active' | 'completed' | 'abandoned',
    origin: row.origin,
    family: row.family,
    focus: {
      topics: focus?.topics ?? [],
      targetDifficulty: focus?.targetDifficulty ?? 'medium',
      rationale: focus?.rationale ?? '',
    },
    blocks: blocks.map((block) => ({
      index: block.index,
      difficulty: block.difficulty,
      served: block.questionIds.length > 0,
      rationale: block.rationale,
      itemCount: block.questionIds.length > 0 ? block.questionIds.length : block.count,
    })),
    currentBlock,
    items,
    answeredCount: results.length,
    itemCount: row.itemCount,
    progress: {
      blockIndex: currentBlock?.index ?? Math.max(0, served.length - 1),
      inBlock: currentStored
        ? currentStored.questionIds.findIndex((id) => !answeredIds.has(id)) + 1
        : 0,
      blockAnswered: inBlockAnswered,
    },
  }
}

async function itemsForBlocks(
  userId: string,
  blocks: StoredBlock[],
  answeredIds: Set<string>,
): Promise<AdaptivePracticeItem[]> {
  const current = [...blocks]
    .reverse()
    .find((block) => block.questionIds.some((id) => !answeredIds.has(id)))
  if (!current) return []
  const remaining = current.questionIds.filter((id) => !answeredIds.has(id))
  const rows = await db.question.findMany({
    where: { id: { in: remaining } },
    select: ITEM_SELECT,
  })
  const byId = new Map(rows.map((row) => [row.id, row]))
  return remaining
    .map((id) => byId.get(id))
    .filter((row): row is ItemRow => row != null)
    .map((row) => toItemPayload(row, current.retryIds.includes(row.id)))
}

function focusSnapshotFor(
  focus: AdaptiveSessionFocus,
  insights: Awaited<ReturnType<typeof getAdaptiveInsights>>,
  requestedTopics: string[] | undefined,
): FocusSnapshot {
  if (focus === 'weak_topics') {
    const topics = insights.weakTopics.slice(0, 4).map((topic) => ({
      topicKey: topic.topicKey,
      topicName: topic.topicName,
      reason: topic.reason,
    }))
    const weakest = topics.length > 0 ? insights.weakTopics[0] : null
    return {
      origin: focus,
      topics,
      targetDifficulty:
        weakest == null || (weakest.proficiency ?? 0) < 40 ? 'easy' : (weakest.proficiency ?? 0) < 65 ? 'medium' : 'hard',
      rationale: topics.length
        ? 'Your weakest topics first, at the difficulty your history justifies.'
        : 'No weak topics profiled yet — a medium sampler builds one.',
      coldStart: topics.length === 0,
    }
  }
  if (focus === 'gaps') {
    const topics: Array<{ topicKey: string; topicName: string; reason: string }> = []
    for (const gap of insights.gaps) {
      if (topics.length >= 4) break
      if (topics.some((topic) => topic.topicKey === gap.topicKey)) continue
      topics.push({
        topicKey: gap.topicKey,
        topicName: gap.topicName,
        reason: gap.detail,
      })
    }
    return {
      origin: focus,
      topics,
      targetDifficulty: topics.length > 0 ? 'easy' : 'medium',
      rationale: topics.length
        ? 'Targeting diagnosed conceptual gaps at accessible difficulty.'
        : 'No gaps diagnosed yet — a medium sampler keeps you sharp.',
      coldStart: topics.length === 0,
    }
  }
  if (focus === 'overdue_revision') {
    const due = insights.schedule
      .filter((entry) => entry.status !== 'upcoming')
      .slice(0, 2)
      .map((entry) => ({
        topicKey: entry.topicKey,
        topicName: entry.topicName,
        reason:
          entry.status === 'overdue'
            ? `Overdue by ${entry.overdueDays} day${entry.overdueDays === 1 ? '' : 's'}`
            : 'Due for spaced revision today',
      }))
    const matched = due.length > 0
      ? due
      : insights.recommendation.topics.slice(0, 2).map((topic) => ({
          topicKey: topic.topicKey,
          topicName: topic.topicName,
          reason: topic.reason,
        }))
    return {
      origin: focus,
      topics: matched,
      targetDifficulty: matched === due && due.length > 0 ? 'medium' : insights.recommendation.targetDifficulty,
      rationale: matched === due && due.length > 0
        ? 'Clearing your overdue spaced-revision queue before anything new.'
        : 'Nothing overdue right now — falling back to the engine recommendation.',
      coldStart: matched.length === 0,
    }
  }
  if (focus === 'manual' && requestedTopics && requestedTopics.length > 0) {
    const keys = requestedTopics.slice(0, 4)
    const proficiency = new Map<string, AdaptiveTopicProficiency>(
      insights.proficiency.map((topic) => [topic.topicKey, topic]),
    )
    const topics = keys.map((key) => ({
      topicKey: key,
      topicName: proficiency.get(key)?.topicName ?? key,
      reason: 'Hand-picked for this session',
    }))
    const values = topics
      .map((topic) => proficiency.get(topic.topicKey)?.proficiency)
      .filter((value): value is number => value != null)
    const mean = values.length > 0 ? values.reduce((t, v) => t + v, 0) / values.length : 45
    return {
      origin: focus,
      topics,
      targetDifficulty: mean < 40 ? 'easy' : mean < 65 ? 'medium' : 'hard',
      rationale: 'Your selection, at the difficulty your history justifies.',
      coldStart: topics.length === 0,
    }
  }
  return {
    origin: 'recommended',
    topics: insights.recommendation.topics,
    targetDifficulty: insights.recommendation.targetDifficulty,
    rationale: insights.recommendation.rationale,
    coldStart: insights.recommendation.coldStart,
  }
}

/** Start a block-adaptive practice session for the authenticated candidate. */
export async function startAdaptiveSession(
  identity: CbtIdentity,
  input: StartSessionInput = {},
): Promise<AdaptivePracticeSessionState> {
  const focus = normalizeFocus(input.focus)
  const size = clampSize(input.size)
  const insights = await getAdaptiveInsights(identity, new Date())
  const snapshot = focusSnapshotFor(focus, insights, input.topicKeys)

  const plan = planBlocks(size, snapshot.targetDifficulty)
  const blocks: StoredBlock[] = plan.map((entry) => ({
    index: entry.index,
    count: entry.count,
    difficulty: entry.difficulty,
    questionIds: [],
    retryIds: [],
    servedAt: null,
    rationale: `Planned at ${entry.difficulty} difficulty`,
  }))

  const exclude = await recentlyServedIds(identity.userId)
  const missed = await missedQuestionIds(identity.userId)
  const first = await selectBlockQuestions({
    topicLabels: snapshot.topics.map((topic) => topic.topicName),
    difficulty: snapshot.targetDifficulty,
    exclude,
    missed,
    count: plan[0].count,
    seed: `start:${identity.userId}:${Date.now()}`,
    family: input.family ?? null,
  })
  if (first.length === 0) {
    throw new CbtAttemptError(
      409,
      'PRACTICE_POOL_EMPTY',
      'No published questions are available for practice right now',
    )
  }

  blocks[0] = {
    ...blocks[0],
    questionIds: first.map((row) => row.id),
    retryIds: first.filter((row) => missed.has(row.id)).map((row) => row.id),
    servedAt: new Date().toISOString(),
    rationale: `Opening block at ${snapshot.targetDifficulty} difficulty`,
  }

  const row = await db.practiceSession.create({
    data: {
      userId: identity.userId,
      status: 'active',
      origin: focus,
      family: input.family ?? null,
      focusJson: JSON.stringify(snapshot),
      setJson: JSON.stringify(blocks),
      resultsJson: '[]',
      itemCount: plan.reduce((total, entry) => total + entry.count, 0),
    },
  })

  return buildState(row, first.map((item) => toItemPayload(item, missed.has(item.id))))
}

/** Re-read a session (resume): ownership check + current-block rehydration. */
export async function getAdaptivePracticeSession(
  sessionId: string,
  identity: CbtIdentity,
): Promise<AdaptivePracticeSessionState> {
  const row = await loadSessionRow(sessionId, identity.userId)
  const items =
    row.status === 'active'
      ? await itemsForBlocks(
          identity.userId,
          parseBlocks(row),
          new Set(parseResults(row).map((record) => record.questionId)),
        )
      : []
  return buildState(
    {
      id: row.id,
      status: row.status,
      origin: row.origin,
      family: row.family,
      focusJson: row.focusJson,
      setJson: row.setJson,
      resultsJson: row.resultsJson,
      itemCount: row.itemCount,
      answeredCount: row.answeredCount,
      startedAt: row.startedAt,
    },
    items,
  )
}

/** Commit one answer and receive immediate formative feedback. */
export async function answerPracticeItem(
  sessionId: string,
  identity: CbtIdentity,
  input: {
    questionId: string
    response: PracticeResponse
    timeSpentSec?: number
  },
): Promise<{ session: AdaptivePracticeSessionState; feedback: AdaptiveAnswerFeedback }> {
  const row = await loadSessionRow(sessionId, identity.userId)
  if (row.status !== 'active') {
    throw new CbtAttemptError(
      409,
      'PRACTICE_SESSION_CLOSED',
      'This practice session is no longer active',
    )
  }
  const blocks = parseBlocks(row)
  const results = parseResults(row)
  const servedIds = new Set(
    blocks.flatMap((block) => (block.questionIds.length > 0 ? block.questionIds : [])),
  )
  if (!servedIds.has(input.questionId)) {
    throw new CbtAttemptError(
      404,
      'PRACTICE_QUESTION_NOT_IN_SET',
      'That question is not part of this practice session',
    )
  }
  if (results.some((record) => record.questionId === input.questionId)) {
    throw new CbtAttemptError(
      409,
      'PRACTICE_ALREADY_ANSWERED',
      'That question was already answered in this session',
    )
  }

  const question = await db.question.findUnique({
    where: { id: input.questionId },
    include: {
      topic: { select: { name: true, unit: { select: { name: true } } } },
      bank: { select: { family: true } },
    },
  })
  if (!question || question.status !== 'published') {
    throw new CbtAttemptError(
      404,
      'PRACTICE_QUESTION_UNAVAILABLE',
      'That question is no longer published',
    )
  }

  const grade = gradePracticeItem(question, input.response)
  const topic = topicNameOf(question)
  const block = [...blocks]
    .reverse()
    .find((entry) => entry.questionIds.includes(input.questionId))
  const record: StoredResult = {
    questionId: question.id,
    topicKey: topic.topicKey,
    topicName: topic.topicName,
    family:
      (question as unknown as { bank?: { family: string | null } | null }).bank
        ?.family ??
      (question.bankId ? null : question.examName?.toUpperCase().includes('GATE') ? 'GATE' : 'UGC_NET'),
    unitName: topic.unitName,
    syllabusUnit: topic.syllabusUnit,
    difficulty: question.difficulty,
    responseType: question.responseType,
    outcome: grade.outcome,
    timeSpentSec: Math.max(0, Math.min(3600, Math.round(input.timeSpentSec ?? 0))),
    answeredAt: new Date().toISOString(),
    marksAwarded: grade.marksAwarded,
    retry: block ? block.retryIds.includes(question.id) : false,
  }
  results.push(record)

  const updated = await db.practiceSession.update({
    where: { id: sessionId },
    data: {
      resultsJson: JSON.stringify(results),
      answeredCount: { increment: 1 },
      correctCount: grade.outcome === 'correct' ? { increment: 1 } : undefined,
      lastSavedAt: new Date(),
    },
  })

  // Legacy practice integration: the classic practice view's "revision" mode
  // re-serves previously missed questions, so every adaptive answer is
  // mirrored into the shared Attempt history.
  await db.attempt.create({
    data: {
      userId: identity.userId,
      questionId: question.id,
      selectedAnswer:
        question.responseType === 'multiple'
          ? (input.response.selectedOptionIds ?? []).slice().sort().join(',')
          : question.responseType === 'numeric'
            ? String(input.response.numericValue ?? '')
            : (input.response.selectedOptionId ?? ''),
      isCorrect: grade.outcome === 'correct',
      timeSpentSec: record.timeSpentSec,
      mode: 'practice',
    },
  })

  const state = buildState(
    {
      id: updated.id,
      status: updated.status,
      origin: updated.origin,
      family: updated.family,
      focusJson: updated.focusJson,
      setJson: updated.setJson,
      resultsJson: updated.resultsJson,
      itemCount: updated.itemCount,
      answeredCount: updated.answeredCount,
      startedAt: updated.startedAt,
    },
    [],
  )
  const items = await itemsForBlocks(
    identity.userId,
    parseBlocks(updated),
    new Set(results.map((record) => record.questionId)),
  )
  return {
    session: buildState(
      {
        id: updated.id,
        status: updated.status,
        origin: updated.origin,
        family: updated.family,
        focusJson: updated.focusJson,
        setJson: updated.setJson,
        resultsJson: updated.resultsJson,
        itemCount: updated.itemCount,
        answeredCount: updated.answeredCount,
        startedAt: updated.startedAt,
      },
      state.currentBlock ? items : [],
    ),
    feedback: {
      questionId: question.id,
      outcome: grade.outcome,
      correctAnswerDisplay: grade.correctAnswerDisplay,
      editorialExplanation: question.explanation,
      marksAwarded: grade.marksAwarded,
      note: 'Practice feedback only — official examination marking is never affected.',
    },
  }
}

/** Serve the next block, its difficulty re-targeted from the last block. */
export async function serveNextBlock(
  sessionId: string,
  identity: CbtIdentity,
): Promise<AdaptivePracticeSessionState> {
  const row = await loadSessionRow(sessionId, identity.userId)
  if (row.status !== 'active') {
    throw new CbtAttemptError(
      409,
      'PRACTICE_SESSION_CLOSED',
      'This practice session is no longer active',
    )
  }
  const blocks = parseBlocks(row)
  const results = parseResults(row)
  const answeredIds = new Set(results.map((record) => record.questionId))
  const served = blocks.filter((block) => block.questionIds.length > 0)
  const current = served[served.length - 1]
  if (!current || current.questionIds.some((id) => !answeredIds.has(id))) {
    throw new CbtAttemptError(
      409,
      'PRACTICE_BLOCK_INCOMPLETE',
      'Answer the current block before requesting the next one',
    )
  }
  const nextIndex = current.index + 1
  const next = blocks.find((block) => block.index === nextIndex)
  if (!next) {
    throw new CbtAttemptError(
      409,
      'PRACTICE_NO_MORE_BLOCKS',
      'Every block of this session has been served — finish the session for your summary',
    )
  }

  const accuracy = blockAccuracy(results, current)
  const difficulty = adaptDifficulty(accuracy, current.difficulty)
  const exclude = new Set([...blocks.flatMap((block) => block.questionIds)])
  const missed = await missedQuestionIds(identity.userId)
  const picked = await selectBlockQuestions({
    topicLabels: parseFocus(row)?.topics.map((topic) => topic.topicName) ?? [],
    difficulty,
    exclude,
    missed,
    count: next.count,
    seed: `next:${sessionId}:${nextIndex}`,
    family: row.family,
  })
  if (picked.length === 0) {
    throw new CbtAttemptError(
      409,
      'PRACTICE_POOL_EXHAUSTED',
      'No further published questions match this practice set — finish the session for your summary',
    )
  }

  const rationale =
    accuracy == null
      ? `Block served at ${difficulty} difficulty`
      : `Adapted from the last block's ${Math.round(accuracy)}% accuracy`
  blocks[nextIndex] = {
    ...next,
    difficulty,
    questionIds: picked.map((item) => item.id),
    retryIds: picked.filter((item) => missed.has(item.id)).map((item) => item.id),
    servedAt: new Date().toISOString(),
    rationale,
  }

  const updated = await db.practiceSession.update({
    where: { id: sessionId },
    data: { setJson: JSON.stringify(blocks), lastSavedAt: new Date() },
  })
  return buildState(
    {
      id: updated.id,
      status: updated.status,
      origin: updated.origin,
      family: updated.family,
      focusJson: updated.focusJson,
      setJson: updated.setJson,
      resultsJson: updated.resultsJson,
      itemCount: updated.itemCount,
      answeredCount: updated.answeredCount,
      startedAt: updated.startedAt,
    },
    picked.map((item) => toItemPayload(item, missed.has(item.id))),
  )
}

/** Finish (or abandon) a session; apply the spaced-revision updates. */
export async function finishAdaptiveSession(
  sessionId: string,
  identity: CbtIdentity,
  input: { abandon?: boolean } = {},
): Promise<{ session: AdaptivePracticeSessionState; summary: AdaptiveSessionSummary }> {
  const row = await loadSessionRow(sessionId, identity.userId)
  if (row.status !== 'active') {
    throw new CbtAttemptError(
      409,
      'PRACTICE_SESSION_CLOSED',
      'This practice session is already finished',
    )
  }
  const abandon = input.abandon === true
  const blocks = parseBlocks(row)
  const results = parseResults(row)
  const answered = results.length
  const correct = results.filter((record) => record.outcome === 'correct').length
  const partial = results.filter((record) => record.outcome === 'partial').length
  const incorrect = answered - correct - partial
  const accuracy =
    answered > 0 ? round1(((correct + partial * 0.5) / answered) * 100) : 0
  const durationSec = Math.max(
    1,
    results.reduce((total, record) => total + record.timeSpentSec, 0),
  )

  const perTopic: AdaptiveSessionSummary['perTopic'] = []
  if (!abandon && answered > 0) {
    const byTopic = new Map<string, StoredResult[]>()
    for (const record of results) {
      const bucket = byTopic.get(record.topicKey) ?? []
      bucket.push(record)
      byTopic.set(record.topicKey, bucket)
    }
    const now = new Date()
    for (const [topicKey, records] of byTopic) {
      const topicCorrect = records.filter((record) => record.outcome === 'correct').length
      const qualitySum = records.reduce(
        (total, record) =>
          total + reviewQualityForOutcome(record.outcome, record.timeSpentSec),
        0,
      )
      const quality = Math.max(
        0,
        Math.min(5, Math.round(qualitySum / records.length)),
      )
      const scheduleRow = await db.revisionSchedule.upsert({
        where: { userId_topicKey: { userId: identity.userId, topicKey } },
        update: {},
        create: {
          userId: identity.userId,
          topicKey,
          topicName: records[0].topicName,
          family: records[0].family,
          easiness: 2.5,
          intervalDays: 0,
          repetitions: 0,
          dueAt: now,
        },
      })
      const updatedSm2 = applySm2(
        {
          easiness: scheduleRow.easiness,
          intervalDays: scheduleRow.intervalDays,
          repetitions: scheduleRow.repetitions,
        },
        quality as 0 | 1 | 2 | 3 | 4 | 5,
        now,
      )
      await db.revisionSchedule.update({
        where: { id: scheduleRow.id },
        data: {
          easiness: updatedSm2.easiness,
          intervalDays: updatedSm2.intervalDays,
          repetitions: updatedSm2.repetitions,
          dueAt: updatedSm2.dueAt,
          lastReviewedAt: now,
          reviewCount: { increment: 1 },
          topicName: records[0].topicName,
        },
      })
      perTopic.push({
        topicKey,
        topicName: records[0].topicName,
        answered: records.length,
        correct: topicCorrect,
        accuracy: round1((topicCorrect / records.length) * 100),
        reviewQuality: quality,
        nextDueAt: updatedSm2.dueAt.toISOString(),
        intervalDays: updatedSm2.intervalDays,
      })
    }
  }

  const difficultyWalk = parseBlocks(row)
    .filter((block) => block.questionIds.length > 0)
    .map((block) => ({
      blockIndex: block.index,
      difficulty: block.difficulty,
      accuracy: round1(blockAccuracy(results, block) ?? 0),
    }))

  const summary: AdaptiveSessionSummary = {
    sessionId,
    answeredCount: answered,
    correctCount: correct,
    partialCount: partial,
    incorrectCount: incorrect,
    accuracy,
    durationSec,
    perTopic,
    difficultyWalk,
  }

  const updated = await db.practiceSession.update({
    where: { id: sessionId },
    data: {
      status: abandon ? 'abandoned' : 'completed',
      completedAt: new Date(),
      durationSec,
      summaryJson: JSON.stringify(summary),
      lastSavedAt: new Date(),
    },
  })

  if (!abandon && answered > 0 && perTopic.length > 0) {
    const primary = perTopic.slice().sort((a, b) => b.answered - a.answered)[0]
    await db.studySession.create({
      data: {
        userId: identity.userId,
        durationMin: Math.max(1, Math.round(durationSec / 60)),
        topic: primary.topicName,
        activity: 'practice',
      },
    })
  }

  return {
    session: buildState(
      {
        id: updated.id,
        status: updated.status,
        origin: updated.origin,
        family: updated.family,
        focusJson: updated.focusJson,
        setJson: updated.setJson,
        resultsJson: updated.resultsJson,
        itemCount: updated.itemCount,
        answeredCount: updated.answeredCount,
        startedAt: updated.startedAt,
      },
      [],
    ),
    summary,
  }
}

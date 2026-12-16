/**
 * Adaptive practice engine end-to-end verification (Prompt 25).
 *
 * Run: bun scripts/verify-adaptive-practice.ts   (requires DATABASE_URL)
 *
 * Builds a self-contained fixture world (subject -> unit -> topics, a
 * UGC_NET bank, 23 published questions including MSQ / NAT / PYQ rows and a
 * legacy attempt history) and walks the full engine against the real
 * database, pinning the prompt's completion criteria:
 *
 *   - weak-topic identification and conceptual gap detection from history;
 *   - the recommended next session targets the diagnosed topic at `easy`;
 *   - block-adaptive sessions: block 1 opens easy, block 2 steps up after a
 *     >=70% block; previously-missed questions are re-served first;
 *   - MSQ partial credit and NAT tolerance through the real answer flow;
 *   - finishing applies the SM-2 spaced-revision schedule and writes the
 *     planner-visible StudySession row;
 *   - practice NEVER touches ExamAttempt rows or the Question bank content
 *     (snapshot equality before/after);
 *   - AI-assisted explanations are labelled, quote the verified key verbatim,
 *     copy PYQ provenance without inventing it, and a candidate flag files a
 *     QuestionDefectReport for the human review queue and withholds the
 *     explanation;
 *   - ownership: another candidate cannot read this user's session;
 *   - integration without a separate identity system: adaptive answers are
 *     mirrored into the legacy Attempt history the classic practice view
 *     reads.
 *
 * Every fixture row is removed at the end.
 */

import { db } from '../src/lib/db'
import { CbtAttemptError } from '../src/lib/cbt/attempt'
import type { CbtIdentity } from '../src/lib/cbt/candidate'
import {
  getAdaptiveInsights,
} from '../src/lib/cbt/adaptive/insights'
import {
  answerPracticeItem,
  finishAdaptiveSession,
  getAdaptivePracticeSession,
  serveNextBlock,
  startAdaptiveSession,
} from '../src/lib/cbt/adaptive/session'
import {
  flagAiExplanation,
  getOrCreateAiExplanation,
} from '../src/lib/cbt/adaptive/ai-explanation'

const USER_A = 'verify-adaptive-a'
const USER_B = 'verify-adaptive-b'
const CODE_PREFIX = 'VERIFY-ADAPT'
const BANK_CODE = 'verify-adaptive-bank'
const SLUG_ROOT = 'verify-adaptive'

const IDENTITY_A: CbtIdentity = {
  userId: USER_A,
  candidate: { name: 'Adaptive Candidate A', id: 'VERIFY-ADAPT-A' },
}
const IDENTITY_B: CbtIdentity = {
  userId: USER_B,
  candidate: { name: 'Adaptive Candidate B', id: 'VERIFY-ADAPT-B' },
}

const TOPIC_ALPHA = 'Verify Adaptive Alpha'
const TOPIC_BETA = 'Verify Adaptive Beta'
const TOPIC_GAMMA = 'Verify Adaptive Gamma'

let failures = 0
let checks = 0

function check(condition: unknown, label: string): void {
  checks += 1
  if (condition) {
    console.log(`  ok    ${label}`)
  } else {
    failures += 1
    console.error(`  FAIL  ${label}`)
  }
}

function close(left: number, right: number, label: string): void {
  check(Math.abs(left - right) < 0.21, `${label} (${left} ≈ ${right})`)
}

interface FixtureIds {
  subjectId: string
  unitId: string
  topicIds: Record<string, string>
  bankId: string
  questionIds: Record<string, string>
}

const fixture: FixtureIds = {
  subjectId: '',
  unitId: '',
  topicIds: {},
  questionIds: {},
}

interface QuestionSnapshot {
  id: string
  questionText: string
  correctAnswer: string
  correctOptions: string | null
  explanation: string
  revision: number
  status: string
  difficulty: string
}

let snapshotBefore: QuestionSnapshot[] = []

async function cleanup(): Promise<void> {
  await db.aiExplanation.deleteMany({
    where: { question: { questionCode: { startsWith: CODE_PREFIX } } },
  })
  await db.questionDefectReport.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.practiceSession.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.revisionSchedule.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.attempt.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.studySession.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.examAttempt.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
  await db.question.deleteMany({ where: { questionCode: { startsWith: CODE_PREFIX } } })
  await db.questionBank.deleteMany({ where: { code: BANK_CODE } })
  await db.topic.deleteMany({ where: { slug: { startsWith: SLUG_ROOT } } })
  await db.unit.deleteMany({ where: { slug: SLUG_ROOT } })
  await db.subject.deleteMany({ where: { slug: SLUG_ROOT } })
}

function singleQuestion(overrides: Record<string, unknown>) {
  return {
    questionText: 'Verify adaptive fixture question text.',
    optionA: 'Alpha option',
    optionB: 'Beta option',
    optionC: 'Gamma option',
    optionD: 'Delta option',
    correctAnswer: 'A',
    explanation: 'The verified editorial explanation for this fixture question.',
    difficulty: 'easy',
    responseType: 'single',
    presentationType: 'text',
    marks: 2,
    paper: 'II',
    sourceType: 'practice',
    status: 'published',
    verified: true,
    verifiedAt: new Date(),
    examName: 'UGC NET',
    isCurrentSyllabus: true,
    syllabusVersion: '2026',
    ...overrides,
  }
}

async function buildFixtures(): Promise<void> {
  const subject = await db.subject.create({
    data: {
      slug: SLUG_ROOT,
      code: 'VADP',
      name: 'Verify Adaptive Subject',
      paper: 'II',
      description: 'Temporary verification fixture',
    },
  })
  fixture.subjectId = subject.id

  const unit = await db.unit.create({
    data: {
      slug: SLUG_ROOT,
      subjectId: subject.id,
      name: 'Verify Adaptive Unit',
      number: 1,
      description: 'Temporary verification fixture',
    },
  })
  fixture.unitId = unit.id

  for (const name of [TOPIC_ALPHA, TOPIC_BETA, TOPIC_GAMMA]) {
    const topic = await db.topic.create({
      data: {
        unitId: unit.id,
        slug: `${SLUG_ROOT}-${name.split(' ').pop()?.toLowerCase()}`,
        name,
      },
    })
    fixture.topicIds[name] = topic.id
  }

  const bank = await db.questionBank.create({
    data: {
      code: BANK_CODE,
      name: 'Verify Adaptive Bank',
      family: 'UGC_NET',
      description: 'Temporary verification fixture',
      status: 'active',
      sourceType: 'original',
    },
  })
  fixture.bankId = bank.id

  let index = 0
  const create = async (key: string, topicName: string, data: Record<string, unknown>) => {
    index += 1
    const question = await db.question.create({
      data: singleQuestion({
        ...data,
        topicId: fixture.topicIds[topicName],
        bankId: fixture.bankId,
        questionCode: `${CODE_PREFIX}-${String(index).padStart(2, '0')}`,
        fingerprint: `${CODE_PREFIX}-${String(index).padStart(2, '0')}`,
      }),
    })
    fixture.questionIds[key] = question.id
    return question
  }

  // Alpha: 8 easy + 6 medium singles, verified key always A.
  for (let i = 1; i <= 8; i += 1) {
    await create(`alpha-easy-${i}`, TOPIC_ALPHA, { difficulty: 'easy' })
  }
  for (let i = 1; i <= 6; i += 1) {
    await create(`alpha-medium-${i}`, TOPIC_ALPHA, { difficulty: 'medium' })
  }

  // Beta: 2 easy singles the candidate answered correctly.
  await create('beta-easy-1', TOPIC_BETA, { difficulty: 'easy' })
  await create('beta-easy-2', TOPIC_BETA, { difficulty: 'easy' })

  // Gamma: 7 easy questions — 4 singles, 1 PYQ single, 1 MSQ, 1 NAT.
  await create('gamma-single-1', TOPIC_GAMMA, { difficulty: 'easy' })
  await create('gamma-single-2', TOPIC_GAMMA, { difficulty: 'easy' })
  await create('gamma-single-3', TOPIC_GAMMA, { difficulty: 'easy' })
  await create('gamma-single-4', TOPIC_GAMMA, { difficulty: 'easy' })
  await create('gamma-pyq', TOPIC_GAMMA, {
    difficulty: 'easy',
    sourceType: 'official_pyq',
    isPYQ: true,
    pyqYear: 2023,
    pyqSession: 'June',
    pyqShift: 'Shift 1',
    pyqQuestionNumber: 14,
    source: 'Verify fixture official paper',
    answerKeyRef: 'VERIFY-KEY-2023',
  })
  await create('gamma-msq', TOPIC_GAMMA, {
    difficulty: 'easy',
    responseType: 'multiple',
    correctAnswer: 'A,C',
    correctOptions: JSON.stringify(['A', 'C']),
  })
  await create('gamma-nat', TOPIC_GAMMA, {
    difficulty: 'easy',
    responseType: 'numeric',
    correctAnswer: '6',
    correctOptions: null,
    numericAnswer: 6,
    numericTolerance: 0,
    numericToleranceMode: 'absolute',
    numericPrecision: 0,
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
  })

  // Legacy attempt history, newest first when read createdAt-desc:
  // alpha wrongs are the NEWEST rows, gamma wrongs the oldest.
  await db.attempt.create({
    data: { userId: USER_A, questionId: fixture.questionIds['gamma-msq'], selectedAnswer: 'A', isCorrect: false, timeSpentSec: 15, mode: 'practice' },
  })
  await db.attempt.create({
    data: { userId: USER_A, questionId: fixture.questionIds['gamma-nat'], selectedAnswer: '99', isCorrect: false, timeSpentSec: 15, mode: 'practice' },
  })
  await db.attempt.create({
    data: { userId: USER_A, questionId: fixture.questionIds['beta-easy-1'], selectedAnswer: 'A', isCorrect: true, timeSpentSec: 30, mode: 'practice' },
  })
  await db.attempt.create({
    data: { userId: USER_A, questionId: fixture.questionIds['beta-easy-2'], selectedAnswer: 'A', isCorrect: true, timeSpentSec: 30, mode: 'practice' },
  })
  await db.attempt.create({
    data: { userId: USER_A, questionId: fixture.questionIds['alpha-easy-1'], selectedAnswer: 'D', isCorrect: false, timeSpentSec: 20, mode: 'practice' },
  })
  await db.attempt.create({
    data: { userId: USER_A, questionId: fixture.questionIds['alpha-easy-2'], selectedAnswer: 'D', isCorrect: false, timeSpentSec: 20, mode: 'practice' },
  })
  await db.attempt.create({
    data: { userId: USER_A, questionId: fixture.questionIds['alpha-easy-3'], selectedAnswer: 'D', isCorrect: false, timeSpentSec: 20, mode: 'practice' },
  })

  const rows = await db.question.findMany({
    where: { questionCode: { startsWith: CODE_PREFIX } },
    orderBy: { questionCode: 'asc' },
    select: {
      id: true,
      questionText: true,
      correctAnswer: true,
      correctOptions: true,
      explanation: true,
      revision: true,
      status: true,
      difficulty: true,
    },
  })
  snapshotBefore = rows
}

async function snapshotUnchanged(label: string): Promise<void> {
  const rows = await db.question.findMany({
    where: { questionCode: { startsWith: CODE_PREFIX } },
    orderBy: { questionCode: 'asc' },
    select: {
      id: true,
      questionText: true,
      correctAnswer: true,
      correctOptions: true,
      explanation: true,
      revision: true,
      status: true,
      difficulty: true,
    },
  })
  const before = JSON.stringify(snapshotBefore)
  const after = JSON.stringify(rows)
  check(before === after, `${label}: fixture questions untouched (immutable bank content)`)
}

async function answerAll(
  sessionId: string,
  identity: CbtIdentity,
  items: Array<{ questionId: string; responseType: string }>,
  responses: Array<{ selectedOptionId?: string; selectedOptionIds?: string[]; numericValue?: string | number }>,
  timeSpentSec: number[],
): Promise<void> {
  for (let i = 0; i < items.length; i += 1) {
    await answerPracticeItem(sessionId, identity, {
      questionId: items[i].questionId,
      response: responses[i],
      timeSpentSec: timeSpentSec[i],
    })
  }
}

async function main(): Promise<void> {
  console.log('[adaptive] building fixture world')
  await buildFixtures()

  console.log('[adaptive] cold insights')
  const emptyInsights = await getAdaptiveInsights(IDENTITY_B)
  check(emptyInsights.recommendation.coldStart, 'empty account gets the cold-start recommendation')
  check(emptyInsights.proficiency.length === 0, 'empty account has no proficiency rows')

  console.log('[adaptive] history-driven insights')
  const insights = await getAdaptiveInsights(IDENTITY_A)
  const alphaKey = TOPIC_ALPHA.toLowerCase()
  const gammaKey = TOPIC_GAMMA.toLowerCase()
  check(
    insights.weakTopics.some((topic) => topic.topicKey === alphaKey),
    'weak-topic identification: alpha flagged weak',
  )
  check(
    insights.weakTopics.some((topic) => topic.topicKey === gammaKey),
    'weak-topic identification: gamma flagged weak',
  )
  check(
    !insights.weakTopics.some((topic) => topic.topicKey === TOPIC_BETA.toLowerCase()),
    'strong topic (beta) is not flagged weak',
  )
  check(
    insights.gaps.some(
      (gap) => gap.kind === 'low-accuracy' && gap.topicKey === alphaKey && gap.severity === 3,
    ),
    'conceptual gap detection: severe low-accuracy gap on alpha',
  )
  check(
    insights.recommendation.topics[0]?.topicKey === alphaKey,
    'recommendation leads with the diagnosed topic',
  )
  check(
    insights.recommendation.targetDifficulty === 'easy',
    'recommendation targets easy difficulty for a <40% topic',
  )
  check(insights.recommendation.coldStart === false, 'recommendation is personalized, not cold start')
  check(
    insights.safeguards.practiceNote.length > 20 && insights.safeguards.explanationNote.length > 20,
    'safeguard notes are present in the payload',
  )
  const alphaBefore = insights.proficiency.find((topic) => topic.topicKey === alphaKey)
  const alphaProficiencyBefore = alphaBefore?.proficiency ?? 0

  const examAttemptsBefore = await db.examAttempt.count({ where: { userId: USER_A } })
  check(examAttemptsBefore === 0, 'no official examination attempts exist for this candidate')

  console.log('[adaptive] block 1 (opening, at easy difficulty)')
  const start = await startAdaptiveSession(IDENTITY_A, { focus: 'recommended', size: 6 })
  const session1 = start.sessionId
  check(start.status === 'active', 'session starts active')
  check(start.blocks.length === 2, 'size 6 plans two blocks')
  check(start.blocks[0]?.served === true, 'block 1 is served at start')
  check(start.items.length === 3, 'block 1 serves 3 items')
  check(
    start.items.every(
      (item) => item.topicName === TOPIC_ALPHA || item.topicName === TOPIC_GAMMA,
    ),
    'block 1 items come from the recommended topics only',
  )
  check(
    start.items.some((item) => item.retry),
    'previously-missed questions are re-served first (retry bias)',
  )
  check(
    start.items.every((item) => item.difficulty === 'easy'),
    'block 1 opens at the recommended easy difficulty',
  )
  const block1Items = start.items.map((item) => ({
    questionId: item.questionId,
    responseType: item.responseType,
  }))
  const block1Responses = start.items.map((item) =>
    item.responseType === 'multiple'
      ? { selectedOptionIds: ['A'] }
      : item.responseType === 'numeric'
        ? { numericValue: '6' }
        : { selectedOptionId: 'A' },
  )
  const block1Feedback = []
  for (let i = 0; i < block1Items.length; i += 1) {
    const result = await answerPracticeItem(session1, IDENTITY_A, {
      questionId: block1Items[i].questionId,
      response: block1Responses[i],
      timeSpentSec: i === 0 ? 50 : 30,
    })
    block1Feedback.push(result.feedback)
  }
  check(
    block1Feedback.filter((feedback) => feedback.outcome === 'correct').length === 2,
    'block 1: two fully correct answers (single + NAT 6 within tolerance)',
  )
  check(
    block1Feedback.some((feedback) => feedback.outcome === 'partial'),
    'block 1: MSQ subset earns partial credit (GATE partial logic)',
  )
  check(
    block1Feedback.some((feedback) => feedback.correctAnswerDisplay.includes('Option A')),
    'feedback reveals the verified key only after answering',
  )
  check(
    block1Feedback.every((feedback) => feedback.editorialExplanation.length > 10),
    'feedback carries the editorial explanation',
  )
  const afterBlock1 = await getAdaptivePracticeSession(session1, IDENTITY_A)
  check(afterBlock1.items.length === 0, 'answered items are removed from the served list')

  const legacyMirrored = await db.attempt.count({
    where: { userId: USER_A, mode: 'practice' },
  })
  check(legacyMirrored === 10, 'adaptive answers mirror into the legacy practice history (7 + 3)')

  console.log('[adaptive] block 2 (adaptive step up)')
  const block2 = await serveNextBlock(session1, IDENTITY_A)
  check(block2.currentBlock?.index === 1, 'block 2 becomes current')
  check(block2.currentBlock?.difficulty === 'medium', 'accuracy >=70% steps the difficulty up to medium')
  check(block2.items.length === 3, 'block 2 serves 3 items')
  check(
    block2.items.every((item) => item.difficulty === 'medium'),
    'block 2 items are medium questions',
  )
  check(
    block2.items.every((item) => item.topicName === TOPIC_ALPHA),
    'block 2 stays on the weakest topic (alpha medium pool)',
  )
  const block2Items = block2.items.map((item) => ({
    questionId: item.questionId,
    responseType: item.responseType,
  }))
  await answerAll(
    session1,
    IDENTITY_A,
    block2Items,
    block2Items.map(() => ({ selectedOptionId: 'A' })),
    [30, 30, 30],
  )
  check(
    (await db.examAttempt.count({ where: { userId: USER_A } })) === examAttemptsBefore,
    'official ExamAttempt rows are never created by practice',
  )

  console.log('[adaptive] finish, spaced revision and planner integration')
  const finish1 = await finishAdaptiveSession(session1, IDENTITY_A, {})
  const summary1 = finish1.summary
  check(finish1.session.status === 'completed', 'session completes')
  check(summary1.answeredCount === 6, 'summary counts every answered item')
  check(summary1.correctCount === 5, 'summary counts correct answers (MSQ is partial)')
  check(summary1.partialCount === 1, 'summary counts the partial MSQ')
  close(summary1.accuracy, 91.7, 'summary accuracy includes partial credit')
  check(
    summary1.difficultyWalk[0]?.difficulty === 'easy' &&
      summary1.difficultyWalk[1]?.difficulty === 'medium',
    'difficulty walk records the adaptive step',
  )
  check(
    summary1.perTopic.some((topic) => topic.topicKey === alphaKey),
    'summary has an alpha topic entry',
  )
  check(
    summary1.perTopic.some((topic) => topic.topicKey === gammaKey),
    'summary has a gamma topic entry',
  )
  const alphaSchedule = await db.revisionSchedule.findUnique({
    where: { userId_topicKey: { userId: USER_A, topicKey: alphaKey } },
  })
  check(alphaSchedule != null, 'spaced revision row created for alpha')
  check(alphaSchedule?.repetitions === 1, 'alpha review ladder starts at repetition 1')
  check(alphaSchedule?.intervalDays === 1, 'alpha first interval is 1 day')
  check(alphaSchedule?.lastReviewedAt != null, 'alpha lastReviewedAt set')
  check(alphaSchedule?.reviewCount === 1, 'alpha reviewCount is 1')
  const gammaSchedule1 = await db.revisionSchedule.findUnique({
    where: { userId_topicKey: { userId: USER_A, topicKey: gammaKey } },
  })
  check(gammaSchedule1 != null, 'spaced revision row created for gamma')
  check(
    (await db.studySession.count({ where: { userId: USER_A, activity: 'practice' } })) === 1,
    'planner StudySession row written (no separate identity system)',
  )

  console.log('[adaptive] insights reflect the completed session')
  const insights2 = await getAdaptiveInsights(IDENTITY_A)
  const alphaAfter = insights2.proficiency.find((topic) => topic.topicKey === alphaKey)
  check(
    (alphaAfter?.proficiency ?? 0) > alphaProficiencyBefore,
    'alpha proficiency improved after correct re-answers',
  )
  check(
    insights2.schedule.some(
      (entry) => entry.topicKey === alphaKey && entry.status === 'upcoming',
    ),
    'alpha revision scheduled for the future',
  )
  check(insights2.trend.length === 1, 'practice trend has one point')
  close(insights2.trend[0]?.accuracy ?? 0, 91.7, 'trend accuracy matches the summary')

  console.log('[adaptive] ownership')
  let denied = false
  try {
    await getAdaptivePracticeSession(session1, IDENTITY_B)
  } catch (error) {
    denied = error instanceof CbtAttemptError && error.code === 'PRACTICE_SESSION_NOT_FOUND'
  }
  check(denied, "another candidate cannot read this user's session")

  console.log('[adaptive] manual focus session')
  const manual = await startAdaptiveSession(IDENTITY_A, {
    focus: 'manual',
    topicKeys: [gammaKey],
    size: 4,
  })
  check(
    manual.focus.topics[0]?.topicName === TOPIC_GAMMA,
    'manual focus honours the hand-picked topic',
  )
  check(manual.items.length === 2, 'manual session serves its first block')
  check(
    manual.items.every((item) => item.topicName === TOPIC_GAMMA),
    'manual session items come from the picked topic',
  )
  await answerAll(
    manual.sessionId,
    IDENTITY_A,
    manual.items.map((item) => ({ questionId: item.questionId, responseType: item.responseType })),
    manual.items.map(() => ({ selectedOptionId: 'A' })),
    [30, 30],
  )
  await finishAdaptiveSession(manual.sessionId, IDENTITY_A, {})
  const gammaSchedule2 = await db.revisionSchedule.findUnique({
    where: { userId_topicKey: { userId: USER_A, topicKey: gammaKey } },
  })
  check(gammaSchedule2?.repetitions === 2, 'second clean review moves gamma to repetition 2')
  check(gammaSchedule2?.intervalDays === 6, 'second review interval is 6 days (SM-2 ladder)')
  check(gammaSchedule2?.reviewCount === 2, 'gamma reviewCount is 2')

  console.log('[adaptive] abandonment writes no schedule updates')
  const abandonStart = await startAdaptiveSession(IDENTITY_A, { focus: 'recommended', size: 4 })
  if (abandonStart.items.length > 0) {
    await answerPracticeItem(abandonStart.sessionId, IDENTITY_A, {
      questionId: abandonStart.items[0].questionId,
      response: { selectedOptionId: 'B' },
      timeSpentSec: 20,
    })
  }
  const abandonResult = await finishAdaptiveSession(abandonStart.sessionId, IDENTITY_A, {
    abandon: true,
  })
  check(abandonResult.session.status === 'abandoned', 'session can be abandoned')
  const gammaSchedule3 = await db.revisionSchedule.findUnique({
    where: { userId_topicKey: { userId: USER_A, topicKey: gammaKey } },
  })
  check(gammaSchedule3?.reviewCount === 2, 'abandonment does not touch the schedule')
  check(
    (await db.studySession.count({ where: { userId: USER_A, activity: 'practice' } })) === 2,
    'abandonment writes no StudySession row',
  )

  console.log('[adaptive] AI-assisted explanations and safeguards')
  const pyqId = fixture.questionIds['gamma-pyq']
  const pyqRowBefore = await db.question.findUnique({ where: { id: pyqId } })
  const explanation = await getOrCreateAiExplanation(pyqId)
  check(explanation.origin === 'template', 'explanation generator is the deterministic template')
  check(explanation.reviewStatus === 'unreviewed', 'new explanation is explicitly unreviewed')
  check(explanation.provenance.isPYQ, 'PYQ provenance is preserved')
  check(
    (explanation.provenance.pyqLabel ?? '').includes('2023'),
    'PYQ year copied verbatim (never invented)',
  )
  check(
    explanation.explanationText.includes(pyqRowBefore?.explanation ?? '###'),
    'explanation quotes the editorial explanation verbatim',
  )
  check(
    explanation.explanationText.includes('Option A'),
    'explanation states the verified key',
  )
  check(explanation.disclaimer.includes('AI-assisted'), 'explanation carries the AI disclaimer')
  const pyqRowAfter = await db.question.findUnique({ where: { id: pyqId } })
  check(
    pyqRowAfter?.correctAnswer === pyqRowBefore?.correctAnswer &&
      pyqRowAfter?.explanation === pyqRowBefore?.explanation &&
      pyqRowAfter?.revision === pyqRowBefore?.revision,
    'safeguard: explanation generation never modifies the question row',
  )
  const cachedRow = await db.aiExplanation.findUnique({ where: { questionId: pyqId } })
  check(cachedRow?.status === 'unreviewed', 'explanation cached with review status')

  await flagAiExplanation(pyqId, USER_A, 'Verifier: questionable answer')
  const flaggedRow = await db.aiExplanation.findUnique({ where: { questionId: pyqId } })
  check(flaggedRow?.status === 'flagged', 'flag flips the cached explanation to flagged')
  const defectReport = await db.questionDefectReport.findFirst({
    where: { userId: USER_A, questionId: pyqId },
  })
  check(defectReport != null, 'flag files a QuestionDefectReport for the human review queue')
  check(defectReport?.category === 'wrong_answer', 'defect report categorised for review')
  let withheld = false
  try {
    await getOrCreateAiExplanation(pyqId)
  } catch (error) {
    withheld = error instanceof CbtAttemptError && error.code === 'AI_EXPLANATION_FLAGGED'
  }
  check(withheld, 'flagged explanation is withheld pending human review')

  console.log('[adaptive] bank immutability across the entire run')
  await snapshotUnchanged('end of run')

  console.log('[adaptive] exam isolation re-check')
  check(
    (await db.examAttempt.count({ where: { userId: USER_A } })) === 0,
    'official examination attempts remain untouched by all practice flows',
  )
}

cleanup()
  .then(() => main())
  .then(async () => {
    await cleanup()
    console.log(
      `\n[adaptive] ${checks - failures}/${checks} checks passed${failures ? `, ${failures} FAILED` : ''}`,
    )
    if (failures > 0) process.exit(1)
  })
  .catch(async (error) => {
    console.error('\n[adaptive] fatal:', error)
    await cleanup().catch(() => {})
    process.exit(1)
  })

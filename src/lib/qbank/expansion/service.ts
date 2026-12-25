/**
 * Expansion pipeline service (Prompt 13 — the controlled content operation).
 *
 * Batch lifecycle: create -> chunked processing -> staged candidates ->
 * expert review -> single-candidate human approval -> the standard audited
 * draft -> review question workflow. There is deliberately NO bulk publish
 * path: `approveCandidate` imports exactly one candidate per call, and
 * publishing still happens through the Prompt-9 review queue.
 *
 * Stage gates per candidate (separate validation stages, in order):
 *   1 generation  2 schema  3 solve (independent)  4 verify (harness)
 *   5 similarity/duplicates -> staged
 *
 * Every state change is written to the ExamAuditEvent trail.
 */

import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { recordExamAudit } from '@/lib/cbt/audit'
import { contentFingerprint } from '@/lib/qbank/fingerprint'
import {
  validateQuestionStructure,
  runExecutableVerification,
  type StructuralQuestionInput,
  type StructureReport,
} from '@/lib/qbank/verification'
import {
  createQuestion,
  type CreateQuestionResult,
} from '@/lib/qbank/question-repo'
import {
  applyWorkflowAction,
  verifyStoredQuestion,
} from '@/lib/qbank/admin-service'
import {
  difficultyForOrdinal,
  findTemplate,
  resolveTopic,
  TEMPLATES,
  type BatchDifficulty,
  type CandidateDifficulty,
  type ExpansionResponseType,
  type TemplateTopic,
} from './templates'
import {
  generateCandidate,
  type CandidatePayload,
  type EngineCandidate,
} from './engines'
import {
  candidateComparisonText,
  classifySimilarity,
  trigramSimilarity,
} from './similarity'
import { hashString } from './rng'

export const EXPANSION_CHUNK_SIZE = 12
export const EXPANSION_MAX_BATCH = 40
const GENERATOR_VERSION = '1'

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

export interface CreateBatchInput {
  examFamily: 'UGC_NET' | 'GATE'
  examName: 'UGC NET' | 'GATE CS & IT' | 'GATE DS & AI'
  profileCode?: string | null
  bankCode: string
  templateId: string
  responseType: ExpansionResponseType
  difficulty: BatchDifficulty
  count: number
  subtopicName?: string | null
  anchorQuestionCode?: string | null
  inspiredByRef?: string | null
  notes?: string | null
}

export class ExpansionError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ExpansionError'
    this.status = status
    this.code = code
  }
}

export interface ExpansionActor {
  userId: string
  email: string
  name?: string
}

interface ResolvedBatchContext {
  templateId: string
  strategy: 'numeric' | 'code' | 'concept' | 'variant'
  baseTemplateId: string
  topic: TemplateTopic
  responseType: ExpansionResponseType
  anchorQuestionCode: string | null
}

async function resolveBatchContext(
  input: CreateBatchInput,
): Promise<ResolvedBatchContext> {
  const template = findTemplate(input.templateId)
  if (!template) {
    throw new ExpansionError(400, 'UNKNOWN_TEMPLATE', `Unknown template ${input.templateId}`)
  }
  const topic = resolveTopic(input.templateId, input.bankCode)
  if (!topic) {
    throw new ExpansionError(
      400,
      'TEMPLATE_BANK_MISMATCH',
      `Template ${input.templateId} does not serve bank ${input.bankCode}`,
    )
  }
  if (!template.responseTypes.includes(input.responseType)) {
    throw new ExpansionError(
      400,
      'UNSUPPORTED_RESPONSE_TYPE',
      `Template ${input.templateId} cannot produce ${input.responseType} questions`,
    )
  }
  if (input.count < template.minCount || input.count > Math.min(template.maxCount, EXPANSION_MAX_BATCH)) {
    throw new ExpansionError(
      400,
      'COUNT_OUT_OF_RANGE',
      `Count must be between ${template.minCount} and ${Math.min(template.maxCount, EXPANSION_MAX_BATCH)} for this template`,
    )
  }

  // Variant strategy: the anchor must exist, be published, and map to a
  // base template that serves the target bank.
  if (input.anchorQuestionCode) {
    const anchor = await db.question.findUnique({
      where: { questionCode: input.anchorQuestionCode },
      select: {
        id: true,
        questionCode: true,
        status: true,
        bankId: true,
        subtopic: true,
        tags: true,
        syllabusUnit: true,
        gateSection: true,
        bank: { select: { code: true } },
      },
    })
    if (!anchor || anchor.status !== 'published') {
      throw new ExpansionError(
        400,
        'ANCHOR_NOT_PUBLISHED',
        'Variant batches require a published anchor question',
      )
    }
    if (anchor.bank?.code !== input.bankCode) {
      throw new ExpansionError(
        400,
        'ANCHOR_BANK_MISMATCH',
        'The anchor question lives in a different bank than the batch target',
      )
    }
    return {
      templateId: input.templateId,
      strategy: 'variant',
      baseTemplateId: input.templateId,
      topic,
      responseType: input.responseType,
      anchorQuestionCode: anchor.questionCode,
    }
  }
  return {
    templateId: input.templateId,
    strategy: template.strategy,
    baseTemplateId: input.templateId,
    topic,
    responseType: input.responseType,
    anchorQuestionCode: null,
  }
}

async function nextBatchCode(): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `GB-${year}-`
  const latest = await db.generationBatch.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: 'desc' },
    select: { code: true },
  })
  const lastSeq = latest ? Number.parseInt(latest.code.slice(prefix.length), 10) || 0 : 0
  return `${prefix}${String(lastSeq + 1).padStart(4, '0')}`
}

// ---------------------------------------------------------------------------
// Batch creation (workflow steps 1-8 recorded, first chunk processed inline)
// ---------------------------------------------------------------------------

export interface CreateBatchResult {
  batch: ExpansionBatchRow
  processed: number
  remaining: number
}

export async function createExpansionBatch(
  input: CreateBatchInput,
  actor: ExpansionActor,
): Promise<CreateBatchResult> {
  const context = await resolveBatchContext(input)
  const code = await nextBatchCode()
  const batch = await db.generationBatch.create({
    data: {
      code,
      examFamily: input.examFamily,
      examName: input.examName,
      profileCode: input.profileCode ?? null,
      bankCode: input.bankCode,
      syllabusUnit: context.topic.syllabusUnit,
      topicName: context.topic.topicName,
      subtopicName: input.subtopicName ?? context.topic.subtopic,
      templateId: context.templateId,
      strategy: context.strategy,
      responseType: context.responseType,
      difficulty: input.difficulty,
      requestedCount: input.count,
      anchorQuestionCode: context.anchorQuestionCode,
      inspiredByRef: input.inspiredByRef?.trim() || null,
      notes: input.notes?.trim() || '',
      requestedById: actor.userId,
      requestedByEmail: actor.email,
      status: 'running',
      stage: 'generation',
    },
  })

  await recordExamAudit({
    actorId: actor.userId,
    actorRole: 'exam_admin',
    action: 'expansion.batch.create',
    entityType: 'GenerationBatch',
    entityId: batch.id,
    payload: {
      code: batch.code,
      templateId: batch.templateId,
      strategy: batch.strategy,
      bankCode: batch.bankCode,
      count: batch.requestedCount,
      difficulty: batch.difficulty,
      responseType: batch.responseType,
    },
  })

  const outcome = await processBatchChunk(batch.id, EXPANSION_CHUNK_SIZE)
  return { batch: outcome.batch, processed: outcome.processed, remaining: outcome.remaining }
}

// ---------------------------------------------------------------------------
// Chunked processing (steps 9-11: schema, verification, similarity)
// ---------------------------------------------------------------------------

export interface ExpansionBatchRow {
  id: string
  code: string
  examFamily: string
  examName: string
  profileCode: string | null
  bankCode: string
  syllabusUnit: string | null
  topicName: string | null
  subtopicName: string | null
  templateId: string
  strategy: string
  responseType: string
  difficulty: string
  requestedCount: number
  generatedCount: number
  approvedCount: number
  rejectedCount: number
  failedCount: number
  status: string
  progress: number
  stage: string
  anchorQuestionCode: string | null
  inspiredByRef: string | null
  notes: string
  requestedByEmail: string
  createdAt: string
}

type BatchRecord = Awaited<ReturnType<typeof db.generationBatch.findUniqueOrThrow>>

function toBatchRow(batch: BatchRecord): ExpansionBatchRow {
  return {
    id: batch.id,
    code: batch.code,
    examFamily: batch.examFamily,
    examName: batch.examName,
    profileCode: batch.profileCode,
    bankCode: batch.bankCode,
    syllabusUnit: batch.syllabusUnit,
    topicName: batch.topicName,
    subtopicName: batch.subtopicName,
    templateId: batch.templateId,
    strategy: batch.strategy,
    responseType: batch.responseType,
    difficulty: batch.difficulty,
    requestedCount: batch.requestedCount,
    generatedCount: batch.generatedCount,
    approvedCount: batch.approvedCount,
    rejectedCount: batch.rejectedCount,
    failedCount: batch.failedCount,
    status: batch.status,
    progress: batch.progress,
    stage: batch.stage,
    anchorQuestionCode: batch.anchorQuestionCode,
    inspiredByRef: batch.inspiredByRef,
    notes: batch.notes,
    requestedByEmail: batch.requestedByEmail,
    createdAt: batch.createdAt.toISOString(),
  }
}

export interface ProcessChunkOutcome {
  batch: ExpansionBatchRow
  processed: number
  remaining: number
}

export async function processBatchChunk(
  batchId: string,
  limit = EXPANSION_CHUNK_SIZE,
): Promise<ProcessChunkOutcome> {
  const batch = await db.generationBatch.findUnique({ where: { id: batchId } })
  if (!batch) throw new ExpansionError(404, 'NOT_FOUND', 'Batch not found')
  if (batch.status === 'cancelled') {
    throw new ExpansionError(409, 'BATCH_CANCELLED', 'This batch was cancelled')
  }
  if (batch.status !== 'running' && batch.status !== 'queued') {
    return { batch: toBatchRow(batch), processed: 0, remaining: 0 }
  }

  const startOrdinal = batch.generatedCount + 1
  const endOrdinal = Math.min(batch.requestedCount, startOrdinal - 1 + Math.max(1, limit))
  const existingStems = await loadComparisonCorpus(batch)
  const siblingTexts = await loadStagedSiblingTexts(batch.id)

  let processed = 0
  let staged = 0
  let failed = 0
  for (let ordinal = startOrdinal; ordinal <= endOrdinal; ordinal += 1) {
    const difficulty = difficultyForOrdinal(
      batch.difficulty as BatchDifficulty,
      ordinal,
    )
    const seed = hashString(`${batch.code}:${ordinal}`) & 0x7fffffff
    const outcome = await runCandidateGates(batch, ordinal, seed, difficulty, existingStems, siblingTexts)
    await db.generationCandidate.create({
      data: {
        batchId: batch.id,
        ordinal,
        seed,
        status: outcome.status,
        failStage: outcome.failStage ?? null,
        lastError: outcome.lastError ?? null,
        difficulty,
        schemaPassed: outcome.status === 'staged',
        solveAgreed: outcome.status === 'staged',
        verificationPassed: outcome.status === 'staged',
        similarityScore: outcome.similarityScore ?? null,
        similarityFlagged: outcome.similarityFlagged ?? false,
        duplicateOfCode: outcome.duplicateOfCode ?? null,
        payloadJson: outcome.payload
          ? (outcome.payload as unknown as Prisma.InputJsonObject)
          : Prisma.DbNull,
        evidenceJson: outcome.evidence
          ? (outcome.evidence as unknown as Prisma.InputJsonObject)
          : Prisma.DbNull,
      },
    })
    if (outcome.status === 'staged') {
      staged += 1
      siblingTexts.push(candidateComparisonText(outcome.payload!))
    } else {
      failed += 1
    }
    processed += 1
  }

  const generatedCount = batch.generatedCount + processed
  const remaining = batch.requestedCount - generatedCount
  const complete = remaining <= 0
  const updated = await db.generationBatch.update({
    where: { id: batch.id },
    data: {
      generatedCount,
      failedCount: batch.failedCount + failed,
      progress: Math.round((generatedCount / batch.requestedCount) * 100),
      status: complete ? 'staged' : 'running',
      stage: complete ? 'awaiting-review' : 'generation',
    },
  })

  return {
    batch: toBatchRow(updated),
    processed,
    remaining: Math.max(0, remaining),
  }
}

/** Comparison texts of this batch's already-staged candidates (exact-collision checks). */
async function loadStagedSiblingTexts(batchId: string): Promise<string[]> {
  const rows = await db.generationCandidate.findMany({
    where: { batchId, status: 'staged' },
    select: { payloadJson: true },
    orderBy: { ordinal: 'asc' },
  })
  return rows.map((row) =>
    candidateComparisonText(row.payloadJson as Parameters<typeof candidateComparisonText>[0]),
  )
}

/** Published stems of the same syllabus node used for near-duplicate checks. */
async function loadComparisonCorpus(
  batch: BatchRecord,
): Promise<Array<{ questionCode: string | null; text: string }>> {
  const where = {
    status: 'published' as const,
    bank: { code: batch.bankCode },
    ...(batch.syllabusUnit
      ? { syllabusUnit: batch.syllabusUnit }
      : batch.bankCode === 'gate-cs-original'
        ? { gateSection: 'computer-science' as const }
        : batch.bankCode === 'gate-da-original'
          ? { gateSection: 'data-science-ai' as const }
          : {}),
  }
  const rows = await db.question.findMany({
    where,
    select: { questionCode: true, questionText: true, optionA: true, optionB: true, optionC: true, optionD: true },
    take: 300,
    orderBy: { createdAt: 'desc' },
  })
  return rows.map((row) => ({
    questionCode: row.questionCode,
    text: candidateComparisonText({
      questionText: row.questionText,
      optionA: row.optionA,
      optionB: row.optionB,
      optionC: row.optionC,
      optionD: row.optionD,
    }),
  }))
}

type BatchLike = Pick<
  BatchRecord,
  | 'id'
  | 'code'
  | 'bankCode'
  | 'templateId'
  | 'responseType'
  | 'examName'
  | 'syllabusUnit'
  | 'topicName'
  | 'subtopicName'
  | 'anchorQuestionCode'
  | 'inspiredByRef'
>

interface CandidateGates {
  status: 'staged' | 'failed'
  failStage?: string
  lastError?: string
  payload?: CandidatePayload
  evidence?: Record<string, unknown>
  similarityScore?: number
  similarityFlagged?: boolean
  duplicateOfCode?: string | null
  difficulty: CandidateDifficulty
  seed: number
  /** Set when a within-batch collision was avoided by a deterministic reroll. */
  rerolled?: boolean
}

async function runCandidateGates(
  batch: BatchLike,
  ordinal: number,
  seed: number,
  difficulty: CandidateDifficulty,
  existingStems: Array<{ questionCode: string | null; text: string }>,
  siblingTexts: string[] = [],
  rerolled = false,
): Promise<CandidateGates> {
  const base = { ordinal, seed, difficulty }

  // Stage 1: generation --------------------------------------------------
  let candidate: EngineCandidate
  try {
    const topic: TemplateTopic = resolveTopic(batch.templateId, batch.bankCode) as TemplateTopic
    candidate = generateCandidate({
      templateId: batch.templateId,
      seed,
      difficulty,
      responseType: batch.responseType as ExpansionResponseType,
      topic,
      variantOf: batch.anchorQuestionCode,
      inspiredByRef: batch.inspiredByRef,
    })
  } catch (error) {
    return { ...base, status: 'failed', failStage: 'generation', lastError: (error as Error).message }
  }
  const payload = candidate.payload

  // Stage 2: schema --------------------------------------------------------
  const structureReport = structureOf(payload, candidate.evidence.verification)
  if (!structureReport.passed) {
    return {
      ...base,
      status: 'failed',
      failStage: 'schema',
      lastError: structureReport.issues.map((i) => `${i.field}: ${i.message}`).join('; '),
      payload: undefined,
    }
  }

  // Stage 3: independent solve ----------------------------------------------
  const solve = solveCandidate(batch.templateId, candidate)
  if (!solve.agrees) {
    return { ...base, status: 'failed', failStage: 'solve', lastError: solve.detail }
  }

  // Stage 4: mechanical verification --------------------------------------
  const verification = candidate.evidence.verification
  let verificationNote = 'no mechanical evidence: editorial review governs this candidate'
  let verificationPassed = true
  if (verification) {
    if (verification.kind === 'code') {
      // Authored programs run in the CLI validator only (bank convention);
      // the dual-interpreter agreement was checked in the solve stage.
      verificationNote = 'code evidence recorded for the CLI validator; dual execution checked in the solve stage'
    } else {
      const outcome = await runExecutableVerification(verification)
      verificationPassed = outcome.status === 'pass'
      verificationNote = `${outcome.status}: ${outcome.detail}`
      if (!verificationPassed) {
        return { ...base, status: 'failed', failStage: 'verify', lastError: verificationNote }
      }
    }
  }

  // Stage 5: similarity and duplicates --------------------------------------
  const fingerprint = contentFingerprint({
    questionText: payload.questionText,
    optionA: payload.optionA,
    optionB: payload.optionB,
    optionC: payload.optionC,
    optionD: payload.optionD,
    passage: payload.passage,
    codeSnippet: payload.codeSnippet,
    tableMarkdown: payload.tableMarkdown,
  })
  const clash = await db.question.findFirst({
    where: { fingerprint, status: { not: 'archived' } },
    select: { questionCode: true },
  })
  const comparisonText = candidateComparisonText(payload)
  let bestScore = 0
  let bestCode: string | null = null
  for (const existing of existingStems) {
    const score = trigramSimilarity(comparisonText, existing.text)
    if (score > bestScore) {
      bestScore = score
      bestCode = existing.questionCode
    }
  }
  // Within-batch exact content collisions (identical comparison text).
  const siblingOrdinal = siblingTexts.indexOf(comparisonText)
  const verdict = classifySimilarity(bestScore, clash?.questionCode ?? null)
  if (siblingOrdinal >= 0 || verdict.duplicate) {
    // One deterministic reroll: identical siblings are a seeding coincidence,
    // not a content decision — redraw parameters once before failing.
    if (!rerolled && siblingOrdinal >= 0 && !verdict.duplicate) {
      const rerollSeed = (hashString(`${batch.code}:${ordinal}:reroll-1`) & 0x7fffffff)
      const outcome = await runCandidateGates(
        batch,
        ordinal,
        rerollSeed,
        difficulty,
        existingStems,
        siblingTexts,
        true,
      )
      return outcome.status === 'staged' ? { ...outcome, rerolled: true } : outcome
    }
    return {
      ...base,
      status: 'failed',
      failStage: 'similarity',
      lastError:
        siblingOrdinal >= 0
          ? `identical content already staged at ordinal ${siblingOrdinal + 1} of this batch`
          : verdict.note,
      similarityScore: bestScore,
      duplicateOfCode: clash?.questionCode ?? bestCode,
    }
  }

  // All gates passed: return the staged outcome for the caller to persist.
  const evidence = {
    generation: candidate.evidence.generation,
    verification: candidate.evidence.verification,
    gates: {
      schema: { passed: true },
      solve,
      verify: { passed: verificationPassed, note: verificationNote },
      similarity: { ...verdict, closestCode: bestCode },
      fingerprint,
    },
  }
  return {
    ...base,
    status: 'staged',
    payload,
    evidence,
    similarityScore: bestScore,
    similarityFlagged: verdict.flagged,
  }
}

function structureOf(
  payload: CandidatePayload,
  verification: EngineCandidate['evidence']['verification'],
): StructureReport {
  const input: StructuralQuestionInput = {
    questionText: payload.questionText,
    optionA: payload.optionA,
    optionB: payload.optionB,
    optionC: payload.optionC,
    optionD: payload.optionD,
    responseType: payload.responseType,
    correctAnswer: payload.responseType === 'single' ? payload.correctAnswer : null,
    correctOptions: null,
    numericAnswer: payload.numericAnswer,
    numericTolerance: payload.numericTolerance,
    numericToleranceMode: payload.numericToleranceMode,
    numericPrecision: payload.numericPrecision,
    explanation: payload.explanation,
    difficulty: payload.difficulty,
    presentationType: payload.presentationType,
    passage: payload.passage,
    codeSnippet: payload.codeSnippet,
    tableMarkdown: payload.tableMarkdown,
    sourceType: payload.sourceType,
    source: payload.source,
    sourceUrl: null,
    answerKeyRef: null,
    syllabusUnit: payload.syllabusUnit,
    gateSection: payload.gateSection,
    paper: payload.paper,
    tags: payload.tags,
    verification,
  }
  return validateQuestionStructure(input)
}

function solveCandidate(
  templateId: string,
  candidate: EngineCandidate,
): { agrees: boolean; detail: string } {
  const payload = candidate.payload
  const solverKey = candidate.evidence.solver
  if (solverKey.startsWith('numeric:')) {
    let expected: number
    if (payload.responseType === 'numeric') {
      expected = payload.numericAnswer as number
    } else {
      const optionText = optionValue(payload, payload.correctAnswer)
      const match = optionText.match(/-?\d+(?:\.\d+)?/)
      if (!match) {
        return { agrees: false, detail: `correct option has no numeric value: "${optionText}"` }
      }
      expected = Number(match[0])
    }
    const result = numericSolve(templateId, payload.questionText, expected)
    return { agrees: result.agrees, detail: result.detail }
  }
  if (solverKey.startsWith('code:')) {
    try {
      const output = codeSolve((payload.codeSnippet as string) ?? '')
      const expected = optionValue(payload, payload.correctAnswer)
      const agrees = String(output) === String(expected)
      return {
        agrees,
        detail: agrees
          ? `interpreter execution matches the stamped output (${output})`
          : `interpreter execution produced ${output}, stamped output is ${expected}`,
      }
    } catch (error) {
      return { agrees: false, detail: `interpreter failed: ${(error as Error).message}` }
    }
  }
  if (solverKey.startsWith('concept:')) {
    const result = conceptSolve({
      templateId,
      stem: payload.questionText,
      options: {
        A: payload.optionA,
        B: payload.optionB,
        C: payload.optionC,
        D: payload.optionD,
      },
      correctAnswer: payload.correctAnswer,
    })
    return { agrees: result.agrees, detail: result.detail }
  }
  return { agrees: false, detail: `unknown solver key ${solverKey}` }
}

function optionValue(payload: CandidatePayload, letter: string): string {
  const map: Record<string, string> = {
    A: payload.optionA,
    B: payload.optionB,
    C: payload.optionC,
    D: payload.optionD,
  }
  return map[letter] ?? ''
}

// Solve shims (kept separate so the service does not import solver internals).
import { solveNumericStem, solveCodeProgram, solveConceptQuestion } from './solver'
const numericSolve = solveNumericStem
const codeSolve = solveCodeProgram
const conceptSolve = solveConceptQuestion

// ---------------------------------------------------------------------------
// Candidate actions: retry, approve (single), reject
// ---------------------------------------------------------------------------

export async function retryCandidate(
  candidateId: string,
  actor: ExpansionActor,
): Promise<{ ok: true }> {
  const candidate = await db.generationCandidate.findUnique({
    where: { id: candidateId },
    include: { batch: true },
  })
  if (!candidate) throw new ExpansionError(404, 'NOT_FOUND', 'Candidate not found')
  if (candidate.status !== 'failed') {
    throw new ExpansionError(409, 'NOT_RETRYABLE', 'Only failed candidates can be retried')
  }
  const attempts = candidate.attempts + 1
  const seed = (hashString(`${candidate.batch.code}:${candidate.ordinal}:retry-${attempts}`) & 0x7fffffff)
  const batch = candidate.batch
  const existingStems = await loadComparisonCorpus(batch)
  const siblingTexts = (await loadStagedSiblingTexts(batch.id)).filter(
    (_text, index) => index !== candidate.ordinal - 1,
  )
  const outcome = await rerunGatesForRetry(batch, candidate.ordinal, seed, candidate.difficulty as CandidateDifficulty, existingStems, siblingTexts)

  if (outcome.status === 'failed') {
    await db.generationCandidate.update({
      where: { id: candidate.id },
      data: {
        attempts,
        failStage: outcome.failStage ?? null,
        lastError: outcome.lastError ?? null,
      },
    })
    await recordExamAudit({
      actorId: actor.userId,
      actorRole: 'exam_admin',
      action: 'expansion.candidate.retry',
      entityType: 'GenerationCandidate',
      entityId: candidate.id,
      payload: { attempt: attempts, result: 'failed', stage: outcome.failStage },
    })
    return { ok: true }
  }

  await db.generationCandidate.update({
    where: { id: candidate.id },
    data: {
      status: 'staged',
      failStage: null,
      lastError: null,
      attempts,
      seed,
      payloadJson: outcome.payload
        ? (outcome.payload as unknown as Prisma.InputJsonObject)
        : Prisma.DbNull,
      evidenceJson: outcome.evidence
        ? (outcome.evidence as unknown as Prisma.InputJsonObject)
        : Prisma.DbNull,
      schemaPassed: true,
      solveAgreed: true,
      similarityScore: outcome.similarityScore ?? null,
    },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: 'exam_admin',
    action: 'expansion.candidate.retry',
    entityType: 'GenerationCandidate',
    entityId: candidate.id,
    payload: { attempt: attempts, result: 'staged' },
  })
  return { ok: true }
}

async function rerunGatesForRetry(
  batch: BatchLike,
  ordinal: number,
  seed: number,
  difficulty: CandidateDifficulty,
  existingStems: Array<{ questionCode: string | null; text: string }>,
  siblingTexts: string[],
): Promise<CandidateGates> {
  return runCandidateGates(batch, ordinal, seed, difficulty, existingStems, siblingTexts)
}

export interface ApproveOutcome {
  questionId: string
  questionCode: string
  questionStatus: string
}

/**
 * Human approval of ONE candidate (step 12-13). The candidate is imported as
 * a draft question carrying its verification evidence, the standard verify
 * action re-runs the harness, and the row is submitted to the audited
 * review queue. Publishing happens only in the review queue.
 */
export async function approveCandidate(
  candidateId: string,
  actor: ExpansionActor,
  notes?: string,
): Promise<ApproveOutcome> {
  const candidate = await db.generationCandidate.findUnique({
    where: { id: candidateId },
    include: { batch: true },
  })
  if (!candidate) throw new ExpansionError(404, 'NOT_FOUND', 'Candidate not found')
  if (candidate.status === 'approved') {
    throw new ExpansionError(409, 'ALREADY_APPROVED', 'This candidate was already imported')
  }
  if (candidate.status !== 'staged') {
    throw new ExpansionError(409, 'NOT_STAGED', 'Only staged candidates can be approved')
  }
  const payload = candidate.payloadJson as unknown as CandidatePayload
  const evidence = candidate.evidenceJson as { gates?: { fingerprint?: string } } | null
  const batch = candidate.batch

  const bank = await db.questionBank.findUnique({ where: { code: batch.bankCode } })
  if (!bank) throw new ExpansionError(409, 'BANK_MISSING', 'The target bank no longer exists')

  const questionCode = `${batch.code}-C${String(candidate.ordinal).padStart(2, '0')}`
  const verification = extractVerification(candidate.evidenceJson)

  const created: CreateQuestionResult = await createQuestion(
    {
      questionText: payload.questionText,
      optionA: payload.optionA,
      optionB: payload.optionB,
      optionC: payload.optionC,
      optionD: payload.optionD,
      explanation: payload.explanation,
      difficulty: payload.difficulty,
      presentationType: payload.presentationType,
      passage: payload.passage,
      codeSnippet: payload.codeSnippet,
      tableMarkdown: payload.tableMarkdown,
      paper: payload.paper,
      syllabusUnit: payload.syllabusUnit,
      gateSection: payload.gateSection,
      examName: payload.examName,
      subject: payload.subject,
      subtopic: payload.subtopic,
      cognitiveSkill: payload.cognitiveSkill,
      marks: payload.marks,
      tags: payload.tags,
      learningObjective: payload.learningObjective,
      sourceType: 'practice',
      source: payload.source,
      sourceReference: payload.sourceReference,
      answerKeyRef: verification ? 'CS Prep verification harness' : null,
      responseType: payload.responseType,
      ...(payload.responseType === 'single'
        ? { correctAnswer: payload.correctAnswer, correctOptions: null, numericAnswer: null }
        : {
            correctAnswer: null,
            correctOptions: null,
            numericAnswer: payload.numericAnswer as number,
            numericTolerance: payload.numericTolerance,
            numericToleranceMode: payload.numericToleranceMode,
            numericPrecision: payload.numericPrecision,
          }),
      questionCode,
      bankId: bank.id,
      verificationData: verification ? JSON.stringify(verification) : null,
      verificationStatus: verification ? 'unverified' : null,
      answerConfidence: verification ? 'medium' : null,
      answerSource: verification
        ? 'CS Prep independent verification harness'
        : 'CS Prep editorial review',
    },
    {
      actorId: actor.userId,
      source: 'admin',
      changeKind: 'created',
      changeSummary: `generated by expansion batch ${batch.code} (candidate #${candidate.ordinal}); approved by ${actor.email}`,
    },
  )

  // Standard technical gates: re-run the harness on the stored row, then move
  // the row into the audited review queue for editorial publication.
  const workflowActor = { userId: actor.userId, email: actor.email, name: actor.name ?? actor.email }
  try {
    await verifyStoredQuestion(created.id, workflowActor)
    const submit = await applyWorkflowAction(
      created.id,
      'submit-review',
      workflowActor,
      notes ?? `generated by batch ${batch.code}; approved one-at-a-time by ${actor.email}`,
    )
    if (!submit.ok) {
      throw new ExpansionError(
        500,
        'WORKFLOW_REJECTED',
        submit.error ?? 'The review-queue submission failed',
      )
    }
  } catch (error) {
    // Failure-safe approval: never leave an orphan draft behind (its
    // questionCode would collide with the next batch sequence and its
    // fingerprint would block the same candidate). Archive the row — the
    // audit trail and revision history stay intact for the failure report.
    await db.question.update({
      where: { id: created.id },
      data: { status: 'archived', bankId: null },
    }).catch(() => {})
    throw error
  }

  await db.generationCandidate.update({
    where: { id: candidate.id },
    data: {
      status: 'approved',
      reviewedById: actor.userId,
      reviewedByEmail: actor.email,
      reviewedAt: new Date(),
      reviewNotes: notes ?? '',
      questionId: created.id,
      questionCode: created.questionCode,
    },
  })
  await db.generationBatch.update({
    where: { id: batch.id },
    data: { approvedCount: { increment: 1 } },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: 'exam_admin',
    action: 'expansion.candidate.approve',
    entityType: 'GenerationCandidate',
    entityId: candidate.id,
    payload: {
      questionId: created.id,
      questionCode: created.questionCode,
      batch: batch.code,
      ordinal: candidate.ordinal,
      strategy: batch.strategy,
    },
  })
  void evidence
  return { questionId: created.id, questionCode: created.questionCode, questionStatus: 'review' }
}

function extractVerification(evidenceJson: unknown): EngineCandidate['evidence']['verification'] | null {
  if (!evidenceJson || typeof evidenceJson !== 'object') return null
  const record = evidenceJson as Record<string, unknown>
  const verification = record.verification
  if (!verification || typeof verification !== 'object') return null
  const kind = (verification as Record<string, unknown>).kind
  if (typeof kind !== 'string') return null
  return verification as EngineCandidate['evidence']['verification']
}

export async function rejectCandidate(
  candidateId: string,
  actor: ExpansionActor,
  notes?: string,
): Promise<{ ok: true }> {
  const candidate = await db.generationCandidate.findUnique({ where: { id: candidateId } })
  if (!candidate) throw new ExpansionError(404, 'NOT_FOUND', 'Candidate not found')
  if (candidate.status === 'rejected') return { ok: true }
  if (candidate.status === 'approved') {
    throw new ExpansionError(409, 'ALREADY_APPROVED', 'Approved candidates cannot be rejected')
  }
  await db.generationCandidate.update({
    where: { id: candidate.id },
    data: {
      status: 'rejected',
      reviewedById: actor.userId,
      reviewedByEmail: actor.email,
      reviewedAt: new Date(),
      reviewNotes: notes ?? '',
    },
  })
  await db.generationBatch.update({
    where: { id: candidate.batchId },
    data: { rejectedCount: { increment: 1 } },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: 'exam_admin',
    action: 'expansion.candidate.reject',
    entityType: 'GenerationCandidate',
    entityId: candidate.id,
    payload: { batch: candidate.batchId, ordinal: candidate.ordinal, notes: notes ?? '' },
  })
  return { ok: true }
}

export async function cancelBatch(batchId: string, actor: ExpansionActor): Promise<ExpansionBatchRow> {
  const batch = await db.generationBatch.findUnique({ where: { id: batchId } })
  if (!batch) throw new ExpansionError(404, 'NOT_FOUND', 'Batch not found')
  if (batch.status !== 'running' && batch.status !== 'queued') {
    throw new ExpansionError(409, 'NOT_CANCELLABLE', `A ${batch.status} batch cannot be cancelled`)
  }
  const updated = await db.generationBatch.update({
    where: { id: batch.id },
    data: { status: 'cancelled', stage: 'cancelled' },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: 'exam_admin',
    action: 'expansion.batch.cancel',
    entityType: 'GenerationBatch',
    entityId: batch.id,
    payload: { code: batch.code, generated: batch.generatedCount },
  })
  return toBatchRow(updated)
}

// ---------------------------------------------------------------------------
// Queries: batches, candidates, anchors, reports
// ---------------------------------------------------------------------------

export async function listBatches(limit = 40): Promise<ExpansionBatchRow[]> {
  const batches = await db.generationBatch.findMany({
    orderBy: { createdAt: 'desc' },
    take: Math.min(100, Math.max(1, limit)),
  })
  return batches.map(toBatchRow)
}

export interface CandidateView {
  id: string
  ordinal: number
  status: string
  failStage: string | null
  lastError: string | null
  attempts: number
  difficulty: string
  schemaPassed: boolean
  solveAgreed: boolean
  verificationPassed: boolean
  similarityScore: number | null
  similarityFlagged: boolean
  reviewNotes: string
  reviewedByEmail: string | null
  questionId: string | null
  questionCode: string | null
  questionStatus?: string | null
  /** Safe payload fields for review. */
  question: {
    questionText: string
    optionA: string
    optionB: string
    optionC: string
    optionD: string
    responseType: string
    explanation: string
    presentationType: string
    codeSnippet: string | null
    marks: number | null
    tags: string
    sourceReference: string | null
  }
  evidenceSummary: Record<string, unknown>
}

export async function getBatchDetail(batchId: string): Promise<{
  batch: ExpansionBatchRow
  candidates: CandidateView[]
}> {
  const batch = await db.generationBatch.findUnique({ where: { id: batchId } })
  if (!batch) throw new ExpansionError(404, 'NOT_FOUND', 'Batch not found')
  const rows = await db.generationCandidate.findMany({
    where: { batchId },
    orderBy: { ordinal: 'asc' },
  })
  const questionIds = rows.map((row) => row.questionId).filter((id): id is string => Boolean(id))
  const questions = questionIds.length
    ? await db.question.findMany({
        where: { id: { in: questionIds } },
        select: { id: true, status: true },
      })
    : []
  const statusById = new Map(questions.map((q) => [q.id, q.status]))

  const candidates: CandidateView[] = rows.map((row) => {
    const payload = (row.payloadJson ?? {}) as Record<string, unknown>
    const evidence = (row.evidenceJson ?? {}) as Record<string, unknown>
    return {
      id: row.id,
      ordinal: row.ordinal,
      status: row.status,
      failStage: row.failStage,
      lastError: row.lastError,
      attempts: row.attempts,
      difficulty: row.difficulty,
      schemaPassed: row.schemaPassed,
      solveAgreed: row.solveAgreed,
      verificationPassed: row.verificationPassed,
      similarityScore: row.similarityScore,
      similarityFlagged: row.similarityFlagged,
      reviewNotes: row.reviewNotes,
      reviewedByEmail: row.reviewedByEmail,
      questionId: row.questionId,
      questionCode: row.questionCode,
      questionStatus: row.questionId ? (statusById.get(row.questionId) ?? null) : null,
      question: {
        questionText: String(payload.questionText ?? ''),
        optionA: String(payload.optionA ?? ''),
        optionB: String(payload.optionB ?? ''),
        optionC: String(payload.optionC ?? ''),
        optionD: String(payload.optionD ?? ''),
        responseType: String(payload.responseType ?? 'single'),
        explanation: String(payload.explanation ?? ''),
        presentationType: String(payload.presentationType ?? 'text'),
        codeSnippet: (payload.codeSnippet as string | null) ?? null,
        marks: (payload.marks as number | null) ?? null,
        tags: String(payload.tags ?? ''),
        sourceReference: (payload.sourceReference as string | null) ?? null,
      },
      evidenceSummary: evidence,
    }
  })
  return { batch: toBatchRow(batch), candidates }
}

/** Variant anchors: published questions of the bank whose subtopic/tags hit a template. */
export async function listVariantAnchors(bankCode: string, limit = 60) {
  const rows = await db.question.findMany({
    where: { status: 'published', bank: { code: bankCode }, sourceType: 'practice' },
    select: {
      questionCode: true,
      questionText: true,
      subtopic: true,
      tags: true,
      syllabusUnit: true,
      gateSection: true,
      responseType: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  return rows
    .map((row) => {
      const templateId = matchAnchorTemplate(row)
      return templateId
        ? {
            questionCode: row.questionCode,
            templateId,
            subtopic: row.subtopic,
            preview: row.questionText.slice(0, 140),
            responseType: row.responseType,
          }
        : null
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .slice(0, Math.min(200, Math.max(1, limit)))
}

function matchAnchorTemplate(row: {
  subtopic: string | null
  tags: string | null
  syllabusUnit: string | null
}): string | null {
  const haystack = `${row.subtopic ?? ''} ${row.tags ?? ''}`.toLowerCase()
  const template = findTemplateForAnchor(haystack)
  return template
}

function findTemplateForAnchor(haystack: string): string | null {
  for (const template of TEMPLATES) {
    if (template.anchorTags.some((tag) => haystack.includes(tag.toLowerCase()))) {
      return template.id
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Reports (Prompt 13 report block)
// ---------------------------------------------------------------------------

export interface ExpansionReport {
  totals: {
    batches: number
    generated: number
    staged: number
    approved: number
    rejected: number
    failed: number
    importedQuestions: number
    publishedFromBatches: number
    pendingReview: number
  }
  byQuestionType: Record<string, number>
  byDifficulty: Record<string, number>
  byStrategy: Record<string, number>
  failureRates: {
    duplicateRate: number
    verificationFailureRate: number
    schemaFailureRate: number
    generationFailureRate: number
  }
  stageFailures: Record<string, number>
  syllabusGaps: Array<{
    bankCode: string
    examName: string
    unit: string
    unitName: string
    published: number
    target: number
    gap: number
  }>
}

export async function expansionReport(): Promise<ExpansionReport> {
  const [batches, candidates, approvedLinks] = await Promise.all([
    db.generationBatch.count(),
    db.generationCandidate.groupBy({ by: ['status'], _count: { _all: true } }),
    db.generationCandidate.findMany({
      where: { questionId: { not: null } },
      select: { questionId: true },
    }),
  ])
  const statusCounts = Object.fromEntries(
    candidates.map((row) => [row.status, row._count._all]),
  ) as Record<string, number>
  const generated = Object.values(statusCounts).reduce((a, b) => a + b, 0)

  const questionIds = approvedLinks.map((link) => link.questionId).filter((id): id is string => Boolean(id))
  const importedQuestions = questionIds.length
  let publishedFromBatches = 0
  if (questionIds.length) {
    const publishedRows = await db.question.count({
      where: { id: { in: questionIds }, status: 'published' },
    })
    publishedFromBatches = publishedRows
  }

  const [byDifficulty, byStrategy, stageFailures] = await Promise.all([
    db.generationCandidate.groupBy({ by: ['difficulty'], _count: { _all: true } }),
    db.generationBatch.groupBy({ by: ['strategy'], _count: { _all: true } }),
    db.generationCandidate.groupBy({ by: ['failStage'], _count: { _all: true } }),
  ])

  const responseTypeCounts: Record<string, number> = {}
  const difficultyCounts: Record<string, number> = {}
  const strategyCounts = Object.fromEntries(
    byStrategy.map((row) => [row.strategy, row._count._all]),
  ) as Record<string, number>
  for (const row of byDifficulty) difficultyCounts[row.difficulty] = row._count._all

  const candidateRows = await db.generationCandidate.findMany({
    select: { payloadJson: true },
    take: 5000,
  })
  for (const row of candidateRows) {
    const payload = row.payloadJson as { responseType?: string } | null
    if (payload?.responseType) {
      responseTypeCounts[payload.responseType] = (responseTypeCounts[payload.responseType] ?? 0) + 1
    }
  }

  const stageCounts: Record<string, number> = {}
  for (const row of stageFailures) {
    if (row.failStage) stageCounts[row.failStage] = row._count._all
  }
  const failedTotal = statusCounts['failed'] ?? 0
  const rate = (stage: string) => (generated > 0 ? (stageCounts[stage] ?? 0) / generated : 0)

  const gaps = await syllabusGaps()

  return {
    totals: {
      batches,
      generated,
      staged: statusCounts['staged'] ?? 0,
      approved: statusCounts['approved'] ?? 0,
      rejected: statusCounts['rejected'] ?? 0,
      failed: failedTotal,
      importedQuestions,
      publishedFromBatches,
      pendingReview: statusCounts['staged'] ?? 0,
    },
    byQuestionType: responseTypeCounts,
    byDifficulty: difficultyCounts,
    byStrategy: strategyCounts,
    failureRates: {
      duplicateRate: rate('similarity'),
      verificationFailureRate: rate('verify') + rate('solve'),
      schemaFailureRate: rate('schema'),
      generationFailureRate: rate('generation'),
    },
    stageFailures: stageCounts,
    syllabusGaps: gaps,
  }
}

async function syllabusGaps(): Promise<ExpansionReport['syllabusGaps']> {
  const gaps: ExpansionReport['syllabusGaps'] = []

  // UGC NET: unit codes live on the rows.
  const { UGC_BANK_UNITS } = await import('../../../../content/ugc-net/manifest')
  for (const unit of UGC_BANK_UNITS) {
    const published = await db.question.count({
      where: {
        status: 'published',
        sourceType: 'practice',
        syllabusUnit: unit.code,
        bank: { code: 'ugc-net-original' },
      },
    })
    if (published < unit.targetTotal) {
      gaps.push({
        bankCode: 'ugc-net-original',
        examName: 'UGC NET',
        unit: unit.code,
        unitName: unit.name,
        published,
        target: unit.targetTotal,
        gap: unit.targetTotal - published,
      })
    }
  }

  // GATE banks: areas map through editorial unit names (Topic -> Unit).
  interface GateAreaPlan {
    code: string
    name: string
    unit?: string
    units?: readonly string[]
    targetCount: number
  }
  const gatePlans: Array<{
    bankCode: string
    examName: string
    areas: readonly GateAreaPlan[]
    unitNames: string[]
  }> = []
  const { GATE_BANK_AREAS } = await import('../../../../content/gate-cs/manifest')
  gatePlans.push({
    bankCode: 'gate-cs-original',
    examName: 'GATE CS & IT',
    areas: GATE_BANK_AREAS,
    unitNames: GATE_BANK_AREAS.flatMap((area: { units?: string[] }) => area.units ?? []),
  })
  const { GATE_DA_BANK_AREAS } = await import('../../../../content/gate-da/manifest')
  gatePlans.push({
    bankCode: 'gate-da-original',
    examName: 'GATE DS & AI',
    areas: GATE_DA_BANK_AREAS,
    unitNames: GATE_DA_BANK_AREAS.map((area: { unit: string }) => area.unit),
  })

  for (const plan of gatePlans) {
    const rows: Array<{ unitName: string; count: bigint }> = await db.$queryRaw`
      SELECT u."name" AS "unitName", COUNT(q."id") AS "count"
      FROM "Question" q
      JOIN "Topic" t ON q."topicId" = t."id"
      JOIN "Unit" u ON t."unitId" = u."id"
      JOIN "QuestionBank" b ON q."bankId" = b."id"
      WHERE b."code" = ${plan.bankCode} AND q."status" = 'published'
      GROUP BY u."name"
    `
    const byUnit = new Map(rows.map((row) => [row.unitName, Number(row.count)]))
    for (const area of plan.areas) {
      const names = area.units ?? (area.unit ? [area.unit] : [])
      const published = names.reduce((sum, name) => sum + (byUnit.get(name) ?? 0), 0)
      if (published < area.targetCount) {
        gaps.push({
          bankCode: plan.bankCode,
          examName: plan.examName,
          unit: area.code,
          unitName: area.name,
          published,
          target: area.targetCount,
          gap: area.targetCount - published,
        })
      }
    }
  }
  return gaps
}

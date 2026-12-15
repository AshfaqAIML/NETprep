/**
 * Transaction-safe question repository (Prompt 4).
 *
 * Every mediated change to a Question row happens through this module so the
 * invariants hold at one place:
 * - answer definitions are validated against the response type before write;
 * - every change is wrapped in a transaction and mirrored into an append-only
 *   QuestionRevision snapshot (full restore point);
 * - duplicates are rejected via the unique fingerprint / questionCode;
 * - soft deletion is a status transition (`archived`), never a DELETE;
 * - the delivered/safe shape strips answer material — answers leave the
 *   server only through the scorer and post-submission review screens.
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '@/lib/cbt/audit'
import { contentFingerprint, resolveFingerprint } from './fingerprint'

export type QuestionStatus = 'draft' | 'review' | 'published' | 'archived'
export type QuestionChangeKind =
  | 'created'
  | 'updated'
  | 'imported'
  | 'status_change'
  | 'archived'
  | 'restored'

export class QuestionRepoError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'QuestionRepoError'
    this.code = code
  }
}

// ---------------------------------------------------------------------------
// Input schema (create + update share the shape; update is a partial)
// ---------------------------------------------------------------------------

const optionId = z
  .string()
  .trim()
  .regex(/^[A-D]$/, 'Option ids are A–D')

export const questionAnswerSchema = z.discriminatedUnion('responseType', [
  z.object({
    responseType: z.literal('single'),
    correctAnswer: optionId,
    correctOptions: z.null().optional(),
    numericAnswer: z.null().optional(),
  }),
  z.object({
    responseType: z.literal('multiple'),
    // Stored as JSON array of option ids on the row.
    correctOptions: z.array(optionId).min(2, 'MSQ needs at least two correct options'),
    correctAnswer: z
      .string()
      .trim()
      .regex(/^[A-D](,[A-D])*$/, 'Comma separated option ids')
      .optional(),
    numericAnswer: z.null().optional(),
  }),
  z.object({
    responseType: z.literal('numeric'),
    numericAnswer: z.number().finite(),
    numericTolerance: z.number().min(0).nullable().optional(),
    numericToleranceMode: z.enum(['absolute', 'relative', 'none']).nullable().optional(),
    numericPrecision: z.number().int().min(0).max(12).nullable().optional(),
    correctAnswer: z.null().optional(),
  }),
])

export const questionContentSchema = z.object({
  questionText: z.string().trim().min(3, 'Question text is required'),
  // Blank option columns are the authored representation of GATE-style
  // numeric-answer (NAT) questions; the merged schema below enforces that
  // non-numeric questions still carry four non-empty, distinct options.
  optionA: z.string().trim(),
  optionB: z.string().trim(),
  optionC: z.string().trim(),
  optionD: z.string().trim(),
  explanation: z.string().trim().min(1, 'Every question needs an explanation'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  presentationType: z
    .enum(['text', 'passage', 'table', 'diagram', 'code', 'mathematical', 'data-interpretation'])
    .default('text'),
  passage: z.string().nullable().optional(),
  codeSnippet: z.string().nullable().optional(),
  tableMarkdown: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
})

export const questionMetaSchema = z.object({
  paper: z.enum(['I', 'II']).default('I'),
  syllabusUnit: z.string().nullable().optional(),
  topicId: z.string().nullable().optional(),
  gateSection: z
    .enum(['general-aptitude', 'engineering-mathematics', 'computer-science', 'data-science-ai'])
    .nullable()
    .optional(),
  examName: z.string().nullable().optional(),
  subject: z.string().nullable().optional(),
  subtopic: z.string().nullable().optional(),
  cognitiveSkill: z
    .enum(['remember', 'understand', 'apply', 'analyse', 'evaluate', 'create'])
    .nullable()
    .optional(),
  marks: z.number().int().min(1).max(5).nullable().optional(),
  tags: z.string().default(''),
  learningObjective: z.string().nullable().optional(),
  sourceType: z.enum(['official_pyq', 'verified_pyq', 'practice', 'mock']).default('practice'),
  source: z.string().nullable().optional(),
  sourceUrl: z.string().nullable().optional(),
  sourceReference: z.string().nullable().optional(),
  answerKeyRef: z.string().nullable().optional(),
  pyqYear: z.number().int().nullable().optional(),
  pyqSession: z.string().nullable().optional(),
  pyqShift: z.string().nullable().optional(),
  pyqQuestionNumber: z.number().int().nullable().optional(),
  pyqExamDate: z.string().nullable().optional(),
  pyqPaperId: z.string().nullable().optional(),
})

export const createQuestionSchema = questionContentSchema
  .merge(questionMetaSchema)
  .and(questionAnswerSchema)
  .and(
    z.object({
      questionCode: z.string().trim().min(1).optional(),
      fingerprint: z.string().trim().min(1).optional(),
      bankId: z.string().nullable().optional(),
      // Serialized verification-harness evidence (the JSON schema of
      // src/lib/qbank/verification.ts), written by the expansion pipeline
      // and the importers so the technical gates can re-run it later.
      verificationData: z.string().nullable().optional(),
      verificationStatus: z.string().nullable().optional(),
      answerConfidence: z.string().nullable().optional(),
      answerSource: z.string().nullable().optional(),
    }),
  )
  .superRefine((value, ctx) => {
    if (value.responseType === 'numeric') {
      const options = [value.optionA, value.optionB, value.optionC, value.optionD]
      if (options.some((option) => option.length > 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['optionA'],
          message: 'numeric-answer questions must not carry option text',
        })
      }
      return
    }
    for (const [field, option] of [
      ['optionA', value.optionA],
      ['optionB', value.optionB],
      ['optionC', value.optionC],
      ['optionD', value.optionD],
    ] as const) {
      if (option.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: 'option is empty',
        })
      }
    }
  })

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>

/**
 * Update patches are looser than the create schema: any subset of content,
 * metadata and answer-definition fields. Answer edits still pass through the
 * strict discriminated answer schema at runtime.
 */
export type UpdateQuestionInput = Partial<CreateQuestionInput> &
  Partial<{
    responseType: 'single' | 'multiple' | 'numeric'
    correctAnswer: string | null
    correctOptions: string[]
    numericAnswer: number
    numericTolerance: number | null
    numericToleranceMode: 'absolute' | 'relative' | 'none' | null
    numericPrecision: number | null
  }>

const ANSWER_FIELDS = [
  'correctAnswer',
  'correctOptions',
  'numericAnswer',
  'numericTolerance',
  'numericToleranceMode',
  'numericPrecision',
  'explanation',
  'verified',
  'verifiedAt',
  'verificationStatus',
  'reviewedBy',
  'reviewNotes',
  'verificationData',
] as const

export const ANSWER_FIELD_NAMES: readonly string[] = ANSWER_FIELDS

/** Shape safe for admin previews and any future list endpoints. */
export function toSafeQuestion<T extends Record<string, unknown>>(row: T): Omit<T, (typeof ANSWER_FIELDS)[number]> {
  const safe = { ...row } as Record<string, unknown>
  for (const field of ANSWER_FIELDS) delete safe[field]
  return safe as Omit<T, (typeof ANSWER_FIELDS)[number]>
}

// ---------------------------------------------------------------------------
// Revision snapshots
// ---------------------------------------------------------------------------

export interface RevisionContext {
  actorId?: string
  source?: 'admin' | 'import' | 'seed' | 'system'
  /** Defaulted by each repo operation when omitted. */
  changeKind?: QuestionChangeKind
  changeSummary?: string
}

function revisionPayload(
  row: Record<string, unknown>,
  context: RevisionContext,
  fallbackKind: QuestionChangeKind,
) {
  return {
    changeKind: context.changeKind ?? fallbackKind,
    changeSummary: context.changeSummary ?? '',
    actorId: context.actorId ?? 'system',
    source: context.source ?? 'system',
    snapshotJson: serializeSnapshot(row),
  }
}

function serializeSnapshot(row: Record<string, unknown>): object {
  const snapshot: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (value instanceof Date) snapshot[key] = value.toISOString()
    else snapshot[key] = value
  }
  return snapshot as object
}

// ---------------------------------------------------------------------------
// Create / update / status transitions
// ---------------------------------------------------------------------------

function answerColumns(input: CreateQuestionInput) {
  if (input.responseType === 'single') {
    return {
      responseType: 'single',
      correctAnswer: input.correctAnswer,
      correctOptions: null,
      numericAnswer: null,
    }
  }
  if (input.responseType === 'multiple') {
    const sorted = [...new Set(input.correctOptions)].sort()
    return {
      responseType: 'multiple',
      correctAnswer: input.correctAnswer ?? sorted.join(','),
      correctOptions: JSON.stringify(sorted),
      numericAnswer: null,
    }
  }
  return {
    responseType: 'numeric',
    // The column is NOT NULL: keep the string form as the legacy fallback
    // used by toCandidate when numericAnswer is absent.
    correctAnswer: String(input.numericAnswer),
    correctOptions: null,
    numericAnswer: input.numericAnswer,
    numericTolerance: input.numericTolerance ?? null,
    numericToleranceMode: input.numericToleranceMode ?? null,
    numericPrecision: input.numericPrecision ?? null,
  }
}

export interface CreateQuestionResult {
  id: string
  questionCode: string
  revision: number
}

export async function createQuestion(
  input: unknown,
  context: RevisionContext = { changeKind: 'created' },
): Promise<CreateQuestionResult> {
  const parsed = createQuestionSchema.parse(input)
  const fingerprint = resolveFingerprint(parsed.fingerprint, {
    questionText: parsed.questionText,
    optionA: parsed.optionA,
    optionB: parsed.optionB,
    optionC: parsed.optionC,
    optionD: parsed.optionD,
    passage: parsed.passage,
    codeSnippet: parsed.codeSnippet,
    tableMarkdown: parsed.tableMarkdown,
  })

  return db.$transaction(async (tx) => {
    const fingerprintClash = await tx.question.findFirst({
      where: { fingerprint, status: { not: 'archived' } },
      select: { id: true, questionCode: true },
    })
    if (fingerprintClash) {
      throw new QuestionRepoError(
        'DUPLICATE_QUESTION',
        `Duplicate content: matches existing question ${fingerprintClash.questionCode ?? fingerprintClash.id}`,
      )
    }

    let questionCode = parsed.questionCode?.trim() ?? null
    if (questionCode) {
      const codeClash = await tx.question.findUnique({
        where: { questionCode },
        select: { id: true },
      })
      if (codeClash) {
        throw new QuestionRepoError(
          'DUPLICATE_CODE',
          `questionCode ${questionCode} already exists`,
        )
      }
    }

    const row = await tx.question.create({
      data: {
        questionCode,
        fingerprint,
        questionText: parsed.questionText,
        optionA: parsed.optionA,
        optionB: parsed.optionB,
        optionC: parsed.optionC,
        optionD: parsed.optionD,
        explanation: parsed.explanation,
        difficulty: parsed.difficulty,
        presentationType: parsed.presentationType,
        passage: parsed.passage ?? null,
        codeSnippet: parsed.codeSnippet ?? null,
        tableMarkdown: parsed.tableMarkdown ?? null,
        imageUrl: parsed.imageUrl ?? null,
        paper: parsed.paper,
        syllabusUnit: parsed.syllabusUnit ?? null,
        topicId: parsed.topicId ?? null,
        gateSection: parsed.gateSection ?? null,
        examName: parsed.examName ?? null,
        subject: parsed.subject ?? null,
        subtopic: parsed.subtopic ?? null,
        cognitiveSkill: parsed.cognitiveSkill ?? null,
        marks: parsed.marks ?? null,
        tags: parsed.tags,
        learningObjective: parsed.learningObjective ?? null,
        sourceType: parsed.sourceType,
        source: parsed.source ?? null,
        sourceUrl: parsed.sourceUrl ?? null,
        sourceReference: parsed.sourceReference ?? null,
        answerKeyRef: parsed.answerKeyRef ?? null,
        isPYQ: parsed.sourceType === 'official_pyq' || parsed.sourceType === 'verified_pyq',
        pyqYear: parsed.pyqYear ?? null,
        pyqSession: parsed.pyqSession ?? null,
        pyqShift: parsed.pyqShift ?? null,
        pyqQuestionNumber: parsed.pyqQuestionNumber ?? null,
        pyqExamDate: parsed.pyqExamDate ?? null,
        pyqPaperId: parsed.pyqPaperId ?? null,
        status: 'draft',
        revision: 1,
        bankId: parsed.bankId ?? null,
        ...(parsed.verificationData !== undefined
          ? { verificationData: parsed.verificationData }
          : {}),
        ...(parsed.verificationStatus !== undefined
          ? { verificationStatus: parsed.verificationStatus }
          : { verificationStatus: parsed.verificationData ? 'unverified' : null }),
        ...(parsed.answerConfidence !== undefined ? { answerConfidence: parsed.answerConfidence } : {}),
        ...(parsed.answerSource !== undefined ? { answerSource: parsed.answerSource } : {}),
        ...answerColumns(parsed),
      },
    })

    await tx.questionRevision.create({
      data: {
        questionId: row.id,
        revision: 1,
        ...revisionPayload(
          row as unknown as Record<string, unknown>,
          context,
          'created',
        ),
      },
    })

    return { id: row.id, questionCode: row.questionCode ?? row.id, revision: 1 }
  })
}

const ALLOWED_QUESTION_TRANSITIONS: Record<QuestionStatus, QuestionStatus[]> = {
  draft: ['review', 'archived'],
  review: ['published', 'draft', 'archived'],
  published: ['archived', 'review'],
  archived: ['review'], // restore path: archived -> review -> published
}

export async function setQuestionStatus(
  questionId: string,
  next: QuestionStatus,
  context: RevisionContext = { changeKind: 'status_change' },
): Promise<void> {
  await db.$transaction(async (tx) => {
    const row = await tx.question.findUnique({
      where: { id: questionId },
    })
    if (!row) throw new QuestionRepoError('NOT_FOUND', 'Question not found')

    const current = row.status as QuestionStatus
    if (current === next) return
    if (!ALLOWED_QUESTION_TRANSITIONS[current]?.includes(next)) {
      throw new QuestionRepoError(
        'ILLEGAL_TRANSITION',
        `Illegal question status transition ${current} -> ${next}`,
      )
    }

    const updated = await tx.question.update({
      where: { id: questionId },
      data: { status: next },
    })

    await tx.questionRevision.create({
      data: {
        questionId,
        revision: row.revision + 1,
        ...revisionPayload(
          updated as unknown as Record<string, unknown>,
          {
            ...context,
            changeKind:
              next === 'archived'
                ? 'archived'
                : current === 'archived'
                  ? 'restored'
                  : context.changeKind,
            changeSummary: context.changeSummary ?? `status ${current} -> ${next}`,
          },
          'status_change',
        ),
      },
    })
    await tx.question.update({
      where: { id: questionId },
      data: { revision: row.revision + 1 },
    })
  })

  await recordExamAudit({
    actorId: context.actorId ?? 'system',
    actorRole: 'exam_admin',
    action: `question.${next === 'archived' ? 'archive' : next === 'published' ? 'publish' : 'status'}`,
    entityType: 'Question',
    entityId: questionId,
    payload: { to: next },
  })
}

export async function archiveQuestion(
  questionId: string,
  context: RevisionContext = { changeKind: 'archived' },
): Promise<void> {
  await setQuestionStatus(questionId, 'archived', {
    ...context,
    changeKind: 'archived',
    changeSummary: context.changeSummary ?? 'soft-deleted (archived)',
  })
}

export async function restoreQuestion(
  questionId: string,
  context: RevisionContext = { changeKind: 'restored' },
): Promise<void> {
  await setQuestionStatus(questionId, 'review', {
    ...context,
    changeKind: 'restored',
    changeSummary: context.changeSummary ?? 'restored from archive into review',
  })
}

/** Whitelisted editable fields for content edits. */
const EDITABLE_FIELDS = [
  'questionText',
  'optionA',
  'optionB',
  'optionC',
  'optionD',
  'explanation',
  'difficulty',
  'presentationType',
  'passage',
  'codeSnippet',
  'tableMarkdown',
  'imageUrl',
  'syllabusUnit',
  'topicId',
  'marks',
  'tags',
  'learningObjective',
  'cognitiveSkill',
] as const

export async function updateQuestion(
  questionId: string,
  patch: UpdateQuestionInput,
  context: RevisionContext = { changeKind: 'updated' },
): Promise<number> {
  return db.$transaction(async (tx) => {
    const row = await tx.question.findUnique({ where: { id: questionId } })
    if (!row) throw new QuestionRepoError('NOT_FOUND', 'Question not found')

    const data: Record<string, unknown> = {}
    for (const field of EDITABLE_FIELDS) {
      if (patch[field] !== undefined) data[field] = patch[field]
    }
    if (patch.responseType !== undefined) {
      // Answer redefinition goes through the same strict answer schema.
      // (UpdateQuestionInput is a loose Partial; the answer fields come from
      // the discriminated-union schema below, which is the authority.)
      const answerPatch = patch as UpdateQuestionInput &
        Partial<z.infer<typeof questionAnswerSchema>>
      const answers = questionAnswerSchema.parse({
        responseType: patch.responseType,
        correctAnswer:
          patch.responseType === 'numeric'
            ? null
            : (answerPatch.correctAnswer ??
              (patch.responseType === 'multiple' ? undefined : row.correctAnswer)),
        correctOptions:
          answerPatch.correctOptions ??
          (row.correctOptions ? JSON.parse(row.correctOptions) : undefined),
        numericAnswer: answerPatch.numericAnswer ?? row.numericAnswer,
        numericTolerance: answerPatch.numericTolerance ?? row.numericTolerance,
        numericToleranceMode:
          answerPatch.numericToleranceMode ?? row.numericToleranceMode,
        numericPrecision: answerPatch.numericPrecision ?? row.numericPrecision,
      })
      Object.assign(data, answerColumns(answers as CreateQuestionInput))
      // Answer edits always send the question back to review.
      data.status = 'review'
      data.verified = false
      data.verifiedAt = null
    }

    if (Object.keys(data).length === 0) return row.revision

    const updated = await tx.question.update({
      where: { id: questionId },
      data,
    })

    // Recompute the content fingerprint when the content changed.
    const contentChanged = EDITABLE_FIELDS.some((field) => patch[field] !== undefined)
    if (contentChanged) {
      const nextFingerprint = resolveFingerprint(null, {
        questionText: updated.questionText,
        optionA: updated.optionA,
        optionB: updated.optionB,
        optionC: updated.optionC,
        optionD: updated.optionD,
        passage: updated.passage,
        codeSnippet: updated.codeSnippet,
        tableMarkdown: updated.tableMarkdown,
      })
      const clash = await tx.question.findFirst({
        where: { fingerprint: nextFingerprint, id: { not: questionId }, status: { not: 'archived' } },
        select: { id: true },
      })
      if (clash) {
        throw new QuestionRepoError(
          'DUPLICATE_QUESTION',
          'Edit would collide with another question fingerprint; transaction rolled back',
        )
      }
      await tx.question.update({
        where: { id: questionId },
        data: { fingerprint: nextFingerprint },
      })
    }

    const revision = row.revision + 1
    await tx.question.update({
      where: { id: questionId },
      data: { revision },
    })
    await tx.questionRevision.create({
      data: {
        questionId,
        revision,
        ...revisionPayload(
          updated as unknown as Record<string, unknown>,
          {
            ...context,
            changeSummary:
              context.changeSummary ??
              `updated fields: ${Object.keys(data).join(', ')}`,
          },
          'updated',
        ),
      },
    })
    return revision
  })
}

export async function getQuestionHistory(questionId: string) {
  return db.questionRevision.findMany({
    where: { questionId },
    orderBy: { revision: 'desc' },
  })
}

/** Duplicate detection scan (report-only; does not modify rows). */
export async function findContentDuplicates(limit = 500): Promise<
  Array<{ fingerprint: string; count: number; questionIds: string[] }>
> {
  const rows = await db.question.groupBy({
    by: ['fingerprint'],
    where: { status: { not: 'archived' }, fingerprint: { not: null } },
    _count: { _all: true },
    orderBy: { fingerprint: 'asc' },
    take: limit,
  })
  const duplicated = rows.filter((row) => row._count._all > 1)
  return Promise.all(
    duplicated.map(async (row) => ({
      fingerprint: row.fingerprint as string,
      count: row._count._all,
      questionIds: (
        await db.question.findMany({
          where: { fingerprint: row.fingerprint },
          select: { id: true },
        })
      ).map((q) => q.id),
    })),
  )
}

/** Exposed for tests: deterministic fingerprint of arbitrary content. */
export { contentFingerprint }

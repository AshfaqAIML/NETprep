/**
 * Versioned question-bank interchange format (Prompt 4 data management).
 *
 * One JSON document carries a bank plus its questions, including answer
 * material and provenance, so a bank can be exported from one environment
 * and imported into another with identical content. The document is
 * schema-versioned; an importer rejects schema versions it does not know.
 *
 * Import pipeline: validate document -> ensure bank -> per-question upsert by
 * questionCode with fingerprint duplicate detection -> append-only revision
 * snapshots -> idempotent by design (re-importing the same document is a
 * no-op that reports everything as duplicates/unchanged).
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '@/lib/cbt/audit'
import { contentFingerprint, resolveFingerprint } from './fingerprint'
import { ensureBankSchema } from './banks'

export const BANK_INTERCHANGE_SCHEMA_VERSION = 1

/** JSON-safe snapshot of a Prisma row (Dates -> ISO strings). */
function toJsonSnapshot(row: Record<string, unknown>): object {
  return JSON.parse(JSON.stringify(row)) as object
}

// ---------------------------------------------------------------------------
// Document schema
// ---------------------------------------------------------------------------

export const interchangeQuestionSchema = z.object({
  questionCode: z.string().trim().min(1),
  fingerprint: z.string().trim().min(1).optional(),
  questionText: z.string().trim().min(3),
  optionA: z.string().trim().min(1),
  optionB: z.string().trim().min(1),
  optionC: z.string().trim().min(1),
  optionD: z.string().trim().min(1),
  responseType: z.enum(['single', 'multiple', 'numeric']),
  correctAnswer: z.string().nullable().optional(),
  correctOptions: z.array(z.string().regex(/^[A-D]$/)).min(2).nullable().optional(),
  numericAnswer: z.number().finite().nullable().optional(),
  numericTolerance: z.number().min(0).nullable().optional(),
  numericToleranceMode: z.enum(['absolute', 'relative', 'none']).nullable().optional(),
  numericPrecision: z.number().int().min(0).max(12).nullable().optional(),
  explanation: z.string().trim().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  presentationType: z
    .enum(['text', 'passage', 'table', 'diagram', 'code', 'mathematical', 'data-interpretation'])
    .default('text'),
  passage: z.string().nullable().optional(),
  codeSnippet: z.string().nullable().optional(),
  tableMarkdown: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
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
  status: z.enum(['draft', 'review', 'published', 'archived']).default('review'),
})

export const bankInterchangeDocumentSchema = z.object({
  schemaVersion: z.literal(BANK_INTERCHANGE_SCHEMA_VERSION),
  exportedAt: z.string(),
  bank: ensureBankSchema,
  questions: z.array(interchangeQuestionSchema),
})

export type InterchangeQuestion = z.infer<typeof interchangeQuestionSchema>
export type BankInterchangeDocument = z.infer<typeof bankInterchangeDocumentSchema>
export type ExportedBank = BankInterchangeDocument['bank']

// ---------------------------------------------------------------------------
// Answer validation per response type (same invariants as question-repo)
// ---------------------------------------------------------------------------

export class BankInterchangeError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'BankInterchangeError'
    this.code = code
  }
}

/**
 * Pure structural check of a question's answer definition against its
 * response type. Returns the list of issues (empty = valid).
 */
export function interchangeAnswerIssues(
  question: InterchangeQuestion,
): string[] {
  const issues: string[] = []
  if (question.responseType === 'single') {
    if (!/^[A-D]$/.test(String(question.correctAnswer ?? ''))) {
      issues.push('single-response questions need correctAnswer A–D')
    }
  }
  if (question.responseType === 'multiple') {
    if (!question.correctOptions || question.correctOptions.length < 2) {
      issues.push('MSQ questions need at least two correctOptions')
    } else if (new Set(question.correctOptions).size !== question.correctOptions.length) {
      issues.push('correctOptions contains duplicates')
    }
  }
  if (question.responseType === 'numeric') {
    if (typeof question.numericAnswer !== 'number' || !Number.isFinite(question.numericAnswer)) {
      issues.push('NAT questions need a finite numericAnswer')
    }
  }
  return issues
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

const EXPORT_COLUMNS = {
  id: true,
  questionCode: true,
  fingerprint: true,
  questionText: true,
  optionA: true,
  optionB: true,
  optionC: true,
  optionD: true,
  responseType: true,
  correctAnswer: true,
  correctOptions: true,
  numericAnswer: true,
  numericTolerance: true,
  numericToleranceMode: true,
  numericPrecision: true,
  explanation: true,
  difficulty: true,
  presentationType: true,
  passage: true,
  codeSnippet: true,
  tableMarkdown: true,
  imageUrl: true,
  paper: true,
  syllabusUnit: true,
  topicId: true,
  gateSection: true,
  examName: true,
  subject: true,
  subtopic: true,
  cognitiveSkill: true,
  marks: true,
  tags: true,
  learningObjective: true,
  sourceType: true,
  source: true,
  sourceUrl: true,
  sourceReference: true,
  answerKeyRef: true,
  pyqYear: true,
  pyqSession: true,
  pyqShift: true,
  pyqQuestionNumber: true,
  pyqExamDate: true,
  pyqPaperId: true,
  status: true,
} as const

/**
 * Exports a bank and all of its questions (answers included — this document
 * is for backup, migration and admin review, never for candidate delivery).
 */
export async function exportBankDocument(bankCode: string): Promise<BankInterchangeDocument> {
  const bank = await db.questionBank.findUnique({ where: { code: bankCode } })
  if (!bank) throw new BankInterchangeError('BANK_NOT_FOUND', `Unknown bank: ${bankCode}`)

  const rows = await db.question.findMany({
    where: { bankId: bank.id },
    orderBy: [{ paper: 'asc' }, { questionCode: 'asc' }, { id: 'asc' }],
    select: EXPORT_COLUMNS,
  })

  const questions: InterchangeQuestion[] = rows.map((row) => ({
    questionCode: row.questionCode ?? `imported-${row.id}`,
    fingerprint: row.fingerprint ?? undefined,
    questionText: row.questionText,
    optionA: row.optionA,
    optionB: row.optionB,
    optionC: row.optionC,
    optionD: row.optionD,
    responseType: row.responseType as InterchangeQuestion['responseType'],
    correctAnswer: row.correctAnswer,
    correctOptions: row.correctOptions
      ? (JSON.parse(row.correctOptions) as string[])
      : null,
    numericAnswer: row.numericAnswer,
    numericTolerance: row.numericTolerance,
    numericToleranceMode: row.numericToleranceMode as InterchangeQuestion['numericToleranceMode'],
    numericPrecision: row.numericPrecision,
    explanation: row.explanation,
    difficulty: row.difficulty as InterchangeQuestion['difficulty'],
    presentationType: row.presentationType as InterchangeQuestion['presentationType'],
    passage: row.passage,
    codeSnippet: row.codeSnippet,
    tableMarkdown: row.tableMarkdown,
    imageUrl: row.imageUrl,
    paper: row.paper as InterchangeQuestion['paper'],
    syllabusUnit: row.syllabusUnit,
    topicId: row.topicId,
    gateSection: row.gateSection as InterchangeQuestion['gateSection'],
    examName: row.examName,
    subject: row.subject,
    subtopic: row.subtopic,
    cognitiveSkill: row.cognitiveSkill as InterchangeQuestion['cognitiveSkill'],
    marks: row.marks,
    tags: row.tags,
    learningObjective: row.learningObjective,
    sourceType: row.sourceType as InterchangeQuestion['sourceType'],
    source: row.source,
    sourceUrl: row.sourceUrl,
    sourceReference: row.sourceReference,
    answerKeyRef: row.answerKeyRef,
    pyqYear: row.pyqYear,
    pyqSession: row.pyqSession,
    pyqShift: row.pyqShift,
    pyqQuestionNumber: row.pyqQuestionNumber,
    pyqExamDate: row.pyqExamDate,
    pyqPaperId: row.pyqPaperId,
    status: row.status as InterchangeQuestion['status'],
  }))

  return {
    schemaVersion: BANK_INTERCHANGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    bank: {
      code: bank.code,
      name: bank.name,
      family: bank.family as 'UGC_NET' | 'GATE',
      subjectCode: bank.subjectCode,
      description: bank.description,
      status: bank.status as 'active' | 'frozen' | 'retired',
      sourceType: bank.sourceType as 'original' | 'licensed' | 'imported' | 'community',
      ownerId: bank.ownerId,
      metadata: (bank.metadata as Record<string, unknown>) ?? undefined,
    },
    questions,
  }
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

export interface ImportBankOptions {
  actorId?: string
  /** Status applied to newly created questions (default: from the document). */
  defaultStatus?: 'draft' | 'review'
  /** Reset verification when an existing row is updated (default true). */
  resetReview?: boolean
  /** Report without writing. */
  dryRun?: boolean
}

export interface ImportBankReport {
  bankCode: string
  bankId: string | null
  created: number
  updated: number
  duplicates: number
  rejected: Array<{ questionCode: string; reason: string }>
  dryRun: boolean
}

function answerColumns(question: InterchangeQuestion) {
  if (question.responseType === 'single') {
    return {
      responseType: 'single',
      correctAnswer: String(question.correctAnswer),
      correctOptions: null,
      numericAnswer: null,
      numericTolerance: null,
      numericToleranceMode: null,
      numericPrecision: null,
    }
  }
  if (question.responseType === 'multiple') {
    const sorted = [...new Set(question.correctOptions ?? [])].sort()
    return {
      responseType: 'multiple',
      correctAnswer: question.correctAnswer ?? sorted.join(','),
      correctOptions: JSON.stringify(sorted),
      numericAnswer: null,
      numericTolerance: null,
      numericToleranceMode: null,
      numericPrecision: null,
    }
  }
  return {
    responseType: 'numeric',
    // The column is NOT NULL: keep the string form as the legacy fallback.
    correctAnswer: String(question.numericAnswer),
    correctOptions: null,
    numericAnswer: question.numericAnswer,
    numericTolerance: question.numericTolerance ?? null,
    numericToleranceMode: question.numericToleranceMode ?? null,
    numericPrecision: question.numericPrecision ?? null,
  }
}

function importColumns(question: InterchangeQuestion, bankId: string, status: string) {
  return {
    questionCode: question.questionCode,
    fingerprint: resolveFingerprint(question.fingerprint, {
      questionText: question.questionText,
      optionA: question.optionA,
      optionB: question.optionB,
      optionC: question.optionC,
      optionD: question.optionD,
      passage: question.passage,
      codeSnippet: question.codeSnippet,
      tableMarkdown: question.tableMarkdown,
    }),
    questionText: question.questionText,
    optionA: question.optionA,
    optionB: question.optionB,
    optionC: question.optionC,
    optionD: question.optionD,
    explanation: question.explanation,
    difficulty: question.difficulty,
    presentationType: question.presentationType,
    paper: question.paper,
    syllabusUnit: question.syllabusUnit ?? null,
    topicId: question.topicId ?? null,
    gateSection: question.gateSection ?? null,
    examName: question.examName ?? null,
    subject: question.subject ?? null,
    subtopic: question.subtopic ?? null,
    cognitiveSkill: question.cognitiveSkill ?? null,
    marks: question.marks ?? null,
    tags: question.tags,
    learningObjective: question.learningObjective ?? null,
    sourceType: question.sourceType,
    source: question.source ?? null,
    sourceUrl: question.sourceUrl ?? null,
    sourceReference: question.sourceReference ?? null,
    answerKeyRef: question.answerKeyRef ?? null,
    isPYQ: question.sourceType === 'official_pyq' || question.sourceType === 'verified_pyq',
    pyqYear: question.pyqYear ?? null,
    pyqSession: question.pyqSession ?? null,
    pyqShift: question.pyqShift ?? null,
    pyqQuestionNumber: question.pyqQuestionNumber ?? null,
    pyqExamDate: question.pyqExamDate ?? null,
    pyqPaperId: question.pyqPaperId ?? null,
    status,
    bankId,
    ...answerColumns(question),
  }
}

/**
 * Validates and imports (or dry-runs) an interchange document.
 *
 * Upsert rule: an existing question with the same `questionCode` is updated
 * in place (and its revision snapshot chain grows); a question whose
 * fingerprint already exists under a *different* code is reported as a
 * duplicate and skipped unless the codes match.
 */
export async function importBankDocument(
  input: unknown,
  options: ImportBankOptions = {},
): Promise<ImportBankReport> {
  const parsed = bankInterchangeDocumentSchema.safeParse(input)
  if (!parsed.success) {
    throw new BankInterchangeError(
      'DOCUMENT_INVALID',
      `Interchange document failed schema validation: ${parsed.error.issues
        .slice(0, 5)
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ')}`,
    )
  }
  const document = parsed.data
  const report: ImportBankReport = {
    bankCode: document.bank.code,
    bankId: null,
    created: 0,
    updated: 0,
    duplicates: 0,
    rejected: [],
    dryRun: options.dryRun === true,
  }

  // Pre-validate every answer definition before touching the database.
  for (const question of document.questions) {
    const issues = interchangeAnswerIssues(question)
    if (issues.length > 0) {
      report.rejected.push({ questionCode: question.questionCode, reason: issues[0] })
    }
  }
  const importable = document.questions.filter(
    (question) => !report.rejected.some((r) => r.questionCode === question.questionCode),
  )

  if (report.dryRun) return report

  const bank = await db.questionBank.findUnique({ where: { code: document.bank.code } })
  let bankId = bank?.id ?? null
  if (!bankId) {
    const created = await db.questionBank.create({
      data: {
        code: document.bank.code,
        name: document.bank.name,
        family: document.bank.family,
        subjectCode: document.bank.subjectCode ?? null,
        description: document.bank.description,
        status: document.bank.status,
        sourceType: document.bank.sourceType,
        ownerId: document.bank.ownerId ?? null,
      },
    })
    bankId = created.id
    await recordExamAudit({
      actorId: options.actorId ?? 'system',
      action: 'bank.create',
      entityType: 'QuestionBank',
      entityId: created.id,
      payload: { code: created.code, imported: true },
    })
  }
  report.bankId = bankId

  for (const question of importable) {
    const columns = importColumns(question, bankId, options.defaultStatus ?? question.status)
    await db.$transaction(async (tx) => {
      const existing = await tx.question.findUnique({
        where: { questionCode: question.questionCode },
        select: { id: true, revision: true, fingerprint: true },
      })

      if (!existing) {
        const fingerprintClash = await tx.question.findFirst({
          where: {
            fingerprint: columns.fingerprint as string,
            status: { not: 'archived' },
          },
          select: { id: true, questionCode: true },
        })
        if (fingerprintClash) {
          report.duplicates += 1
          return
        }
        const created = await tx.question.create({
          data: { ...columns, revision: 1 },
        })
        await tx.questionRevision.create({
          data: {
            questionId: created.id,
            revision: 1,
            changeKind: 'imported',
            changeSummary: `imported into ${document.bank.code}`,
            actorId: options.actorId ?? 'system',
            source: 'import',
            snapshotJson: toJsonSnapshot(created as unknown as Record<string, unknown>),
          },
        })
        report.created += 1
        return
      }

      if (existing.fingerprint === columns.fingerprint) {
        // Identical content under the same code: idempotent no-op.
        report.duplicates += 1
        return
      }

      const resetReview = options.resetReview !== false
      const updated = await tx.question.update({
        where: { id: existing.id },
        data: {
          ...columns,
          status: resetReview ? 'review' : question.status,
          ...(resetReview
            ? {
                verified: false,
                verifiedAt: null,
                verificationStatus: 'unverified',
                reviewedBy: null,
                reviewNotes: null,
              }
            : {}),
          revision: { increment: 1 },
        },
      })
      await tx.questionRevision.create({
        data: {
          questionId: updated.id,
          revision: updated.revision,
          changeKind: 'imported',
          changeSummary: `re-imported with changed content into ${document.bank.code}`,
          actorId: options.actorId ?? 'system',
          source: 'import',
          snapshotJson: toJsonSnapshot(updated as unknown as Record<string, unknown>),
        },
      })
      report.updated += 1
    })
  }

  await recordExamAudit({
    actorId: options.actorId ?? 'system',
    actorRole: 'exam_admin',
    action: 'bank.import',
    entityType: 'QuestionBank',
    entityId: bankId,
    payload: {
      bankCode: document.bank.code,
      created: report.created,
      updated: report.updated,
      duplicates: report.duplicates,
      rejected: report.rejected.length,
    },
  })

  return report
}

/** Exposed for tests. */
export { contentFingerprint }

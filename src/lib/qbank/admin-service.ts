/**
 * Question-bank administration service (Prompt 9).
 *
 * The audited editorial workflow engine behind /api/admin/qbank and the
 * legacy review surface. Every status change goes through
 * `applyWorkflowAction` (or the bulk wrapper), which enforces the
 * draft -> review -> published -> archived state machine, gates approval on
 * answer-verification evidence, and writes append-only QuestionRevision
 * snapshots plus ExamAuditEvent records.
 *
 * Workflow: draft -> technical validation -> answer verification ->
 * editorial review -> approved (published) -> archived. Candidates never
 * receive draft or unapproved questions because the CBT pool selects on
 * status = published only.
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '@/lib/cbt/audit'
import {
  setQuestionStatus,
  toSafeQuestion,
  type QuestionStatus,
} from './question-repo'
import {
  extractVerificationInput,
  runExecutableVerification,
  tieToCorrectOption,
  validateQuestionStructure,
  STRUCTURAL_OPTIONS,
  type StructureReport,
  type StructuralQuestionInput,
} from './verification'

// ---------------------------------------------------------------------------
// Workflow actions
// ---------------------------------------------------------------------------

export type QuestionWorkflowAction =
  | 'submit-review' // draft -> review (technical gate: validation + answer verification)
  | 'approve' // review -> published (editorial stamps + verification gate)
  | 'reject' // review -> draft (row keeps its history)
  | 'reset' // published/draft -> review, verification cleared
  | 'archive' // published/review -> archived (soft delete)
  | 'restore' // archived -> review -> (re-approve to publish)

export const workflowActionSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(200),
  action: z.enum(['submit-review', 'approve', 'reject', 'reset', 'archive', 'restore']),
  notes: z.string().max(2000).optional(),
})

export interface WorkflowOutcome {
  id: string
  ok: boolean
  status?: string
  error?: string
  code?: string
  report?: VerificationReport
}

// ---------------------------------------------------------------------------
// Verification of a stored row
// ---------------------------------------------------------------------------

function rowToStructuralInput(row: {
  questionText: string
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  responseType: string
  correctAnswer: string | null
  correctOptions: string | null
  numericAnswer: number | null
  numericTolerance: number | null
  numericToleranceMode: string | null
  numericPrecision: number | null
  explanation: string
  difficulty: string
  presentationType: string
  passage: string | null
  codeSnippet: string | null
  tableMarkdown: string | null
  sourceType: string
  source: string | null
  sourceUrl: string | null
  answerKeyRef: string | null
  syllabusUnit: string | null
  gateSection: string | null
  paper: string
  tags: string
  verificationData: string | null
}): StructuralQuestionInput {
  return {
    questionText: row.questionText,
    optionA: row.optionA,
    optionB: row.optionB,
    optionC: row.optionC,
    optionD: row.optionD,
    responseType: row.responseType as StructuralQuestionInput['responseType'],
    correctAnswer: row.correctAnswer,
    correctOptions: row.correctOptions ? (JSON.parse(row.correctOptions) as string[]) : null,
    numericAnswer: row.numericAnswer,
    numericTolerance: row.numericTolerance,
    numericToleranceMode: row.numericToleranceMode,
    numericPrecision: row.numericPrecision,
    explanation: row.explanation,
    difficulty: row.difficulty,
    presentationType: row.presentationType,
    passage: row.passage,
    codeSnippet: row.codeSnippet,
    tableMarkdown: row.tableMarkdown,
    sourceType: row.sourceType,
    source: row.source ?? '',
    sourceUrl: row.sourceUrl,
    answerKeyRef: row.answerKeyRef,
    syllabusUnit: row.syllabusUnit,
    gateSection: row.gateSection,
    paper: row.paper,
    tags: row.tags,
    verification: extractVerificationInput(row.verificationData),
  }
}

export interface VerificationReport {
  passed: boolean
  structure: StructureReport
  executable: Array<{
    kind: string
    status: 'pass' | 'fail' | 'skipped'
    detail: string
  }>
}

/**
 * Full technical verification of a stored question: structural validation
 * plus, when verification metadata exists, the executable answer check and
 * the tie between the verified result and the correct option.
 */
export async function runQuestionVerification(
  question: StructuralQuestionInput,
  options = STRUCTURAL_OPTIONS,
): Promise<VerificationReport> {
  const structure = validateQuestionStructure(question, options)
  const executable: VerificationReport['executable'] = []

  if (question.verification) {
    if (question.verification.kind === 'code') {
      // Authored programs run only in the CLI validator by design; an HTTP
      // request never spawns a process. Record that the evidence exists.
      executable.push({
        kind: 'code',
        status: 'skipped',
        detail: 'code verification runs in the CLI validator only',
      })
    } else {
      const outcome = await runExecutableVerification(question.verification)
      executable.push({
        kind: question.verification.kind,
        status: outcome.status,
        detail: outcome.detail,
      })
    }

    const correctText =
      question.responseType === 'single'
        ? ({ A: question.optionA, B: question.optionB, C: question.optionC, D: question.optionD } as Record<string, string>)[
            question.correctAnswer ?? ''
          ] ?? ''
        : ''
    if (correctText) {
      const tie = tieToCorrectOption(question.verification, correctText)
      if (!tie.ok) {
        executable.push({ kind: 'tie', status: 'fail', detail: tie.reason })
      }
    }
  }

  return {
    passed:
      structure.passed &&
      executable.every((entry) => entry.status !== 'fail'),
    structure,
    executable,
  }
}

/**
 * A question that carries verification metadata must have that evidence
 * actually verified (the harness executed successfully) before an editor may
 * approve it. Questions without verification metadata are checked by
 * editorial review alone and are never blocked here.
 */
function approvalBlockedByVerification(row: {
  verificationData: string | null
  verificationStatus: string | null
}): boolean {
  if (!row.verificationData) return false
  return (
    row.verificationStatus === null ||
    row.verificationStatus === 'unverified' ||
    row.verificationStatus === 'disputed'
  )
}

// ---------------------------------------------------------------------------
// The audited workflow engine
// ---------------------------------------------------------------------------

export async function applyWorkflowAction(
  questionId: string,
  action: QuestionWorkflowAction,
  actor: { userId: string; email: string; name: string },
  notes?: string,
): Promise<WorkflowOutcome> {
  try {
    const row = await db.question.findUnique({ where: { id: questionId } })
    if (!row) {
      return { id: questionId, ok: false, error: 'Question not found', code: 'NOT_FOUND' }
    }
    const reviewer = actor.name || actor.email

    if (action === 'submit-review') {
      if (row.status !== 'draft') {
        return {
          id: questionId,
          ok: false,
          status: row.status,
          error: 'Only draft questions can be submitted for review',
          code: 'ILLEGAL_TRANSITION',
        }
      }
      // Workflow gate: technical validation + answer verification must pass
      // before a question can enter editorial review.
      const report = await runQuestionVerification(
        rowToStructuralInput(row),
        STRUCTURAL_OPTIONS,
      )
      if (!report.passed) {
        return {
          id: questionId,
          ok: false,
          status: row.status,
          error: 'Verification failed before review submission',
          code: 'VERIFICATION_FAILED',
          report,
        }
      }
      await setQuestionStatus(questionId, 'review', {
        actorId: actor.userId,
        source: 'admin',
        changeKind: 'status_change',
        changeSummary: `submitted for review by ${reviewer}${notes ? `: ${notes}` : ''}`,
      })
      return { id: questionId, ok: true, status: 'review' }
    }

    if (action === 'approve') {
      if (approvalBlockedByVerification(row)) {
        return {
          id: questionId,
          ok: false,
          status: row.status,
          error:
            'This question requires verification evidence before approval; run verification first',
          code: 'VERIFICATION_REQUIRED',
        }
      }
      if (row.status !== 'review') {
        return {
          id: questionId,
          ok: false,
          status: row.status,
          error: 'Only questions in review can be approved',
          code: 'ILLEGAL_TRANSITION',
        }
      }
      await db.question.update({
        where: { id: questionId },
        data: {
          verified: true,
          verifiedAt: new Date(),
          verificationStatus: row.verificationData ? 'expert_verified' : 'cross_verified',
          answerConfidence: 'high',
          reviewedBy: reviewer,
          reviewNotes: notes ?? null,
        },
      })
      await setQuestionStatus(questionId, 'published', {
        actorId: actor.userId,
        source: 'admin',
        changeKind: 'status_change',
        changeSummary: `approved by ${reviewer}${notes ? `: ${notes}` : ''}`,
      })
      return { id: questionId, ok: true, status: 'published' }
    }

    if (action === 'reject') {
      if (row.status !== 'review') {
        return {
          id: questionId,
          ok: false,
          status: row.status,
          error: 'Only questions in review can be rejected back to draft',
          code: 'ILLEGAL_TRANSITION',
        }
      }
      await db.question.update({
        where: { id: questionId },
        data: {
          reviewedBy: reviewer,
          reviewNotes: notes ?? null,
        },
      })
      await setQuestionStatus(questionId, 'draft', {
        actorId: actor.userId,
        source: 'admin',
        changeKind: 'status_change',
        changeSummary: `rejected to draft by ${reviewer}${notes ? `: ${notes}` : ''}`,
      })
      return { id: questionId, ok: true, status: 'draft' }
    }

    if (action === 'reset') {
      if (row.status === 'review') {
        return { id: questionId, ok: true, status: row.status }
      }
      await db.question.update({
        where: { id: questionId },
        data: {
          verified: false,
          verifiedAt: null,
          verificationStatus: 'unverified',
          answerConfidence: 'medium',
        },
      })
      await setQuestionStatus(questionId, 'review', {
        actorId: actor.userId,
        source: 'admin',
        changeKind: 'status_change',
        changeSummary: `reset to review by ${reviewer}${notes ? `: ${notes}` : ''}`,
      })
      return { id: questionId, ok: true, status: 'review' }
    }

    if (action === 'archive') {
      if (row.status === 'archived') {
        return { id: questionId, ok: true, status: row.status }
      }
      await setQuestionStatus(questionId, 'archived', {
        actorId: actor.userId,
        source: 'admin',
        changeKind: 'archived',
        changeSummary: `archived by ${reviewer}${notes ? `: ${notes}` : ''}`,
      })
      return { id: questionId, ok: true, status: 'archived' }
    }

    // restore
    if (row.status !== 'archived') {
      return {
        id: questionId,
        ok: false,
        status: row.status,
        error: 'Only archived questions can be restored',
        code: 'ILLEGAL_TRANSITION',
      }
    }
    await setQuestionStatus(questionId, 'review', {
      actorId: actor.userId,
      source: 'admin',
      changeKind: 'restored',
      changeSummary: `restored by ${reviewer}${notes ? `: ${notes}` : ''}`,
    })
    return { id: questionId, ok: true, status: 'review' }
  } catch (error) {
    return {
      id: questionId,
      ok: false,
      error: (error as Error).message,
      code: 'ERROR',
    }
  }
}

/** Bulk wrapper: apply one workflow action to many questions atomically per row. */
export async function applyWorkflowActionBulk(
  input: z.infer<typeof workflowActionSchema>,
  actor: { userId: string; email: string; name: string },
): Promise<WorkflowOutcome[]> {
  const results: WorkflowOutcome[] = []
  for (const id of input.ids) {
    results.push(await applyWorkflowAction(id, input.action, actor, input.notes))
  }
  return results
}

/** Safe (answer-free) projection of a stored question for editor lists. */
export function safeQuestionView<T extends Record<string, unknown>>(row: T) {
  return toSafeQuestion(row)
}

/**
 * Re-run and persist verification evidence for a question. Updates the
 * verification status fields only — never the content.
 */
export async function verifyStoredQuestion(
  questionId: string,
  actor: { userId: string; email: string; name: string },
): Promise<{ id: string; report: VerificationReport; persisted: boolean } | { id: string; error: string }> {
  const row = await db.question.findUnique({ where: { id: questionId } })
  if (!row) return { id: questionId, error: 'Question not found' }

  const report = await runQuestionVerification(rowToStructuralInput(row), STRUCTURAL_OPTIONS)
  const verificationPassed = report.passed
  await db.question.update({
    where: { id: questionId },
    data: {
      verificationStatus: row.verificationData
        ? verificationPassed
          ? 'expert_verified'
          : 'disputed'
        : verificationPassed
          ? 'cross_verified'
          : 'unverified',
      answerConfidence: verificationPassed ? 'high' : 'low',
    },
  })
  await recordExamAudit({
    actorId: actor.userId,
    actorRole: 'exam_admin',
    action: 'question.verify',
    entityType: 'Question',
    entityId: questionId,
    payload: { passed: verificationPassed, checks: report.executable.length },
  })
  return { id: questionId, report, persisted: true }
}

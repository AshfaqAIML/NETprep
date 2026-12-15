import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { recordExamAudit } from '@/lib/cbt/audit'
import { adminError, isActor, requireActor } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/cbt/exports — data export for the administrative control
 * centre (Prompt 21, module 13 + "export question-bank coverage and
 * performance reports"). CSV responses.
 *
 *   ?type=coverage   — per-profile question-bank coverage (banks, units,
 *                      deliverable counts) — `qbank.read`
 *   ?type=attempts   — submitted-attempt performance register (no candidate
 *                      email; roll number only) — `cbt.attempts.admin`
 *   ?type=defects    — question defect report register — `qbank.read`
 *
 * Every export is audited (actor + type + row count). Nothing is mutated.
 */
export const dynamic = 'force-dynamic'

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return ''
  const text = String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.join(','), ...rows.map((row) => row.map(csvEscape).join(','))]
  return lines.join('\r\n')
}

export async function GET(request: NextRequest) {
  try {
    const type = request.nextUrl.searchParams.get('type') ?? 'coverage'
    const exportPermission = type === 'attempts' ? 'cbt.attempts.admin' : 'qbank.read'
    const actor = await requireActor(request, exportPermission)
    if (!isActor(actor)) return actor

    const now = new Date()
    let filename = `cbt-${type}-${now.toISOString().slice(0, 10)}.csv`
    let csv = ''
    let rowCount = 0

    if (type === 'coverage') {
      // Coverage = per-bank deliverable counts by status (the operational
      // question: how many questions can each profile still allocate?).
      const perBank = await db.question.groupBy({
        by: ['bankId', 'status'],
        _count: { _all: true },
      })
      const bankMeta = new Map(
        (
          await db.questionBank.findMany({
            select: { id: true, code: true, name: true, family: true },
          })
        ).map((bank) => [bank.id, bank]),
      )
      csv = toCsv(
        ['bankCode', 'bankName', 'family', 'status', 'questions'],
        perBank
          .filter((row) => row.bankId !== null)
          .map((row) => {
            const meta = bankMeta.get(row.bankId as string)
            return [
              meta?.code ?? row.bankId,
              meta?.name ?? '',
              meta?.family ?? '',
              row.status,
              row._count._all,
            ]
          })
          .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      )
      rowCount = perBank.filter((row) => row.bankId !== null).length
    } else if (type === 'attempts') {
      const rows = await db.examAttempt.findMany({
        where: { status: 'submitted' },
        orderBy: { submittedAt: 'asc' },
        take: 5000,
        select: {
          id: true,
          candidateId: true,
          profileCode: true,
          profileFamily: true,
          examDefinitionId: true,
          startedAt: true,
          submittedAt: true,
          submittedReason: true,
          score: true,
          maxMarks: true,
          correctCount: true,
          incorrectCount: true,
          unansweredCount: true,
          answeredCount: true,
          totalQuestions: true,
          resultFlaggedAt: true,
        },
      })
      csv = toCsv(
        [
          'attemptId',
          'candidateId',
          'profileCode',
          'family',
          'managed',
          'startedAt',
          'submittedAt',
          'submittedReason',
          'score',
          'maxMarks',
          'correct',
          'incorrect',
          'unanswered',
          'answeredCount',
          'totalQuestions',
          'resultFlagged',
        ],
        rows.map((row) => [
          row.id,
          row.candidateId,
          row.profileCode,
          row.profileFamily,
          row.examDefinitionId !== null,
          row.startedAt.toISOString(),
          row.submittedAt?.toISOString() ?? '',
          row.submittedReason ?? '',
          row.score,
          row.maxMarks,
          row.correctCount,
          row.incorrectCount,
          row.unansweredCount,
          row.answeredCount,
          row.totalQuestions,
          row.resultFlaggedAt !== null,
        ]),
      )
      rowCount = rows.length
    } else if (type === 'defects') {
      const rows = await db.questionDefectReport.findMany({
        orderBy: { createdAt: 'asc' },
        take: 5000,
      })
      csv = toCsv(
        [
          'reportId',
          'questionId',
          'questionCode',
          'attemptId',
          'profileCode',
          'category',
          'status',
          'createdAt',
          'resolvedAt',
          'detail',
        ],
        rows.map((row) => [
          row.id,
          row.questionId,
          row.questionCode ?? '',
          row.attemptId ?? '',
          row.profileCode ?? '',
          row.category,
          row.status,
          row.createdAt.toISOString(),
          row.resolvedAt?.toISOString() ?? '',
          row.detail,
        ]),
      )
      rowCount = rows.length
    } else {
      return NextResponse.json({ error: `Unknown export type: ${type}` }, { status: 400 })
    }

    await recordExamAudit({
      actorId: actor.userId,
      actorRole: actor.platformRole ?? actor.role,
      action: 'admin.export',
      entityType: 'System',
      entityId: type,
      payload: { rows: rowCount },
    })

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    return adminError(error)
  }
}

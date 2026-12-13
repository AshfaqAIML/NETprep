import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { requireQbankActor } from '@/lib/qbank/admin-auth'
import { applyWorkflowAction, type QuestionWorkflowAction, type WorkflowOutcome } from '@/lib/qbank/admin-service'
import { db } from '@/lib/db'
import { toSafeQuestion } from '@/lib/qbank/question-repo'
import { adminError } from '@/lib/qbank/route-helpers'

/**
 * Legacy review-queue surface (Prompt 9 hardening).
 *
 * The queue read is staff-only now. The actions route through the audited
 * workflow engine instead of a raw updateMany:
 *   approve — verification-gated, editorial stamps, review -> published
 *   reject  — back to draft (the row keeps its history)
 *   reset   — back to review, verification cleared
 */
type ReviewAction = 'approve' | 'reject' | 'reset'

function parseVerification(value: string | null): unknown {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    await requireQbankActor(session, 'qbank.read')

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') ?? 'review'
    const unit = searchParams.get('unit')
    const batch = searchParams.get('batch')
    const search = searchParams.get('search')?.trim()
    const limit = Math.min(
      500,
      Math.max(1, Number.parseInt(searchParams.get('limit') ?? '200', 10) || 200),
    )

    const where: Record<string, unknown> = { status }
    if (unit) where.syllabusUnit = unit
    if (batch) where.batch = batch
    if (search) {
      where.OR = [
        { questionText: { contains: search, mode: 'insensitive' } },
        { questionCode: { contains: search, mode: 'insensitive' } },
        { tags: { contains: search, mode: 'insensitive' } },
        { topic: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    const [questions, statusGroups, unitGroups, batchGroups] = await Promise.all([
      db.question.findMany({
        where,
        orderBy: [
          { paper: 'asc' },
          { syllabusUnit: 'asc' },
          { questionCode: 'asc' },
        ],
        take: limit,
      }),
      db.question.groupBy({ by: ['status'], _count: { _all: true } }),
      db.question.groupBy({
        by: ['syllabusUnit'],
        where: { syllabusUnit: { not: null } },
        _count: { _all: true },
      }),
      db.question.groupBy({
        by: ['batch'],
        where: { batch: { not: null } },
        _count: { _all: true },
      }),
    ])

    return NextResponse.json({
      questions: questions.map((row) => ({
        ...toSafeQuestion(row),
        verification: parseVerification(row.verificationData),
      })),
      counts: {
        status: Object.fromEntries(statusGroups.map((row) => [row.status, row._count._all])),
        units: Object.fromEntries(unitGroups.map((row) => [row.syllabusUnit, row._count._all])),
        batches: Object.fromEntries(batchGroups.map((row) => [row.batch, row._count._all])),
      },
    })
  } catch (error) {
    return adminError(error)
  }
}

const ACTION_MAP: Record<ReviewAction, QuestionWorkflowAction> = {
  approve: 'approve',
  reject: 'reject',
  reset: 'reset',
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    const actor = await requireQbankActor(session, 'qbank.review')

    const body = (await request.json().catch(() => null)) as {
      action?: ReviewAction
      questionIds?: unknown
      ids?: unknown
      notes?: string
    } | null

    const action = body?.action
    if (!action || !(action in ACTION_MAP)) {
      return NextResponse.json(
        { error: 'action must be one of approve, reject, reset' },
        { status: 400 },
      )
    }
    const ids = Array.isArray(body?.questionIds)
      ? (body?.questionIds as string[])
      : Array.isArray(body?.ids)
        ? (body?.ids as string[])
        : []
    if (ids.length === 0 || ids.length > 200) {
      return NextResponse.json(
        { error: 'provide between 1 and 200 question ids' },
        { status: 400 },
      )
    }

    const results: WorkflowOutcome[] = []
    for (const id of ids) {
      const outcome = await applyWorkflowAction(id, ACTION_MAP[action], actor, body?.notes)
      results.push(outcome)
    }
    const succeeded = results.filter((result) => result.ok).length
    return NextResponse.json({
      results,
      summary: { total: results.length, succeeded, failed: results.length - succeeded },
    })
  } catch (error) {
    return adminError(error)
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { toSafeQuestion } from '@/lib/qbank/question-repo'
import { createQuestion } from '@/lib/qbank/question-repo'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { roleHas } from '@/lib/qbank/admin-auth'

/**
 * GET  /api/admin/qbank/questions — staff question list with filters.
 *      Answer material is stripped unless the actor holds qbank.answerKeys.
 * POST /api/admin/qbank/questions — create a draft through the audited repo.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const paper = searchParams.get('paper')
    const syllabusUnit = searchParams.get('syllabusUnit')
    const bankCode = searchParams.get('bank')
    const search = searchParams.get('search')?.trim()
    const limit = Math.min(
      500,
      Math.max(1, Number.parseInt(searchParams.get('limit') ?? '100', 10) || 100),
    )

    const where: Record<string, unknown> = {}
    if (status) where.status = status
    if (paper) where.paper = paper
    if (syllabusUnit) where.syllabusUnit = syllabusUnit
    if (bankCode) where.bank = { code: bankCode }
    if (search) {
      where.OR = [
        { questionText: { contains: search, mode: 'insensitive' } },
        { questionCode: { contains: search, mode: 'insensitive' } },
        { tags: { contains: search, mode: 'insensitive' } },
      ]
    }

    const questions = await db.question.findMany({
      where,
      orderBy: [{ paper: 'asc' }, { syllabusUnit: 'asc' }, { questionCode: 'asc' }],
      take: limit,
    })

    return NextResponse.json({
      questions: questions.map((row) => toSafeQuestion(row)),
      count: questions.length,
      answerKeysIncluded: roleHas(actor.role, 'qbank.answerKeys'),
    })
  } catch (error) {
    return adminError(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.author')
    if (!isActor(actor)) return actor

    const body = await request.json()
    const created = await createQuestion(body, {
      actorId: actor.userId,
      source: 'admin',
      changeKind: 'created',
      changeSummary: `created by ${actor.email}`,
    })
    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    return adminError(error)
  }
}

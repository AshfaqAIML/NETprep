import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { toSafeQuestion, createQuestion } from '@/lib/qbank/question-repo'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { roleHas } from '@/lib/qbank/admin-auth'
import { z } from 'zod'

/**
 * Administrative question-bank operations over the portable namespace.
 *
 * GET  /api/cbt/v1/admin/questions — staff question list with filters;
 *       answer material is stripped unless the actor holds qbank.answerKeys.
 * POST /api/cbt/v1/admin/questions — create a draft through the audited
 *       question repo.
 *
 * Authorization: a NETPrep staff session, or an identity assertion minted
 * with staff roles by a trusted issuer. Both go through requireV1Admin.
 */
const listQuerySchema = z.object({
  bank: z.string().optional(),
  status: z.string().optional(),
  paper: z.string().optional(),
  syllabusUnit: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
})

export async function GET(request: NextRequest) {
  try {
    const actor = await requireV1Admin(request, 'qbank.read')
    const query = listQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    )
    const where: Record<string, unknown> = {}
    if (query.status) where.status = query.status
    if (query.paper) where.paper = query.paper
    if (query.syllabusUnit) where.syllabusUnit = query.syllabusUnit
    if (query.bank) where.bank = { code: query.bank }
    if (query.search) {
      where.OR = [
        { questionText: { contains: query.search, mode: 'insensitive' } },
        { questionCode: { contains: query.search, mode: 'insensitive' } },
        { tags: { contains: query.search, mode: 'insensitive' } },
      ]
    }
    const questions = await db.question.findMany({
      where,
      orderBy: [{ paper: 'asc' }, { syllabusUnit: 'asc' }, { questionCode: 'asc' }],
      take: query.limit,
    })
    return v1Json(request, {
      questions: questions.map((row) => toSafeQuestion(row)),
      count: questions.length,
      answerKeysIncluded: roleHas(actor.role, 'qbank.answerKeys'),
    })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.author')
    // The question payload is validated by the audited question repo's
    // own zod contract (createQuestionSchema); invalid payloads surface
    // as 400 INVALID_REQUEST through the error mapper.
    const body: unknown = await request.json().catch(() => null)
    const outcome = await createQuestion(body)
    return v1Json(request, { question: outcome }, 201)
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

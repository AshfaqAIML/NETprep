import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  BankInterchangeError,
  importBankDocument,
} from '@/lib/qbank/interchange'
import { csvToQuestions } from '@/lib/qbank/spreadsheet'
import { db } from '@/lib/db'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * POST /api/admin/qbank/import — bulk import.
 *
 * Two lanes share one audited pipeline (validation, fingerprint duplicate
 * detection, append-only revisions):
 *  - JSON: the comprehensive versioned interchange document (schemaVersion 1)
 *  - CSV: the simple-field spreadsheet contract (single-response questions),
 *    imported into a bank chosen by `bankCode` in the request.
 *
 * Body: { format: 'json' | 'csv', bankCode?: string, defaultStatus?: 'draft'|'review', dryRun?: boolean, document?: object, csv?: string }
 */
const bodySchema = z.object({
  format: z.enum(['json', 'csv']),
  bankCode: z.string().trim().min(1).optional(),
  defaultStatus: z.enum(['draft', 'review']).optional(),
  dryRun: z.boolean().optional(),
  document: z.record(z.string(), z.unknown()).optional(),
  csv: z.string().min(1).optional(),
})

export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.import')
    if (!isActor(actor)) return actor

    const body = await request.json().catch(() => null)
    const parsed = bodySchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((issue) => issue.message).join('; ') },
        { status: 400 },
      )
    }
    const input = parsed.data

    if (input.format === 'json') {
      const report = await importBankDocument(input.document, {
        actorId: actor.userId,
        defaultStatus: input.defaultStatus,
        dryRun: input.dryRun,
      })
      return NextResponse.json(report)
    }

    if (!input.csv || !input.bankCode) {
      return NextResponse.json(
        { error: 'csv imports require both csv content and bankCode' },
        { status: 400 },
      )
    }

    let questions
    try {
      questions = csvToQuestions(input.csv)
    } catch (error) {
      return NextResponse.json(
        { error: `CSV parse failed — ${(error as Error).message}` },
        { status: 400 },
      )
    }
    if (questions.length === 0) {
      return NextResponse.json({ error: 'CSV contained no question rows' }, { status: 400 })
    }

    const bank = await db.questionBank.findUnique({ where: { code: input.bankCode } })
    if (!bank) {
      return NextResponse.json({ error: `Unknown question bank: ${input.bankCode}` }, { status: 404 })
    }

    const document = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      bank: {
        code: bank.code,
        name: bank.name,
        family: bank.family,
        ...(bank.subjectCode ? { subjectCode: bank.subjectCode } : {}),
        description: bank.description,
        status: bank.status,
        sourceType: bank.sourceType,
      },
      questions: questions.map((question) => ({
        ...question,
        status: input.defaultStatus ?? 'review',
      })),
    }
    const report = await importBankDocument(document, {
      actorId: actor.userId,
      defaultStatus: input.defaultStatus,
      dryRun: input.dryRun,
    })
    return NextResponse.json(report)
  } catch (error) {
    if (error instanceof BankInterchangeError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 400 },
      )
    }
    return adminError(error)
  }
}

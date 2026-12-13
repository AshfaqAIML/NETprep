/**
 * Question-bank repository (Prompt 4 / doc 07 §3).
 *
 * Banks are editorial/ownership containers: one question belongs to at most
 * one bank; `bankId = null` keeps the legacy global pool. Bulk assignment
 * (the backfill from the pre-bank era) is idempotent and audited.
 */

import { z } from 'zod'
import { db } from '@/lib/db'
import { recordExamAudit } from '@/lib/cbt/audit'

export const ensureBankSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'lowercase kebab-case bank code'),
  name: z.string().trim().min(1),
  family: z.enum(['UGC_NET', 'GATE']),
  subjectCode: z.string().trim().nullable().optional(),
  description: z.string().default(''),
  status: z.enum(['active', 'frozen', 'retired']).default('active'),
  sourceType: z.enum(['original', 'licensed', 'imported', 'community']).default('original'),
  ownerId: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
})

export type EnsureBankInput = z.infer<typeof ensureBankSchema>

export interface BankStats {
  bank: {
    id: string
    code: string
    name: string
    family: string
    subjectCode: string | null
    status: string
  }
  totals: { questions: number; deliverable: number }
  byStatus: Record<string, number>
  bySourceType: Record<string, number>
  byDifficulty: Record<string, number>
  byResponseType: Record<string, number>
}

export async function ensureBank(
  input: unknown,
  actorId = 'system',
): Promise<{ id: string; code: string; created: boolean }> {
  const bank = ensureBankSchema.parse(input)
  const existing = await db.questionBank.findUnique({ where: { code: bank.code } })
  if (existing) {
    const updated = await db.questionBank.update({
      where: { id: existing.id },
      data: {
        name: bank.name,
        family: bank.family,
        subjectCode: bank.subjectCode ?? null,
        description: bank.description,
        ownerId: bank.ownerId ?? existing.ownerId,
        ...(bank.metadata ? { metadata: bank.metadata as object } : {}),
      },
    })
    return { id: updated.id, code: updated.code, created: false }
  }
  const created = await db.questionBank.create({
    data: {
      code: bank.code,
      name: bank.name,
      family: bank.family,
      subjectCode: bank.subjectCode ?? null,
      description: bank.description,
      status: bank.status,
      sourceType: bank.sourceType,
      ownerId: bank.ownerId ?? null,
      ...(bank.metadata ? { metadata: bank.metadata as object } : {}),
    },
  })
  await recordExamAudit({
    actorId,
    action: 'bank.create',
    entityType: 'QuestionBank',
    entityId: created.id,
    payload: { code: created.code, family: created.family },
  })
  return { id: created.id, code: created.code, created: true }
}

export async function listBanks() {
  return db.questionBank.findMany({ orderBy: { code: 'asc' } })
}

/**
 * Audited bank lifecycle transitions (Prompt 9): active -> frozen ->
 * retired, with unfreeze allowed while not retired. Retirement is terminal —
 * retired banks keep their rows for audit and frozen-paper history.
 */
const BANK_TRANSITIONS: Record<string, readonly string[]> = {
  active: ['frozen', 'retired'],
  frozen: ['active', 'retired'],
  retired: [],
}

export async function setBankStatus(
  bankCode: string,
  next: 'active' | 'frozen' | 'retired',
  actorId = 'system',
): Promise<{ code: string; status: string }> {
  const bank = await db.questionBank.findUnique({ where: { code: bankCode } })
  if (!bank) throw new Error(`Unknown question bank: ${bankCode}`)

  const current = bank.status
  if (current === next) return { code: bank.code, status: current }
  if (!BANK_TRANSITIONS[current]?.includes(next)) {
    throw new Error(`Illegal bank status transition ${current} -> ${next}`)
  }

  const updated = await db.questionBank.update({
    where: { id: bank.id },
    data: { status: next },
  })
  await recordExamAudit({
    actorId,
    actorRole: 'exam_admin',
    action: `bank.${next === 'retired' ? 'retire' : next === 'frozen' ? 'freeze' : 'activate'}`,
    entityType: 'QuestionBank',
    entityId: bank.id,
    payload: { code: bank.code, from: current, to: next },
  })
  return { code: updated.code, status: updated.status }
}

export async function bankStats(bankCode: string): Promise<BankStats> {
  const bank = await db.questionBank.findUnique({ where: { code: bankCode } })
  if (!bank) throw new Error(`Unknown question bank: ${bankCode}`)

  const [byStatus, bySourceType, byDifficulty, byResponseType, total] =
    await Promise.all([
      db.question.groupBy({
        by: ['status'],
        where: { bankId: bank.id },
        _count: { _all: true },
      }),
      db.question.groupBy({
        by: ['sourceType'],
        where: { bankId: bank.id },
        _count: { _all: true },
      }),
      db.question.groupBy({
        by: ['difficulty'],
        where: { bankId: bank.id },
        _count: { _all: true },
      }),
      db.question.groupBy({
        by: ['responseType'],
        where: { bankId: bank.id },
        _count: { _all: true },
      }),
      db.question.count({ where: { bankId: bank.id } }),
    ])

  const toMap = (
    rows: Array<{ [key: string]: unknown } & { _count: { _all: number } }>,
    key: string,
  ): Record<string, number> =>
    Object.fromEntries(rows.map((row) => [String(row[key]), row._count._all]))

  return {
    bank: {
      id: bank.id,
      code: bank.code,
      name: bank.name,
      family: bank.family,
      subjectCode: bank.subjectCode,
      status: bank.status,
    },
    totals: {
      questions: total,
      deliverable:
        byStatus.find((row) => row.status === 'published')?._count._all ?? 0,
    },
    byStatus: toMap(byStatus, 'status'),
    bySourceType: toMap(bySourceType, 'sourceType'),
    byDifficulty: toMap(byDifficulty, 'difficulty'),
    byResponseType: toMap(byResponseType, 'responseType'),
  }
}

export interface AssignBanksInput {
  /** Target bank code. */
  bankCode: string
  /** Prisma `where` selection for questions to assign. */
  where: Record<string, unknown>
  /** Only move questions that are still in the legacy pool (bankId = null). */
  onlyUnassigned?: boolean
  actorId?: string
  /** Preview without writing. */
  dryRun?: boolean
}

export interface AssignBanksResult {
  bankCode: string
  assigned: number
  skipped: number
  dryRun: boolean
}

/**
 * Audited bulk move of questions into a bank regardless of their current
 * membership (unlike assignQuestionsToBank, which only fills the legacy
 * pool). Used by the unify rule in scripts/assign-banks.ts so a bank can
 * become the single owner of a question family without hand-written SQL.
 */
export async function moveQuestionsToBank(
  bankCode: string,
  where: Record<string, unknown>,
  actorId = 'system',
): Promise<{ bankCode: string; moved: number }> {
  const bank = await db.questionBank.findUnique({ where: { code: bankCode } })
  if (!bank) throw new Error(`Unknown question bank: ${bankCode}`)
  if (bank.status !== 'active') {
    throw new Error(`Bank ${bankCode} is ${bank.status}; move refused`)
  }

  const result = await db.question.updateMany({
    where: { ...where, bankId: { not: bank.id } } as never,
    data: { bankId: bank.id },
  })
  if (result.count > 0) {
    await recordExamAudit({
      actorId,
      actorRole: 'exam_admin',
      action: 'bank.unify',
      entityType: 'QuestionBank',
      entityId: bank.id,
      payload: { bankCode: bank.code, moved: result.count },
    })
  }
  return { bankCode: bank.code, moved: result.count }
}

/**
 * Audited, idempotent bulk assignment of legacy-pool questions into a bank.
 * Re-runs never move questions that already belong to another bank.
 */
export async function assignQuestionsToBank(
  input: AssignBanksInput,
): Promise<AssignBanksResult> {
  const bank = await db.questionBank.findUnique({ where: { code: input.bankCode } })
  if (!bank) throw new Error(`Unknown question bank: ${input.bankCode}`)
  if (bank.status !== 'active') {
    throw new Error(`Bank ${input.bankCode} is ${bank.status}; assignment refused`)
  }

  const where: Record<string, unknown> = { ...input.where }
  if (input.onlyUnassigned !== false) where.bankId = null

  const candidates = await db.question.findMany({
    where: where as never,
    select: { id: true },
  })

  if (input.dryRun) {
    return { bankCode: bank.code, assigned: 0, skipped: candidates.length, dryRun: true }
  }

  let assigned = 0
  if (candidates.length > 0) {
    const result = await db.question.updateMany({
      where: { id: { in: candidates.map((q) => q.id) }, bankId: null },
      data: { bankId: bank.id },
    })
    assigned = result.count
    if (assigned > 0) {
      await recordExamAudit({
        actorId: input.actorId ?? 'system',
        actorRole: 'exam_admin',
        action: 'bank.assign',
        entityType: 'QuestionBank',
        entityId: bank.id,
        payload: {
          bankCode: bank.code,
          assigned,
          selectionKeys: Object.keys(input.where),
        },
      })
    }
  }
  return {
    bankCode: bank.code,
    assigned,
    skipped: candidates.length - assigned,
    dryRun: false,
  }
}

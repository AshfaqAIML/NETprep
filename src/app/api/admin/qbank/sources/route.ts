import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'

/**
 * GET /api/admin/qbank/sources — the question source register: provenance
 * profile of the bank (source types, PYQ metadata completeness, named
 * sources) without leaking answer material.
 *
 * PYQ integrity rule: every previous-year question must carry year/session
 * and an answer-key reference; rows that claim PYQ status without that
 * metadata are surfaced as integrity exceptions.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const [bySourceType, pyqRows, sources, banks] = await Promise.all([
      db.question.groupBy({ by: ['sourceType'], _count: { _all: true } }),
      db.question.findMany({
        where: { OR: [{ sourceType: 'official_pyq' }, { sourceType: 'verified_pyq' }] },
        select: {
          questionCode: true,
          pyqYear: true,
          pyqSession: true,
          answerKeyRef: true,
          pyqPaperId: true,
          sourceUrl: true,
        },
        take: 500,
      }),
      db.question.groupBy({
        by: ['source'],
        _count: { _all: true },
        where: { source: { not: null } },
      }),
      db.questionBank.findMany({
        select: { code: true, sourceType: true, description: true },
        orderBy: { code: 'asc' },
      }),
    ])

    const integrityExceptions = pyqRows
      .filter(
        (row) =>
          row.pyqYear === null ||
          !row.pyqSession ||
          !row.answerKeyRef,
      )
      .map((row) => ({
        questionCode: row.questionCode,
        missing: [
          ...(row.pyqYear === null ? ['pyqYear'] : []),
          ...(!row.pyqSession ? ['pyqSession'] : []),
          ...(!row.answerKeyRef ? ['answerKeyRef'] : []),
        ],
      }))

    return NextResponse.json({
      bySourceType: Object.fromEntries(bySourceType.map((row) => [row.sourceType, row._count._all])),
      pyqTotal: pyqRows.length,
      integrityExceptions,
      namedSources: sources
        .map((row) => ({ source: row.source, count: row._count._all }))
        .sort((a, b) => b.count - a.count),
      banks,
    })
  } catch (error) {
    return adminError(error)
  }
}

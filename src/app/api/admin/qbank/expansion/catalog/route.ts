import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireActor, isActor, adminError } from '@/lib/qbank/route-helpers'
import { templateCatalog } from '@/lib/qbank/expansion/templates'
import { EXPANSION_MAX_BATCH } from '@/lib/qbank/expansion/service'

/**
 * GET /api/admin/qbank/expansion/catalog — the batch-creation catalogue:
 * templates (grouped by exam and bank), published exam profiles (step 2),
 * active banks, and the batch size ceiling.
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'qbank.read')
    if (!isActor(actor)) return actor

    const [profiles, banks] = await Promise.all([
      db.examProfileRecord.findMany({
        where: { status: 'published' },
        select: {
          code: true,
          family: true,
          subjectCode: true,
          examYear: true,
          version: true,
        },
        orderBy: [{ family: 'asc' }, { code: 'asc' }],
      }),
      db.questionBank.findMany({
        where: { status: 'active' },
        select: {
          code: true,
          name: true,
          family: true,
          subjectCode: true,
          description: true,
        },
        orderBy: { code: 'asc' },
      }),
    ])

    return NextResponse.json({
      templates: templateCatalog(),
      profiles,
      banks,
      maxBatchCount: EXPANSION_MAX_BATCH,
      note:
        'Every batch walks the controlled workflow: examination -> profile -> syllabus unit -> topic -> question type -> difficulty -> count -> generation, then the five stage gates before human review.',
    })
  } catch (error) {
    return adminError(error)
  }
}

import { NextRequest } from 'next/server'
import {
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'
import { requireV1Admin } from '@/lib/cbt/v1/admin'
import { db } from '@/lib/db'
import {
  examYearReleaseReadiness,
  listMaintenanceCycles,
} from '@/lib/cbt/maintenance'
import { MAINTENANCE_DOC } from '@/lib/cbt/maintenance'

/**
 * Maintenance overview: the single read a dashboard needs to render the
 * annual maintenance state (qbank.read).
 *
 * GET /api/cbt/v1/admin/maintenance/overview — open cycles with stage
 *      summaries, per-family/year record counts and the publication-gate
 *      readiness for the newest draft profile of each family.
 */
export async function GET(request: NextRequest) {
  try {
    await requireV1Admin(request, 'qbank.read')
    const family = request.nextUrl.searchParams.get('family') ?? undefined
    const cycles = await listMaintenanceCycles({ family })

    const [sources, changes, migrations, archives, revisions] = await Promise.all([
      db.officialSourceWatch.count(),
      db.syllabusChangeRecord.count(),
      db.questionMappingMigration.count(),
      db.examinationArchive.count(),
      db.resultRevision.count(),
    ])

    const drafts = await db.examProfileRecord.findMany({
      where: { status: 'draft' },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { code: true, version: true, family: true, examYear: true },
    })
    const readiness = await Promise.all(
      drafts.map(async (draft) => ({
        profile: `${draft.code}@${draft.version}`,
        ...(await examYearReleaseReadiness(draft.code, draft.examYear, draft.family)),
      })),
    )

    return v1Json(request, {
      cycles,
      records: { sources, changes, migrations, archives, resultRevisions: revisions },
      publicationGates: readiness,
      workflowDoc: MAINTENANCE_DOC,
    })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

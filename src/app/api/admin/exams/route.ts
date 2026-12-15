import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  adminError,
  isActor,
  parseBody,
  requireActor,
} from '@/lib/qbank/route-helpers'
import {
  builderCatalog,
  createManagedExam,
  listManagedExams,
} from '@/lib/exam-builder/managed-exams'
import { examBlueprintSchema } from '@/lib/exam-builder/blueprint'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/exams — the examination builder's listing with live stats.
 * (Add ?catalog=1 to fetch the form catalogue instead: base profiles, banks,
 * syllabus units, topics, PYQ years.)
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'examdef.read')
    if (!isActor(actor)) return actor

    if (request.nextUrl.searchParams.get('catalog') === '1') {
      return NextResponse.json(await builderCatalog())
    }
    return NextResponse.json({ exams: await listManagedExams() })
  } catch (error) {
    return adminError(error)
  }
}

const controlsSchema = z.object({
  visibility: z.enum(['public', 'link', 'staff']).optional(),
  availabilityStart: z.string().nullable().optional(),
  availabilityEnd: z.string().nullable().optional(),
  registrationRequired: z.boolean().optional(),
  registrationStart: z.string().nullable().optional(),
  registrationEnd: z.string().nullable().optional(),
  attemptLimit: z.number().int().nullable().optional(),
  resultRelease: z.enum(['auto', 'manual', 'scheduled']).optional(),
  resultReleaseAt: z.string().nullable().optional(),
})

const createSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(600).optional(),
  mode: z.string().optional(),
  blueprint: examBlueprintSchema,
  controls: controlsSchema.optional(),
})

/** POST /api/admin/exams — create a draft examination. */
export async function POST(request: NextRequest) {
  try {
    const actor = await requireActor(request, 'examdef.manage')
    if (!isActor(actor)) return actor
    const body = await parseBody(request, createSchema)
    if (body instanceof NextResponse) return body

    const exam = await createManagedExam(actor, {
      title: body.title,
      description: body.description,
      mode: body.mode as never,
      blueprint: body.blueprint as never,
      controls: body.controls,
    })
    return NextResponse.json({ exam }, { status: 201 })
  } catch (error) {
    return adminError(error)
  }
}

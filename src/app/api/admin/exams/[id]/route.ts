import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  adminError,
  isActor,
  parseBody,
  requireActor,
} from '@/lib/qbank/route-helpers'
import {
  getManagedExamDetail,
  updateManagedExam,
} from '@/lib/exam-builder/managed-exams'
import { examBlueprintSchema } from '@/lib/exam-builder/blueprint'

export const dynamic = 'force-dynamic'

/** GET /api/admin/exams/[id] — builder detail: blueprint, snapshot, stats, requirements. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'examdef.read')
    if (!isActor(actor)) return actor
    const { id } = await params
    return NextResponse.json({ exam: await getManagedExamDetail(id) })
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

const updateSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  description: z.string().max(600).optional(),
  blueprint: examBlueprintSchema.optional(),
  controls: controlsSchema.optional(),
})

/**
 * PATCH /api/admin/exams/[id] — edit a draft (blueprint) or the delivery
 * controls of a live exam. Blueprint edits of a published exam are rejected
 * with PROTECTED: the configuration is immutable once candidates hold it.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor(request, 'examdef.manage')
    if (!isActor(actor)) return actor
    const { id } = await params
    const body = await parseBody(request, updateSchema)
    if (body instanceof NextResponse) return body

    const exam = await updateManagedExam(actor, id, {
      title: body.title,
      description: body.description,
      ...(body.blueprint ? { blueprint: body.blueprint as never } : {}),
      controls: body.controls,
    })
    return NextResponse.json({ exam })
  } catch (error) {
    return adminError(error)
  }
}

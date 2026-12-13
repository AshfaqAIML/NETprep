/**
 * Shared helpers for the question-bank administration API routes
 * (Prompt 9): one auth gate, one error shape.
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import {
  QbankAdminError,
  requireQbankActor,
  type QbankActor,
  type QbankPermission,
} from './admin-auth'

export { QbankAdminError }

/**
 * Resolve the staff actor for a request or return a 401/403 response.
 * Usage: `const actor = await requireActor(request, 'qbank.read'); if (actor instanceof NextResponse) return actor;`
 */
export async function requireActor(
  _request: NextRequest,
  permission: QbankPermission,
): Promise<QbankActor | NextResponse> {
  try {
    const session = await getServerSession(authOptions)
    return await requireQbankActor(session, permission)
  } catch (error) {
    if (error instanceof QbankAdminError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return NextResponse.json({ error: 'Authorization failed' }, { status: 500 })
  }
}

export function isActor(value: QbankActor | NextResponse): value is QbankActor {
  return !(value instanceof NextResponse)
}

/** Uniform error mapping for the admin routes. */
export function adminError(error: unknown): NextResponse {
  if (error instanceof QbankAdminError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  const message = error instanceof Error ? error.message : 'Unexpected error'
  return NextResponse.json({ error: message }, { status: 500 })
}

/** Parse and validate a JSON body with a zod schema. */
export async function parseBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
): Promise<T | NextResponse> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues
          .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
          .join('; '),
      },
      { status: 400 },
    )
  }
  return parsed.data
}

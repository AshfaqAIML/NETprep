/**
 * Shared helpers for the administration API routes: one auth gate, one
 * error shape.
 *
 * Hardened for Prompt 19: every admin request additionally passes through
 * cross-origin (CSRF) enforcement for unsafe methods, a per-IP rate limit
 * on mutations, size-capped body parsing and the security audit trail.
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSessionSafe } from '@/lib/auth'
import {
  QbankAdminError,
  requireQbankActor,
  type AdminPermission,
  type QbankActor,
} from './admin-auth'
import { SecurityHttpError, securityErrorResponse } from '@/lib/security/errors'
import { assertSameOrigin, isUnsafeMethod } from '@/lib/security/csrf'
import { consumeRateLimit } from '@/lib/security/rate-limit'
import {
  clientIpFromHeaders,
  logSecurityEvent,
  userAgentFromHeaders,
} from '@/lib/security/audit'
import { bodySizeLimit, parseContentLength } from '@/lib/security/validation'

export { QbankAdminError }

function securityResponse(error: SecurityHttpError): NextResponse {
  const mapped = securityErrorResponse(error)
  if (mapped) return mapped
  return NextResponse.json({ error: 'Request rejected' }, { status: error.status })
}

/**
 * Resolve the staff actor for a request or return a 401/403/429 response.
 * Usage: `const actor = await requireActor(request, 'qbank.read'); if (!isActor(actor)) return actor;`
 */
export async function requireActor(
  request: NextRequest,
  permission: AdminPermission,
): Promise<QbankActor | NextResponse> {
  const ip = clientIpFromHeaders(request.headers)
  const userAgent = userAgentFromHeaders(request.headers)

  try {
    // Cross-origin (CSRF) enforcement for unsafe methods (Prompt 19).
    try {
      assertSameOrigin(request)
    } catch (error) {
      if (error instanceof SecurityHttpError) {
        void logSecurityEvent({
          category: 'csrf',
          action: 'csrf.rejected',
          outcome: 'denied',
          severity: 'warning',
          metadata: { route: request.nextUrl.pathname },
          ip,
          userAgent,
        })
        return securityResponse(error)
      }
      throw error
    }

    // Mutation rate limit for the administration surface (Prompt 19).
    if (isUnsafeMethod(request.method)) {
      const result = consumeRateLimit('admin.write', ip ?? 'unknown')
      if (!result.allowed) {
        const error = SecurityHttpError.rateLimit(result.retryAfterSec)
        void logSecurityEvent({
          category: 'abuse',
          action: 'rate_limit.tripped',
          outcome: 'denied',
          severity: 'warning',
          metadata: { preset: 'admin.write', route: request.nextUrl.pathname },
          ip,
          userAgent,
        })
        return securityResponse(error)
      }
    }

    const session = await getServerSessionSafe()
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
  const security = securityErrorResponse(error)
  if (security) return security
  if (error instanceof QbankAdminError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
  }
  console.error('[api/admin] unhandled error', error)
  const message = error instanceof Error ? error.message : 'Unexpected error'
  return NextResponse.json({ error: message }, { status: 500 })
}

/**
 * Parse and validate a JSON body with a zod schema under a request-size
 * cap (Prompt 19). Preset defaults to the admin cap; override per route.
 */
export async function parseBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
  preset: string = 'admin.default',
): Promise<T | NextResponse> {
  const limit = bodySizeLimit(preset)
  const contentLength = parseContentLength(request)
  if (contentLength !== null && contentLength > limit) {
    return securityResponse(SecurityHttpError.payloadTooLarge(limit))
  }

  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // Bodies that arrived without a Content-Length header are still checked
  // against the byte cap after reading.
  if (raw !== null && typeof raw === 'object' && contentLength === null) {
    const size = JSON.stringify(raw).length
    if (size > limit) {
      return securityResponse(SecurityHttpError.payloadTooLarge(limit))
    }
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

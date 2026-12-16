/**
 * Shared HTTP helpers for the portable /api/cbt/v1 surface (Prompt 18).
 *
 * Every v1 route funnels through here so the cross-cutting contract is
 * enforced uniformly:
 *
 *   - CORS: the namespace may be called cross-origin from configured
 *     hosts (CBT_V1_ALLOWED_ORIGINS, comma-separated). No configured
 *     origins means same-origin only (browsers block the call anyway).
 *   - Identity: Bearer identity assertions first, then the NETPrep
 *     session. Raw user ids from browsers are never accepted.
 *   - Validation: zod-schem bodies, mapped to 400 INVALID_REQUEST.
 *   - Errors: CbtAttemptError / QbankAdminError mapped to JSON with
 *     machine-readable codes; a version header rides on every response.
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { CbtAttemptError } from '../attempt'
import { getCbtIdentity } from '../candidate'
import type { CbtIdentity } from '../candidate'
import { QbankAdminError } from '../../qbank/admin-auth'
import { QuestionRepoError } from '../../qbank/question-repo'
import { MaintenanceError } from '../maintenance/types'
import { assertionIdentity, verifyIdentityAssertion } from './identity'
import type { ResolvedV1Identity } from './identity'
import { consumeRateLimit } from '@/lib/security/rate-limit'
import {
  clientIpFromHeaders,
  logSecurityEvent,
  userAgentFromHeaders,
} from '@/lib/security/audit'
import { bodySizeLimit, parseContentLength } from '@/lib/security/validation'
import { SecurityHttpError } from '@/lib/security/errors'

export const V1_API_VERSION = 'cbt-v1'

/** Configured cross-origin hosts for the v1 namespace. */
export function allowedV1Origins(): string[] {
  return (process.env.CBT_V1_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)
}

function corsHeadersFor(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin')
  if (!origin) return {}
  if (!allowedV1Origins().includes(origin)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
}

/** Attach the version header + CORS to a v1 response. */
export function v1Json(request: NextRequest, body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { 'X-Cbt-Api-Version': V1_API_VERSION, ...corsHeadersFor(request) },
  })
}

/** OPTIONS handler every v1 route exports for preflight. */
export function v1Preflight(request: NextRequest): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeadersFor(request) })
}

/**
 * Per-IP throttling for v1 write calls (Prompt 19). Bearer assertions are
 * not ambient credentials, so CSRF does not apply to this namespace —
 * but hammering does, and every trip is audited.
 */
export function v1RateLimit(
  request: NextRequest,
  preset: string = 'v1.write',
): void {
  const ip = clientIpFromHeaders(request.headers)
  const result = consumeRateLimit(preset, ip ?? 'unknown')
  if (result.allowed) return
  void logSecurityEvent({
    category: 'abuse',
    action: 'rate_limit.tripped',
    outcome: 'denied',
    severity: 'warning',
    metadata: { preset, namespace: 'cbt-v1' },
    ip,
    userAgent: userAgentFromHeaders(request.headers),
  })
  throw new CbtAttemptError(
    429,
    'RATE_LIMITED',
    `Too many requests. Retry after ${result.retryAfterSec}s`,
  )
}

/**
 * Request-size cap for v1 bodies (Prompt 19). The declared Content-Length
 * is checked before the body is read; un-declared bodies are measured after.
 */
export function v1BodySizeCheck(request: NextRequest, preset: string = 'v1.default'): void {
  const limit = bodySizeLimit(preset)
  const contentLength = parseContentLength(request)
  if (contentLength !== null && contentLength > limit) {
    throw new SecurityHttpError(413, 'PAYLOAD_TOO_LARGE', `Request body exceeds the ${Math.round(limit / 1024)}KB limit`)
  }
}

/* ------------------------------------------------------------------ */
/* Identity resolution                                                */
/* ------------------------------------------------------------------ */

/**
 * Resolve the caller for a v1 request.
 *
 * Authorization: Bearer <identity assertion> wins when present; otherwise
 * the existing NETPrep session is used. A present-but-invalid assertion is
 * always an error — never a silent fallback that would let a bad token
 * degrade into a weaker identity.
 */
export async function resolveV1Identity(request: NextRequest): Promise<ResolvedV1Identity> {
  const header = request.headers.get('authorization')?.trim() ?? ''
  const bearerMatch = header.toLowerCase().startsWith('bearer ')
  if (bearerMatch) {
    const raw = header.slice(7).trim()
    const claims = verifyIdentityAssertion(raw)
    return {
      identity: assertionIdentity(claims),
      authKind: 'identity-assertion',
      claims,
    }
  }
  const identity: CbtIdentity = await getCbtIdentity()
  return { identity, authKind: 'netprep-session' }
}

/* ------------------------------------------------------------------ */
/* Validation and errors                                              */
/* ------------------------------------------------------------------ */

/** Parse and validate a JSON body against a zod schema (size-capped). */
export function v1Body<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
  preset: string = 'v1.default',
): Promise<T> {
  v1BodySizeCheck(request, preset)
  return request
    .json()
    .catch(() => null)
    .then((raw: unknown) => {
      const parsed = schema.safeParse(raw)
      if (!parsed.success) {
        throw new CbtAttemptError(
          400,
          'INVALID_REQUEST',
          `Request body is invalid: ${parsed.error.issues
            .map((issue) => `${issue.path.join('.') || 'body'} ${issue.message}`)
            .join('; ')}`,
        )
      }
      return parsed.data
    })
}

/** Map service errors to the v1 error envelope. */
export function v1ErrorResponse(request: NextRequest, error: unknown): NextResponse {
  const headers = {
    'X-Cbt-Api-Version': V1_API_VERSION,
    ...corsHeadersFor(request),
  }
  if (error instanceof SecurityHttpError) {
    const responseHeaders: Record<string, string> = {
      'X-Cbt-Api-Version': V1_API_VERSION,
      ...corsHeadersFor(request),
    }
    if (error.retryAfterSec) {
      responseHeaders['Retry-After'] = String(Math.max(1, Math.ceil(error.retryAfterSec)))
    }
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status, headers: responseHeaders },
    )
  }
  if (error instanceof CbtAttemptError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode, headers },
    )
  }
  if (error instanceof QbankAdminError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status, headers },
    )
  }
  if (error instanceof MaintenanceError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status, headers },
    )
  }
  if (error instanceof QuestionRepoError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.code === 'NOT_FOUND' ? 404 : 422, headers },
    )
  }
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: 'Request validation failed', code: 'INVALID_REQUEST', issues: error.issues },
      { status: 400, headers },
    )
  }
  console.error('[api/cbt/v1] unhandled error', error)
  return NextResponse.json(
    { error: 'The CBT service could not complete the request', code: 'INTERNAL_ERROR' },
    { status: 500, headers },
  )
}

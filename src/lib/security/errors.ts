/**
 * Security-layer HTTP error type and response mapping (Prompt 19).
 *
 * Every guard failure raised by src/lib/security turns into a
 * SecurityHttpError and is rendered by `securityErrorResponse` with the
 * correct status, a stable machine-readable code and — for rate limits —
 * a Retry-After header. Callers combine this with their own error mappers.
 */

import { NextResponse } from 'next/server'

export class SecurityHttpError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfterSec?: number

  constructor(status: number, code: string, message: string, retryAfterSec?: number) {
    super(message)
    this.name = 'SecurityHttpError'
    this.status = status
    this.code = code
    this.retryAfterSec = retryAfterSec
  }

  static unauthenticated(message = 'Sign in to continue'): SecurityHttpError {
    return new SecurityHttpError(401, 'UNAUTHENTICATED', message)
  }

  static forbidden(message: string, code = 'FORBIDDEN'): SecurityHttpError {
    return new SecurityHttpError(403, code, message)
  }

  static csrf(reason = 'Cross-origin request rejected'): SecurityHttpError {
    return new SecurityHttpError(403, 'CSRF_ORIGIN_REJECTED', reason)
  }

  static rateLimit(retryAfterSec: number): SecurityHttpError {
    return new SecurityHttpError(
      429,
      'RATE_LIMITED',
      `Too many requests. Retry after ${retryAfterSec}s`,
      retryAfterSec,
    )
  }

  static payloadTooLarge(limitBytes: number): SecurityHttpError {
    return new SecurityHttpError(
      413,
      'PAYLOAD_TOO_LARGE',
      `Request body exceeds the ${Math.round(limitBytes / 1024)}KB limit`,
    )
  }

  static invalid(message = 'Invalid request body'): SecurityHttpError {
    return new SecurityHttpError(400, 'INVALID_REQUEST', message)
  }

  static conflict(code: string, message: string): SecurityHttpError {
    return new SecurityHttpError(409, code, message)
  }
}

/** Map a SecurityHttpError to its NextResponse, or null for other errors. */
export function securityErrorResponse(error: unknown): NextResponse | null {
  if (!(error instanceof SecurityHttpError)) return null
  const body = { error: error.message, code: error.code }
  if (error.retryAfterSec) {
    return NextResponse.json(body, {
      status: error.status,
      headers: { 'Retry-After': String(Math.max(1, Math.ceil(error.retryAfterSec))) },
    })
  }
  return NextResponse.json(body, { status: error.status })
}

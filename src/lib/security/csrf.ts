/**
 * CSRF and same-origin enforcement (Prompt 19).
 *
 * The session cookie is SameSite=Lax (pinned in the NextAuth cookie
 * options), which already stops cookies riding cross-site form posts. For
 * unsafe methods (POST/PATCH/PUT/DELETE) the guards additionally check the
 * browser-provided ambient headers:
 *
 *   - `Origin`, when present, must match the request host or the configured
 *     application origin (NEXT_PUBLIC_APP_URL / NEXTAUTH_URL);
 *   - otherwise `Sec-Fetch-Site`, when present, must be same-origin/none.
 *
 * Non-browser clients (no Origin and no Sec-Fetch-Site) pass — they carry
 * no ambient cookie credentials, so cross-site request forgery does not
 * apply to them; the Bearer-token v1 API is exempt by design.
 *
 * `createCsrfToken` + `constantTimeEqual` provide the double-submit token
 * primitive used by the embed/host integrations and exported for tests;
 * the in-app flows rely on the origin enforcement above plus NextAuth's own
 * CSRF token for authentication routes.
 */

import { randomBytes, timingSafeEqual } from 'node:crypto'
import { SecurityHttpError } from './errors'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function isUnsafeMethod(method: string): boolean {
  return !SAFE_METHODS.has(method.toUpperCase())
}

export function configuredAppOrigins(): string[] {
  const origins = new Set<string>()
  for (const raw of [process.env.NEXTAUTH_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!raw) continue
    try {
      origins.add(new URL(raw).origin.toLowerCase())
    } catch {
      // malformed configured origin — ignore
    }
  }
  return [...origins]
}

export function requestOrigin(request: Request): string | null {
  const raw = request.headers.get('origin')
  if (!raw || raw.trim().toLowerCase() === 'null') return null // "null" origin is never trusted
  try {
    return new URL(raw).origin.toLowerCase()
  } catch {
    return null
  }
}

/** The host this request was served on, honouring proxy headers. */
export function requestHostOrigin(request: Request): string | null {
  const forwardedHost = request.headers.get('x-forwarded-host')
  const host = (forwardedHost ?? request.headers.get('host'))?.split(',')[0]?.trim()
  if (!host) return null
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const scheme = proto ?? (host.startsWith('localhost:') || host.startsWith('127.0.0.1:') ? 'http' : 'https')
  return `${scheme}://${host}`.toLowerCase()
}

export interface OriginVerdict {
  ok: boolean
  reason?: 'origin-mismatch' | 'sec-fetch-site'
}

/**
 * Validate that an unsafe-method request originates from this deployment.
 * Safe methods always pass.
 */
export function verifySameOrigin(request: Request): OriginVerdict {
  if (!isUnsafeMethod(request.method)) return { ok: true }

  const allowed = new Set<string>([...configuredAppOrigins()])
  const hostOrigin = requestHostOrigin(request)
  if (hostOrigin) allowed.add(hostOrigin)

  const origin = requestOrigin(request)
  if (origin !== null) {
    return allowed.has(origin) ? { ok: true } : { ok: false, reason: 'origin-mismatch' }
  }

  const secFetchSite = request.headers.get('sec-fetch-site')
  if (secFetchSite) {
    const ok = secFetchSite === 'same-origin' || secFetchSite === 'none'
    return ok ? { ok: true } : { ok: false, reason: 'sec-fetch-site' }
  }

  // No browser ambient headers: a non-browser client without ambient
  // credentials. Nothing to forge — allow.
  return { ok: true }
}

/** Guard helper: throws the mapped 403 on cross-origin unsafe requests. */
export function assertSameOrigin(request: Request): void {
  const verdict = verifySameOrigin(request)
  if (!verdict.ok) {
    throw SecurityHttpError.csrf(
      verdict.reason === 'sec-fetch-site'
        ? 'Cross-site browser request rejected'
        : 'Cross-origin request rejected',
    )
  }
}

// ---------------------------------------------------------------------------
// Double-submit token primitive (defence in depth, exported for hosts)
// ---------------------------------------------------------------------------

export function createCsrfToken(): string {
  return randomBytes(32).toString('hex')
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  try {
    return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'))
  } catch {
    return false
  }
}

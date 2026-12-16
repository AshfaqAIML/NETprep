/**
 * CSRF and same-origin enforcement (Prompt 19).
 *
 * The session cookie is SameSite=Lax (pinned in the NextAuth cookie
 * options), which already stops cookies riding cross-site form posts. For
 * unsafe methods (POST/PATCH/PUT/DELETE) the guards additionally check the
 * browser-provided ambient headers, in this order:
 *
 *   - `Sec-Fetch-Site` same-origin/none — browsers enforce this value
 *     themselves and cross-site pages cannot forge it, so it is trusted
 *     even when a proxy rewrites the Host headers;
 *   - `Origin`, when present, must match a host the request was served on
 *     (Host / X-Forwarded-Host / X-Original-Host, compared as host+port) or
 *     the configured application origin (NEXT_PUBLIC_APP_URL / NEXTAUTH_URL);
 *   - otherwise any `Sec-Fetch-Site` value other than same-origin/none
 *     (same-site, cross-site) is rejected.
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

/**
 * Hostname extracted from a Host-header style value (`host[:port]`,
 * `[ipv6]:port`). The port is discarded: cookies ignore ports (RFC 6265), so
 * the hostname is the true cookie-sharing boundary a CSRF attack rides on.
 */
function hostnameOf(raw: string): string | null {
  const value = raw.trim().toLowerCase()
  if (!value) return null
  if (value.startsWith('[')) {
    // IPv6 literal: host ends at the closing bracket.
    const close = value.indexOf(']')
    return close === -1 ? value : value.slice(0, close + 1)
  }
  const colon = value.lastIndexOf(':')
  const hostname = colon > 0 ? value.slice(0, colon) : value
  return hostname.length > 0 ? hostname : null
}

/** Origin URL -> hostname. */
function originHostname(origin: string): string | null {
  try {
    return new URL(origin).hostname.toLowerCase()
  } catch {
    return null
  }
}

/**
 * Every hostname the request is known to have been served on: the forwarded
 * chain first (original client-facing host), then the direct Host header and
 * any X-Original-Host a gateway may add, and finally the hostname of the
 * request URL itself (the only carrier for in-memory Requests; Next.js
 * server requests derive it from the same headers). A proxy that rewrites
 * Host to an internal upstream name is the common preview-gateway shape.
 */
export function requestHostCandidates(request: Request): Set<string> {
  const candidates = new Set<string>()
  for (const header of ['x-forwarded-host', 'host', 'x-original-host']) {
    const raw = request.headers.get(header)
    if (!raw) continue
    for (const piece of raw.split(',')) {
      const hostname = hostnameOf(piece)
      if (hostname) candidates.add(hostname)
    }
  }
  try {
    const urlHostname = new URL(request.url).hostname.toLowerCase()
    if (urlHostname.length > 0) candidates.add(urlHostname)
  } catch {
    // unparsable URL — headers above are the source of truth
  }
  return candidates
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
 *
 * Browsers guarantee the Fetch-Metadata header `Sec-Fetch-Site` — a cross-site
 * page cannot forge `same-origin` — so it is consulted FIRST. This keeps
 * the guard correct behind preview gateways and reverse proxies that strip
 * or rewrite the public hostname (Host / X-Forwarded-Host end up as an
 * internal upstream name, making Origin-vs-host comparison impossible).
 *
 * When Sec-Fetch-Site is absent (older browsers, non-browser clients), the
 * Origin header is validated against every hostname the request is known to
 * have been served on — X-Forwarded-Host (all values), Host, X-Original-Host
 * — compared as bare hostnames (ports are ignored: cookies ignore them too,
 * so hostname equality is the real forgery boundary), so a wrong
 * X-Forwarded-Proto cannot reject a legitimate same-origin request; the
 * configured application origins (NEXT_PUBLIC_APP_URL / NEXTAUTH_URL) count
 * as matches as well.
 *
 * Safe methods always pass.
 */
export function verifySameOrigin(request: Request): OriginVerdict {
  if (!isUnsafeMethod(request.method)) return { ok: true }

  const secFetchSite = request.headers.get('sec-fetch-site')
  if (secFetchSite === 'same-origin' || secFetchSite === 'none') {
    return { ok: true }
  }

  const origin = requestOrigin(request)
  if (origin !== null) {
    const configured = configuredAppOrigins()
    if (configured.includes(origin)) return { ok: true }
    const hostname = originHostname(origin)
    if (hostname && requestHostCandidates(request).has(hostname)) {
      return { ok: true }
    }
    return { ok: false, reason: 'origin-mismatch' }
  }

  if (secFetchSite) {
    // same-site / cross-site without a verifiable Origin — reject.
    return { ok: false, reason: 'sec-fetch-site' }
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

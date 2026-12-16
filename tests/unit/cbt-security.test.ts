/**
 * CBT security layer unit tests (Prompt 19).
 *
 * Run: bun test tests/unit/cbt-security.test.ts
 *
 * Pure-function coverage for the platform RBAC matrix, the sliding-window
 * rate limiter, same-origin/CSRF enforcement, request-size caps, secure
 * cookie derivation and IP hashing. The DB-backed end-to-end security
 * audit lives in scripts/verify-cbt-security.ts.
 */

import { describe, expect, test, beforeEach } from 'bun:test'
import {
  normalizePlatformRole,
  permissionsForRole,
  roleHasPermission,
  ROLE_PERMISSIONS,
  isStaffRole,
} from '../../src/lib/security/roles.ts'
import {
  consumeRateLimit,
  effectiveRateLimitRules,
  parseOverrides,
  rateLimitEnabled,
  RATE_LIMIT_DEFAULTS,
  resetRateLimits as resetLimits,
} from '../../src/lib/security/rate-limit.ts'
import {
  assertSameOrigin,
  constantTimeEqual,
  createCsrfToken,
  requestHostCandidates,
  verifySameOrigin,
} from '../../src/lib/security/csrf.ts'
import {
  bodySizeLimit,
  readJsonBody,
} from '../../src/lib/security/validation.ts'
import { SecurityHttpError } from '../../src/lib/security/errors.ts'
import {
  isSecureCookieMode,
  pinnedCookieOptions,
  sessionCookieName,
} from '../../src/lib/security/cookies.ts'
import { hashIp } from '../../src/lib/security/audit.ts'
import { z } from 'zod'

// ---------------------------------------------------------------------------
// Role matrix
// ---------------------------------------------------------------------------

describe('platform RBAC matrix (Prompt 19)', () => {
  test('all six platform roles resolve and own non-empty permissions', () => {
    for (const role of [
      'super_admin',
      'exam_admin',
      'question_author',
      'question_reviewer',
      'candidate',
      'analyst',
    ]) {
      expect(permissionsForRole(role).length).toBeGreaterThan(0)
      expect(normalizePlatformRole(role)).toBe(role)
    }
  })

  test('legacy database roles map onto the platform model', () => {
    expect(normalizePlatformRole('admin')).toBe('super_admin')
    expect(normalizePlatformRole('reviewer')).toBe('question_reviewer')
    expect(normalizePlatformRole('student')).toBe('candidate')
    expect(normalizePlatformRole(null)).toBe('candidate')
    expect(normalizePlatformRole('unknown-garbage')).toBe('candidate')
  })

  test('granular separation: analyst never holds answer keys or mutations', () => {
    expect(roleHasPermission('analyst', 'qbank.read')).toBe(true)
    expect(roleHasPermission('analyst', 'qbank.answerKeys')).toBe(false)
    expect(roleHasPermission('analyst', 'qbank.author')).toBe(false)
    expect(roleHasPermission('analyst', 'qbank.lifecycle')).toBe(false)
    expect(roleHasPermission('analyst', 'examdef.manage')).toBe(false)
    expect(roleHasPermission('analyst', 'analytics.read')).toBe(true)
  })

  test('question author creates but never publishes or reviews', () => {
    expect(roleHasPermission('question_author', 'qbank.author')).toBe(true)
    expect(roleHasPermission('question_author', 'qbank.review')).toBe(false)
    expect(roleHasPermission('question_author', 'qbank.lifecycle')).toBe(false)
    expect(roleHasPermission('question_author', 'qbank.import')).toBe(false)
    expect(roleHasPermission('question_author', 'qbank.banks')).toBe(false)
  })

  test('examination administrator manages exams but not the bank lifecycle', () => {
    expect(roleHasPermission('exam_admin', 'examdef.manage')).toBe(true)
    expect(roleHasPermission('exam_admin', 'examdef.publish')).toBe(true)
    expect(roleHasPermission('exam_admin', 'examdef.results.release')).toBe(true)
    expect(roleHasPermission('exam_admin', 'qbank.banks')).toBe(false)
    expect(roleHasPermission('exam_admin', 'qbank.lifecycle')).toBe(false)
    expect(roleHasPermission('exam_admin', 'users.manage')).toBe(false)
  })

  test('candidate permissions are candidate self-service only', () => {
    expect(roleHasPermission('candidate', 'attempt.create')).toBe(true)
    expect(roleHasPermission('candidate', 'attempt.submit')).toBe(true)
    expect(roleHasPermission('candidate', 'qbank.read')).toBe(false)
    expect(roleHasPermission('candidate', 'examdef.manage')).toBe(false)
    expect(roleHasPermission('candidate', 'audit.read')).toBe(false)
  })

  test('legacy admin keeps every historical grant (super admin)', () => {
    // The pre-Prompt-19 admin surface: full qbank + exams + everything else.
    expect(roleHasPermission('admin', 'qbank.banks')).toBe(true)
    expect(roleHasPermission('admin', 'qbank.import')).toBe(true)
    expect(roleHasPermission('admin', 'qbank.lifecycle')).toBe(true)
    expect(roleHasPermission('admin', 'roles.assign')).toBe(true)
  })

  test('legacy reviewer keeps the historical qbank set exactly', () => {
    const reviewerPermissions = new Set(permissionsForRole('reviewer'))
    expect(reviewerPermissions.has('qbank.read')).toBe(true)
    expect(reviewerPermissions.has('qbank.answerKeys')).toBe(true)
    expect(reviewerPermissions.has('qbank.author')).toBe(true)
    expect(reviewerPermissions.has('qbank.verify')).toBe(true)
    expect(reviewerPermissions.has('qbank.review')).toBe(true)
    expect(reviewerPermissions.has('qbank.lifecycle')).toBe(false)
    expect(reviewerPermissions.has('qbank.import')).toBe(false)
    expect(reviewerPermissions.has('qbank.banks')).toBe(false)
  })

  test('reviewer is strictly between author and super admin', () => {
    const author = new Set(ROLE_PERMISSIONS.question_author)
    const reviewer = new Set(ROLE_PERMISSIONS.question_reviewer)
    for (const permission of author) {
      expect(reviewer.has(permission)).toBe(true)
    }
    expect(reviewer.has('qbank.review')).toBe(true)
    expect(reviewer.size).toBeGreaterThan(author.size)
    expect(ROLE_PERMISSIONS.super_admin.length).toBeGreaterThan(reviewer.size)
  })

  test('staff bypass roles exclude analyst and candidate', () => {
    expect(isStaffRole('admin')).toBe(true)
    expect(isStaffRole('reviewer')).toBe(true)
    expect(isStaffRole('exam_admin')).toBe(true)
    expect(isStaffRole('question_author')).toBe(true)
    expect(isStaffRole('analyst')).toBe(false)
    expect(isStaffRole('student')).toBe(false)
    expect(isStaffRole('demo-user')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Rate limiter
// ---------------------------------------------------------------------------

describe('sliding-window rate limiter', () => {
  beforeEach(() => {
    resetLimits()
  })

  test('permits up to the limit then denies with retry hints', () => {
    const rule = RATE_LIMIT_DEFAULTS['cbt.report']
    let last
    for (let index = 0; index < rule.limit; index += 1) {
      last = consumeRateLimit('cbt.report', 'ip-a', 1_000_000)
      expect(last.allowed).toBe(true)
    }
    expect(last!.remaining).toBe(0)
    const denied = consumeRateLimit('cbt.report', 'ip-a', 1_000_000)
    expect(denied.allowed).toBe(false)
    expect(denied.retryAfterSec).toBeGreaterThan(0)
    // another identity is unaffected (per-identity windows)
    expect(consumeRateLimit('cbt.report', 'ip-b', 1_000_000).allowed).toBe(true)
  })

  test('window slides: old hits expire and access returns', () => {
    const rule = RATE_LIMIT_DEFAULTS['cbt.report']
    const windowMs = rule.windowSec * 1000
    for (let index = 0; index < rule.limit; index += 1) {
      consumeRateLimit('cbt.report', 'ip-c', 1_000_000)
    }
    expect(consumeRateLimit('cbt.report', 'ip-c', 1_000_000).allowed).toBe(false)
    // one millisecond after the first hit leaves the window, it frees a slot
    expect(consumeRateLimit('cbt.report', 'ip-c', 1_000_000 + windowMs + 1).allowed).toBe(true)
  })

  test('env overrides retune presets', () => {
    process.env.RATE_LIMIT_OVERRIDES = 'cbt.report=2,60'
    try {
      expect(effectiveRateLimitRules()['cbt.report']).toEqual({ limit: 2, windowSec: 60 })
      expect(consumeRateLimit('cbt.report', 'ip-d', 5).allowed).toBe(true)
      expect(consumeRateLimit('cbt.report', 'ip-d', 6).allowed).toBe(true)
      expect(consumeRateLimit('cbt.report', 'ip-d', 7).allowed).toBe(false)
    } finally {
      delete process.env.RATE_LIMIT_OVERRIDES
    }
    expect(parseOverrides('a=10,60;b=bad,1;c=5,30')).toEqual({
      a: { limit: 10, windowSec: 60 },
      c: { limit: 5, windowSec: 30 },
    })
  })

  test('RATE_LIMIT_ENABLED=false disables enforcement', () => {
    process.env.RATE_LIMIT_ENABLED = 'false'
    try {
      expect(rateLimitEnabled()).toBe(false)
      const rule = RATE_LIMIT_DEFAULTS['cbt.submit']
      for (let index = 0; index < rule.limit + 5; index += 1) {
        expect(consumeRateLimit('cbt.submit', 'ip-e', 42).allowed).toBe(true)
      }
    } finally {
      delete process.env.RATE_LIMIT_ENABLED
    }
  })

  test('unknown presets fall back to the default window', () => {
    const result = consumeRateLimit('totally.unknown.preset', 'ip-f', 1)
    expect(result.allowed).toBe(true)
    expect(result.limit).toBe(RATE_LIMIT_DEFAULTS.default.limit)
  })
})

// ---------------------------------------------------------------------------
// CSRF / same-origin
// ---------------------------------------------------------------------------

function jsonRequest(
  method: string,
  headers: Record<string, string> = {},
): Request {
  return new Request('http://localhost:3000/api/exams/attempts', {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: method === 'GET' ? undefined : JSON.stringify({ profileCode: 'X' }),
  })
}

describe('same-origin enforcement', () => {
  test('safe methods always pass', () => {
    expect(verifySameOrigin(jsonRequest('GET')).ok).toBe(true)
    expect(verifySameOrigin(jsonRequest('HEAD')).ok).toBe(true)
  })

  test('same-origin POST passes', () => {
    const request = jsonRequest('POST', { origin: 'http://localhost:3000' })
    expect(verifySameOrigin(request).ok).toBe(true)
  })

  test('cross-origin POST is rejected (Origin header)', () => {
    const request = jsonRequest('POST', { origin: 'https://evil.example' })
    const verdict = verifySameOrigin(request)
    expect(verdict.ok).toBe(false)
    expect(verdict.reason).toBe('origin-mismatch')
    expect(() => assertSameOrigin(request)).toThrow(/Cross-origin request rejected/)
  })

  test('null Origin is treated as absent', () => {
    // but Sec-Fetch-Site still guards the browser case
    const request = jsonRequest('POST', { origin: 'null' })
    expect(verifySameOrigin(request).ok).toBe(true)
    const guarded = jsonRequest('POST', { origin: 'null', 'sec-fetch-site': 'cross-site' })
    expect(verifySameOrigin(guarded).ok).toBe(false)
  })

  test('Sec-Fetch-Site cross-site is rejected without Origin', () => {
    const request = jsonRequest('POST', { 'sec-fetch-site': 'cross-site' })
    const verdict = verifySameOrigin(request)
    expect(verdict.ok).toBe(false)
    expect(verdict.reason).toBe('sec-fetch-site')
  })

  test('Sec-Fetch-Site same-origin and none pass', () => {
    expect(verifySameOrigin(jsonRequest('POST', { 'sec-fetch-site': 'same-origin' })).ok).toBe(true)
    expect(verifySameOrigin(jsonRequest('POST', { 'sec-fetch-site': 'none' })).ok).toBe(true)
  })

  test('non-browser POST without ambient headers passes', () => {
    expect(verifySameOrigin(jsonRequest('POST')).ok).toBe(true)
  })

  test('configured application origins are accepted behind proxies', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://netprep-sandy.vercel.app'
    try {
      const proxied = new Request('https://netprep-sandy.vercel.app/api/exams/attempts', {
        method: 'POST',
        headers: {
          origin: 'https://netprep-sandy.vercel.app',
          'x-forwarded-host': 'netprep-sandy.vercel.app',
          'x-forwarded-proto': 'https',
        },
        body: '{}',
      })
      expect(verifySameOrigin(proxied).ok).toBe(true)
    } finally {
      delete process.env.NEXT_PUBLIC_APP_URL
    }
  })

  test('preview gateway that rewrites Host still accepts browser same-origin requests', () => {
    // Shape observed behind preview-chat-*.space-z.ai gateways: the public
    // hostname appears ONLY in Origin/Sec-Fetch-Site; Host and
    // X-Forwarded-Host are rewritten to an internal upstream name.
    const preview = new Request('http://internal.upstream.fcapp.run/api/exams/attempts', {
      method: 'POST',
      headers: {
        origin: 'https://preview-chat.example.space-z.ai',
        'sec-fetch-site': 'same-origin',
        host: 'internal.upstream.fcapp.run',
        'x-forwarded-host': 'internal.upstream.fcapp.run',
        'x-forwarded-proto': 'http',
      },
      body: '{}',
    })
    expect(verifySameOrigin(preview).ok).toBe(true)
  })

  test('a cross-site browser request through such a gateway is still rejected', () => {
    const attack = new Request('http://internal.upstream.fcapp.run/api/exams/attempts', {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        'sec-fetch-site': 'cross-site',
        host: 'internal.upstream.fcapp.run',
        'x-forwarded-host': 'internal.upstream.fcapp.run',
      },
      body: '{}',
    })
    const verdict = verifySameOrigin(attack)
    expect(verdict.ok).toBe(false)
    expect(verdict.reason).toBe('origin-mismatch')
    expect(() => assertSameOrigin(attack)).toThrow(/Cross-origin request rejected/)
  })

  test('Origin matching any forwarded host passes even with a wrong proto', () => {
    // TLS-terminating proxy forwards the public host but declares proto http;
    // the hostname (not scheme/port) is the cookie forgery boundary.
    const proxied = new Request('http://netprep.example/api/exams/attempts', {
      method: 'POST',
      headers: {
        origin: 'https://netprep.example',
        'x-forwarded-host': 'netprep.example',
        'x-forwarded-proto': 'http',
        host: 'localhost:3000',
      },
      body: '{}',
    })
    expect(verifySameOrigin(proxied).ok).toBe(true)
  })

  test('Origin matching the direct Host header passes regardless of scheme', () => {
    const request = jsonRequest('POST', {
      origin: 'https://localhost:3000',
      host: 'localhost:3000',
    })
    expect(verifySameOrigin(request).ok).toBe(true)
  })

  test('requestHostCandidates collects forwarded, direct and original hosts', () => {
    const request = new Request('http://upstream.internal/api', {
      method: 'POST',
      headers: {
        host: 'upstream.internal:3000',
        'x-forwarded-host': 'app.example.com, proxy.example.com',
        'x-original-host': 'original.example.com',
      },
      body: '{}',
    })
    expect(requestHostCandidates(request)).toEqual(
      new Set([
        'app.example.com',
        'proxy.example.com',
        'upstream.internal',
        'original.example.com',
      ]),
    )
  })

  test('double-submit tokens are random and compared in constant time', () => {
    const a = createCsrfToken()
    const b = createCsrfToken()
    expect(a).not.toBe(b)
    expect(a).toHaveLength(64)
    expect(constantTimeEqual(a, a)).toBe(true)
    expect(constantTimeEqual(a, b)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Request-size caps and body validation
// ---------------------------------------------------------------------------

const looseSchema = z.object({ profileCode: z.string() })

describe('request-size limits and input validation', () => {
  test('declared Content-Length over the preset cap is rejected unread', async () => {
    const limit = bodySizeLimit('cbt.start')
    const request = new Request('http://localhost:3000/x', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': String(limit + 1),
      },
      body: JSON.stringify({ profileCode: 'X' }),
    })
    await expect(readJsonBody(request, looseSchema, 'cbt.start')).rejects.toMatchObject({
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
    })
  })

  test('oversized bodies without Content-Length are caught after read', async () => {
    const limit = bodySizeLimit('cbt.start')
    const big = 'x'.repeat(limit + 1024)
    const request = new Request('http://localhost:3000/x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profileCode: big }),
    })
    await expect(readJsonBody(request, looseSchema, 'cbt.start')).rejects.toMatchObject({
      status: 413,
    })
  })

  test('invalid JSON maps to 400 INVALID_REQUEST', async () => {
    const request = new Request('http://localhost:3000/x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'not json at all {',
    })
    await expect(readJsonBody(request, looseSchema, 'default')).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_REQUEST',
    })
  })

  test('schema violations map to 400 with a field-level message', async () => {
    const request = new Request('http://localhost:3000/x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profileCode: 12345 }),
    })
    await expect(readJsonBody(request, looseSchema, 'default')).rejects.toMatchObject({
      status: 400,
    })
  })

  test('wrong content-type is refused', async () => {
    const request = new Request('http://localhost:3000/x', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'hello',
    })
    await expect(readJsonBody(request, looseSchema, 'default')).rejects.toMatchObject({
      status: 400,
    })
  })

  test('valid small bodies parse through the schema', async () => {
    const request = new Request('http://localhost:3000/x', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profileCode: 'UGC-NET-DEC-2026-P1' }),
    })
    expect(await readJsonBody(request, looseSchema, 'cbt.start')).toEqual({
      profileCode: 'UGC-NET-DEC-2026-P1',
    })
  })

  test('size presets are bounded and overridable', () => {
    process.env.BODY_SIZE_OVERRIDES = 'cbt.save=1024'
    try {
      expect(bodySizeLimit('cbt.save')).toBe(1024)
    } finally {
      delete process.env.BODY_SIZE_OVERRIDES
    }
    expect(bodySizeLimit('cbt.save')).toBe(262_144)
    expect(bodySizeLimit('unknown-preset')).toBe(bodySizeLimit('default'))
  })
})

// ---------------------------------------------------------------------------
// Cookies and IP hashing
// ---------------------------------------------------------------------------

describe('secure cookie handling', () => {
  test('development keeps plain cookies; HTTPS production pins Secure + __Secure-', () => {
    process.env.NODE_ENV = 'development'
    expect(isSecureCookieMode()).toBe(false)
    expect(sessionCookieName()).toBe('next-auth.session-token')

    process.env.NODE_ENV = 'production'
    process.env.NEXT_PUBLIC_APP_URL = 'https://netprep-sandy.vercel.app'
    try {
      expect(isSecureCookieMode()).toBe(true)
      expect(sessionCookieName()).toBe('__Secure-next-auth.session-token')
      const options = pinnedCookieOptions()
      expect(options.httpOnly).toBe(true)
      expect(options.sameSite).toBe('lax')
      expect(options.secure).toBe(true)
    } finally {
      delete process.env.NEXT_PUBLIC_APP_URL
      process.env.NODE_ENV = 'test'
    }
  })

  test('explicit http origin in production keeps cookies working over http', () => {
    process.env.NODE_ENV = 'production'
    process.env.NEXT_PUBLIC_APP_URL = 'http://intranet.example'
    try {
      expect(isSecureCookieMode()).toBe(false)
    } finally {
      delete process.env.NEXT_PUBLIC_APP_URL
      process.env.NODE_ENV = 'test'
    }
  })
})

describe('audit privacy', () => {
  test('client IPs are stored only as salted HMAC digests', () => {
    const hash = hashIp('203.0.113.9')
    expect(hash).not.toContain('203.0.113')
    expect(hash).toHaveLength(32)
    expect(hashIp('203.0.113.9')).toBe(hash) // deterministic
    expect(hashIp('198.51.100.4')).not.toBe(hash) // distinct per address
    expect(hashIp(null)).toBe(null)
  })
})

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

describe('security error responses', () => {
  test('429 responses carry Retry-After', async () => {
    const error = SecurityHttpError.rateLimit(30)
    const { NextResponse } = await import('next/server')
    const { securityErrorResponse } = await import('../../src/lib/security/errors.ts')
    const response = securityErrorResponse(error)!
    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe('30')
    expect(securityErrorResponse(new Error('unrelated'))).toBe(null)
  })
})

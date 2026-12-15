import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  registerUser,
  validatePasswordPolicy,
} from '@/lib/auth'
import { SecurityHttpError, securityErrorResponse } from '@/lib/security/errors'
import { assertSameOrigin } from '@/lib/security/csrf'
import { consumeRateLimit } from '@/lib/security/rate-limit'
import { readJsonBody } from '@/lib/security/validation'
import {
  clientIpFromHeaders,
  logSecurityEvent,
  userAgentFromHeaders,
} from '@/lib/security/audit'

const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .min(3)
    .max(254)
    .email('a valid email address is required')
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(256),
  name: z.string().trim().max(80).optional(),
})

/**
 * POST /api/auth/register
 * Body: { email, password, name? }
 *
 * Prompt 19 hardening: cross-origin enforcement, per-IP rate limiting,
 * a strict request-size cap, zod validation, an explicit password policy
 * (8-128 characters) and audit events on every outcome. Account
 * enumeration through the 409 is an accepted, rate-limited trade-off
 * (see docs/cbt/31-security-hardening.md).
 */
export async function POST(req: NextRequest) {
  const ip = clientIpFromHeaders(req.headers)
  const userAgent = userAgentFromHeaders(req.headers)

  try {
    assertSameOrigin(req)
  } catch (error) {
    if (error instanceof SecurityHttpError) {
      void logSecurityEvent({
        category: 'csrf',
        action: 'csrf.rejected',
        outcome: 'denied',
        severity: 'warning',
        ip,
        userAgent,
      })
      return securityErrorResponse(error)!
    }
  }

  // Abuse prevention: registration is capped per client address.
  const limiter = consumeRateLimit('auth.register', ip ?? 'unknown')
  if (!limiter.allowed) {
    const error = SecurityHttpError.rateLimit(limiter.retryAfterSec)
    void logSecurityEvent({
      category: 'abuse',
      action: 'rate_limit.tripped',
      outcome: 'denied',
      severity: 'warning',
      metadata: { preset: 'auth.register' },
      ip,
      userAgent,
    })
    return securityErrorResponse(error)!
  }

  try {
    const body = await readJsonBody(req, registerSchema, 'auth.register')

    const policyError = validatePasswordPolicy(body.password)
    if (policyError) {
      return NextResponse.json({ error: policyError }, { status: 400 })
    }

    const user = await registerUser(body.email, body.password, body.name)

    void logSecurityEvent({
      category: 'auth',
      action: 'auth.register',
      outcome: 'allowed',
      actorId: user.id,
      actorRole: user.role,
      ip,
      userAgent,
    })

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
      },
      { status: 201 },
    )
  } catch (e: any) {
    if (e instanceof SecurityHttpError) {
      return securityErrorResponse(e)!
    }
    if (e?.message === 'Email already registered') {
      void logSecurityEvent({
        category: 'auth',
        action: 'auth.register.conflict',
        outcome: 'denied',
        severity: 'info',
        ip,
        userAgent,
      })
      return NextResponse.json({ error: e.message }, { status: 409 })
    }
    console.error('[api/auth/register] error', e)
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 })
  }
}

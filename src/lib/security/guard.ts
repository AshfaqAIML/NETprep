/**
 * Route guard composition (Prompt 19).
 *
 * `guardRequest` is the single entry point routes use to run a request
 * through the security pipeline before touching domain logic:
 *
 *   cross-origin check (unsafe methods)
 *     -> configurable rate limit (per-IP or per-user)
 *     -> session/identity resolution (NextAuth session or demo fallback)
 *     -> optional required permission (six-role granular matrix, DB-backed)
 *     -> optional audit event on success
 *
 * Every denial is audited (SecurityAuditLog) before the error response is
 * returned, so attempts at CSRF, hammering, privilege escalation and IDOR
 * leave a trail. Success paths continue with the resolved identity.
 */

import { NextResponse } from 'next/server'
import type { Session } from 'next-auth'
import { getServerSessionSafe } from '@/lib/auth'
import { db } from '@/lib/db'
import { SecurityHttpError, securityErrorResponse } from './errors'
import { assertSameOrigin } from './csrf'
import { consumeRateLimit } from './rate-limit'
import {
  clientIpFromHeaders,
  logSecurityEvent,
  userAgentFromHeaders,
} from './audit'
import {
  normalizePlatformRole,
  roleHasPermission,
  type PlatformPermission,
  type PlatformRole,
} from './roles'

export interface ResolvedSecurityIdentity {
  userId: string
  platformRole: PlatformRole
  dbRole: string | null
  sessionEmail: string | null
  kind: 'session' | 'demo'
  /** Raw NextAuth session when present (typed loosely for callers that need it). */
  session: Session | null
  ip: string | null
  userAgent: string | null
}

export interface GuardOptions {
  /** Rate-limit preset key (see security/rate-limit). Omit for no limiting. */
  rateLimit?: string
  /** Key the limiter by resolved user instead of client IP (post-auth limits). */
  rateLimitIdentity?: 'ip' | 'user'
  /** Reject the shared demo identity: a real session is mandatory (admin routes). */
  requireSession?: boolean
  /** Permission the resolved role must hold (checked against the DB role). */
  permission?: PlatformPermission
  targetKind?: string
  targetId?: string
  /** Audit event recorded when the guard passes (category defaults to 'admin'). */
  auditAction?: string
  auditCategory?: 'admin' | 'exams' | 'session' | 'auth'
  auditMetadata?: Record<string, unknown>
}

export type GuardOutcome =
  | { ok: true; identity: ResolvedSecurityIdentity }
  | { ok: false; response: NextResponse }

interface RequestContext {
  ip: string | null
  userAgent: string | null
}

async function resolveIdentity(
  ctx: RequestContext,
  withDbRole: boolean,
): Promise<ResolvedSecurityIdentity> {
  const session = await getServerSessionSafe().catch(() => null)
  const sessionUser = session?.user as { id?: unknown; email?: unknown } | undefined

  if (sessionUser && typeof sessionUser.id === 'string' && sessionUser.id.length > 0) {
    const sessionEmail =
      typeof sessionUser.email === 'string' && sessionUser.email.length > 0
        ? sessionUser.email.toLowerCase()
        : null
    let dbRole: string | null = null
    if (withDbRole || sessionEmail) {
      const user = sessionEmail
        ? await db.user.findUnique({ where: { email: sessionEmail }, select: { role: true } }).catch(() => null)
        : null
      // The database role always wins over any claim inside the JWT.
      dbRole = user?.role ?? null
    }
    // userId comes exclusively from the verified session token.
    return {
      userId: sessionUser.id,
      platformRole: normalizePlatformRole(dbRole ?? 'demo'),
      dbRole,
      sessionEmail,
      session,
      kind: 'session',
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    }
  }

  // Shared demo identity (no AUTH_SECRET configured): candidate-tier.
  return {
    userId: 'demo-user',
    platformRole: normalizePlatformRole('demo'),
    dbRole: null,
    sessionEmail: null,
    session: null,
    kind: 'demo',
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  }
}

function denial(
  error: unknown,
  ctx: RequestContext,
  identity: ResolvedSecurityIdentity | null,
  action: string,
  opts: GuardOptions,
  extra?: Record<string, unknown>,
): GuardOutcome {
  const mapped = securityErrorResponse(error)
  if (mapped) {
    void logSecurityEvent({
      category: categoryForDenial(error),
      action,
      outcome: 'denied',
      severity: 'warning',
      actorId: identity?.userId ?? 'anonymous',
      actorRole: identity?.platformRole ?? 'unauthenticated',
      targetKind: opts.targetKind,
      targetId: opts.targetId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { ...(opts.auditMetadata ?? {}), ...(extra ?? {}) },
    })
    return { ok: false, response: mapped }
  }
  // Unknown error: 500 without leaking internals, audited as an error event.
  void logSecurityEvent({
    category: 'session',
    action: `${action}.error`,
    outcome: 'error',
    severity: 'warning',
    actorId: identity?.userId ?? 'anonymous',
    ip: ctx.ip,
    userAgent: ctx.userAgent,
  })
  return {
    ok: false,
    response: NextResponse.json({ error: 'The request could not be processed' }, { status: 500 }),
  }
}

function categoryForDenial(
  error: unknown,
): 'auth' | 'csrf' | 'abuse' | 'authorization' | 'session' {
  if (error instanceof SecurityHttpError) {
    if (error.code === 'CSRF_ORIGIN_REJECTED') return 'csrf'
    if (error.code === 'RATE_LIMITED') return 'abuse'
    if (error.code === 'PAYLOAD_TOO_LARGE') return 'abuse'
    if (error.code === 'UNAUTHENTICATED') return 'auth'
    return 'authorization'
  }
  return 'session'
}

export async function guardRequest(
  request: Request,
  opts: GuardOptions = {},
): Promise<GuardOutcome> {
  const ctx: RequestContext = {
    ip: clientIpFromHeaders(request.headers),
    userAgent: userAgentFromHeaders(request.headers),
  }

  let identity: ResolvedSecurityIdentity | null = null

  try {
    // 1) Cross-origin (CSRF) enforcement for unsafe methods.
    try {
      assertSameOrigin(request)
    } catch (error) {
      return denial(error, ctx, null, 'csrf.rejected', opts)
    }

    // 2) Rate limiting.
    if (opts.rateLimit) {
      if (opts.rateLimitIdentity === 'user') {
        identity = await resolveIdentity(ctx, Boolean(opts.permission || opts.requireSession))
      }
      const limiterIdentity =
        opts.rateLimitIdentity === 'user' && identity ? identity.userId : (ctx.ip ?? 'unknown')
      const result = consumeRateLimit(opts.rateLimit, limiterIdentity)
      if (!result.allowed) {
        return denial(
          SecurityHttpError.rateLimit(result.retryAfterSec),
          ctx,
          identity,
          'rate_limit.tripped',
          opts,
          { preset: opts.rateLimit, retryAfterSec: result.retryAfterSec },
        )
      }
    }

    // 3) Identity + optional session/permission requirements.
    if (!identity) {
      identity = await resolveIdentity(ctx, Boolean(opts.permission || opts.requireSession))
    }

    if (opts.requireSession && identity.kind !== 'session') {
      return denial(
        SecurityHttpError.unauthenticated(),
        ctx,
        identity,
        'auth.session_required',
        opts,
      )
    }

    if (opts.permission && !roleHasPermission(identity.dbRole ?? 'demo', opts.permission)) {
      return denial(
        SecurityHttpError.forbidden(
          `Your role (${identity.platformRole}) does not include ${opts.permission}`,
        ),
        ctx,
        identity,
        'authorization.denied',
        opts,
        { permission: opts.permission },
      )
    }
  } catch (error) {
    return denial(error, ctx, identity, 'guard.unhandled', opts)
  }

  // 4) Optional success audit.
  if (opts.auditAction) {
    void logSecurityEvent({
      category: opts.auditCategory ?? 'exams',
      action: opts.auditAction,
      outcome: 'allowed',
      actorId: identity.userId,
      actorRole: identity.platformRole,
      targetKind: opts.targetKind,
      targetId: opts.targetId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: opts.auditMetadata,
    })
  }

  return { ok: true, identity }
}

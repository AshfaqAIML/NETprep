/**
 * Platform security audit trail (Prompt 19).
 *
 * `logSecurityEvent` appends an immutable row to SecurityAuditLog for every
 * security-relevant decision: authentication outcomes, authorization
 * denials, CSRF/origin rejections, rate-limit trips, oversized-request
 * refusals, session lifecycle events and administrative actions.
 *
 * Privacy and hygiene rules:
 *   - client IP addresses are never stored raw; only a salted HMAC digest
 *     (hashIp) is persisted, so the log cannot become a tracking database;
 *   - request bodies, passwords and answer keys are never written;
 *   - logging is best-effort: an audit failure must never take the guarded
 *     request down, so failures are reported to the console instead.
 */

import { createHmac } from 'node:crypto'
import { db } from '@/lib/db'

export type SecurityEventCategory =
  | 'auth'
  | 'authorization'
  | 'session'
  | 'csrf'
  | 'abuse'
  | 'integrity'
  | 'admin'
  | 'exams'

export type SecurityEventOutcome = 'allowed' | 'denied' | 'error'
export type SecurityEventSeverity = 'info' | 'warning' | 'critical'

export interface SecurityEventInput {
  category: SecurityEventCategory
  action: string
  outcome?: SecurityEventOutcome
  severity?: SecurityEventSeverity
  actorId?: string
  actorRole?: string
  targetKind?: string
  targetId?: string
  ip?: string | null
  userAgent?: string | null
  metadata?: Record<string, unknown> | null
}

/** Salt for IP hashing. Override with AUDIT_IP_SALT in production. */
export function auditIpSalt(): string {
  return process.env.AUDIT_IP_SALT || 'netprep-security-audit-ip-salt-v1'
}

/** Salted HMAC-SHA256 of a client IP; raw addresses are never persisted. */
export function hashIp(ip: string | null | undefined): string | null {
  if (!ip) return null
  return createHmac('sha256', auditIpSalt()).update(ip).digest('hex').slice(0, 32)
}

let writeFailures = 0

export async function logSecurityEvent(input: SecurityEventInput): Promise<void> {
  try {
    await db.securityAuditLog.create({
      data: {
        category: input.category,
        action: input.action,
        outcome: input.outcome ?? 'allowed',
        severity: input.severity ?? 'info',
        actorId: input.actorId ?? 'anonymous',
        actorRole: input.actorRole ?? 'unauthenticated',
        targetKind: input.targetKind ?? null,
        targetId: input.targetId ?? null,
        ipHash: hashIp(input.ip),
        userAgent: input.userAgent ? input.userAgent.slice(0, 300) : null,
        metadata: (input.metadata ?? undefined) as never,
      },
    })
  } catch (error) {
    writeFailures += 1
    if (writeFailures <= 5) {
      console.error('[security/audit] failed to persist security event', input.action, error)
    }
  }
}

/**
 * Extract the best-effort client IP for audit/rate-limit purposes.
 * Prefers x-real-ip and then the last x-forwarded-for entry, which is the
 * entry appended by the closest trusted reverse proxy (Vercel, nginx).
 * Deployments without such a proxy should not expose these headers to
 * clients — see docs/cbt/31-security-hardening.md § deployment.
 */
export function clientIpFromHeaders(headers: Headers): string | null {
  const realIp = headers.get('x-real-ip')
  if (realIp && realIp.trim().length > 0) return realIp.trim().split(',')[0].trim()
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded && forwarded.trim().length > 0) {
    const parts = forwarded.split(',').map((part) => part.trim()).filter(Boolean)
    if (parts.length > 0) return parts[parts.length - 1]
  }
  return null
}

export function userAgentFromHeaders(headers: Headers): string | null {
  return headers.get('user-agent')
}

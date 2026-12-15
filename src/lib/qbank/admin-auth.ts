/**
 * Question-bank and examination administration authorization.
 *
 * Extended for Prompt 19: the gate now serves the six-role platform model
 * (Super Administrator, Examination Administrator, Question Author, Question
 * Reviewer, Read-only Analyst, Candidate) with granular permissions from
 * src/lib/security/roles, while historical database roles keep working:
 *
 *   admin    -> super_admin       (full content-operations access)
 *   reviewer -> question_reviewer (editorial review access)
 *   student  -> candidate         (never resolves to a staff actor)
 *
 * Everyone else (including the unauthenticated demo-user fallback the
 * candidate app relies on) is refused. The role is always re-read from the
 * database at gate time, so promoting a user takes effect on the next
 * request even if their JWT still carries the old role.
 *
 * Role assignment paths: `ADMIN_EMAILS` (comma-separated allowlist, applied
 * at registration and sign-in) or direct database update /
 * `scripts/promote-admin.ts`.
 */

import type { Session } from 'next-auth'
import { db } from '@/lib/db'
import { logSecurityEvent } from '@/lib/security/audit'
import {
  isStaffRole,
  normalizePlatformRole,
  roleHasPermission,
  type PlatformRole,
  type PlatformPermission,
} from '@/lib/security/roles'

// Kept for backwards-compatible imports; the authoritative catalog now
// lives in src/lib/security/roles.ts.
export type QbankRole = 'admin' | 'reviewer'

export type QbankPermission =
  | 'qbank.read' // dashboards, lists, preview, history, duplicates, coverage, sources, banks
  | 'qbank.answerKeys' // question detail including answer material
  | 'qbank.author' // create and edit questions
  | 'qbank.verify' // run the verification harness
  | 'qbank.review' // review queue actions: approve / reject / reset
  | 'qbank.lifecycle' // publish / archive / restore transitions, bulk status changes
  | 'qbank.import' // bulk import and export, templates
  | 'qbank.banks' // create banks, assign questions to banks

/** Any permission in the platform catalogue (qbank.*, examdef.*, ...). */
export type AdminPermission = QbankPermission | PlatformPermission

/**
 * Database roles that may hold ANY question-bank permission. The analyst
 * (read-only) resolves too — it only holds `qbank.read`, so it is rejected
 * by the permission check on every mutation gate. Candidates never resolve.
 */
const STAFF_DB_ROLES: readonly string[] = [
  'admin',
  'reviewer',
  'super_admin',
  'exam_admin',
  'question_author',
  'question_reviewer',
  'analyst',
]

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class QbankAdminError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'QbankAdminError'
    this.status = status
    this.code = code
  }
}

// ---------------------------------------------------------------------------
// Actor resolution
// ---------------------------------------------------------------------------

export interface QbankActor {
  userId: string
  email: string
  name: string
  role: string // raw database role at gate time (e.g. 'admin', 'question_author')
  platformRole?: PlatformRole // normalized six-role value (filled by this module)
}

function emailFromSession(session: Session | null): string | null {
  const email = session?.user?.email
  return typeof email === 'string' && email.trim().length > 0 ? email.toLowerCase() : null
}

/**
 * Resolve the staff actor behind a NextAuth session, or null when the
 * session is missing, has no email, or belongs to a candidate-tier user.
 * The database role always wins over any stale claim in the token.
 */
export async function resolveQbankActor(
  session: Session | null,
): Promise<QbankActor | null> {
  const email = emailFromSession(session)
  if (!email) return null

  const user = await db.user.findUnique({ where: { email } })
  if (!user) return null
  if (!STAFF_DB_ROLES.includes(user.role)) return null

  return {
    userId: user.id,
    email: user.email,
    name: user.name ?? user.email,
    role: user.role,
    platformRole: normalizePlatformRole(user.role),
  }
}

/** Platform (six-role) view of any actor, falling back to normalization. */
export function platformRoleOf(actor: QbankActor): PlatformRole {
  return actor.platformRole ?? normalizePlatformRole(actor.role)
}

/**
 * Resolve a staff actor that may bypass candidate registration gates when
 * test-driving managed examinations (staff-only visibility, exam previews).
 * Read-only analysts are deliberately excluded from the bypass set: they
 * observe, they never sit unpublished papers.
 */
export async function resolveStaffActor(
  session: Session | null,
): Promise<QbankActor | null> {
  const actor = await resolveQbankActor(session)
  if (!actor) return null
  return isStaffRole(actor.role) ? actor : null
}

/**
 * Gate an administrative route: resolve the actor from the session and
 * require the given permission, raising an appropriate HTTP error otherwise.
 * Every denial is written to the security audit trail (Prompt 19).
 */
export async function requireQbankActor(
  session: Session | null,
  permission: AdminPermission,
): Promise<QbankActor> {
  const actor = await resolveQbankActor(session)
  if (!actor) {
    void logSecurityEvent({
      category: 'authorization',
      action: 'authorization.denied',
      outcome: 'denied',
      severity: 'warning',
      actorRole: 'unauthenticated',
      metadata: { permission },
    })
    throw new QbankAdminError(401, 'UNAUTHENTICATED', 'Sign in with a staff account to continue')
  }
  if (!roleHasPermission(actor.role, permission)) {
    const platformRole = platformRoleOf(actor)
    void logSecurityEvent({
      category: 'authorization',
      action: 'authorization.denied',
      outcome: 'denied',
      severity: 'warning',
      actorId: actor.userId,
      actorRole: platformRole,
      metadata: { permission },
    })
    throw new QbankAdminError(
      403,
      'FORBIDDEN',
      `Your role (${platformRole}) does not include ${permission}`,
    )
  }
  return actor
}

export function roleHas(role: string, permission: AdminPermission): boolean {
  return roleHasPermission(role, permission)
}

export function permissionsFor(role: string): readonly AdminPermission[] {
  const all: AdminPermission[] = [
    'qbank.read',
    'qbank.answerKeys',
    'qbank.author',
    'qbank.verify',
    'qbank.review',
    'qbank.lifecycle',
    'qbank.import',
    'qbank.banks',
  ]
  return all.filter((permission) => roleHasPermission(role, permission))
}

/** Permission test for a resolved actor (used by answer-key gating). */
export function actorHas(actor: QbankActor, permission: AdminPermission): boolean {
  return roleHasPermission(actor.role, permission)
}

/**
 * The comma-separated `ADMIN_EMAILS` allowlist, normalised to lower case.
 * Empty entries are ignored; an unset variable yields an empty list.
 */
export function adminEmailAllowlist(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? ''
  return raw
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0)
}

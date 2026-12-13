/**
 * Question-bank administration authorization (Prompt 9).
 *
 * Every administrative question-bank route goes through this gate. The two
 * supported staff roles are data on the User row (`User.role`):
 *
 *   admin    — full content-operations access (all modules, import/export,
 *              bank management, archive/restore, bulk status changes)
 *   reviewer — editorial access: read everything including answer keys,
 *              create/edit questions, run verification, and work the review
 *              queue (approve / reject / reset), but no bank lifecycle,
 *              import/export or archive/restore operations
 *
 * Everyone else (including the unauthenticated demo-user fallback the
 * candidate app relies on) is refused. The role is always re-read from the
 * database at gate time, so promoting a user takes effect on the next
 * request even if their JWT still carries the old role.
 *
 * Role assignment paths: `ADMIN_EMAILS` (comma-separated allowlist, applied
 * at registration and sign-in), or `scripts/promote-admin.ts` directly.
 */

import type { Session } from 'next-auth'
import { db } from '@/lib/db'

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

const ROLE_PERMISSIONS: Record<QbankRole, readonly QbankPermission[]> = {
  admin: [
    'qbank.read',
    'qbank.answerKeys',
    'qbank.author',
    'qbank.verify',
    'qbank.review',
    'qbank.lifecycle',
    'qbank.import',
    'qbank.banks',
  ],
  reviewer: [
    'qbank.read',
    'qbank.answerKeys',
    'qbank.author',
    'qbank.verify',
    'qbank.review',
  ],
}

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
  role: QbankRole
}

function emailFromSession(session: Session | null): string | null {
  const email = session?.user?.email
  return typeof email === 'string' && email.trim().length > 0 ? email.toLowerCase() : null
}

/**
 * Resolve the staff actor behind a NextAuth session, or null when the
 * session is missing, has no email, or belongs to a non-staff user. The
 * database role always wins over any stale claim in the token.
 */
export async function resolveQbankActor(
  session: Session | null,
): Promise<QbankActor | null> {
  const email = emailFromSession(session)
  if (!email) return null

  const user = await db.user.findUnique({ where: { email } })
  if (!user) return null
  if (user.role !== 'admin' && user.role !== 'reviewer') return null

  return {
    userId: user.id,
    email: user.email,
    name: user.name ?? user.email,
    role: user.role,
  }
}

/**
 * Gate an administrative route: resolve the actor from the session and
 * require the given permission, raising an appropriate HTTP error otherwise.
 */
export async function requireQbankActor(
  session: Session | null,
  permission: QbankPermission,
): Promise<QbankActor> {
  const actor = await resolveQbankActor(session)
  if (!actor) {
    throw new QbankAdminError(401, 'UNAUTHENTICATED', 'Sign in with a staff account to continue')
  }
  if (!roleHas(actor.role, permission)) {
    throw new QbankAdminError(
      403,
      'FORBIDDEN',
      `Your role (${actor.role}) does not include ${permission}`,
    )
  }
  return actor
}

export function roleHas(role: QbankRole, permission: QbankPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

export function permissionsFor(role: QbankRole): readonly QbankPermission[] {
  return ROLE_PERMISSIONS[role]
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

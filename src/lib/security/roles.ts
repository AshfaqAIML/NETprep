/**
 * Platform role and permission model (Prompt 19).
 *
 * The CBT platform separates six platform roles with granular permissions
 * across every functional domain. The `User.role` column in the database
 * keeps historical values (`admin`, `reviewer`, `student`) alongside the
 * canonical platform values below; `normalizePlatformRole` maps them onto
 * the platform model so existing deployments keep working while new roles
 * become available:
 *
 *   admin    -> super_admin       (full platform control)
 *   reviewer -> question_reviewer (editorial review staff)
 *   student  -> candidate         (examination candidate)
 *
 * Every permission decision goes through `permissionsForRole` /
 * `roleHasPermission` — never through raw string comparisons on `User.role`.
 * The database role always wins over any claim carried inside a session
 * token: callers re-read the user row at gate time (see resolveQbankActor).
 */

export type PlatformRole =
  | 'super_admin'
  | 'exam_admin'
  | 'question_author'
  | 'question_reviewer'
  | 'candidate'
  | 'analyst'

export const PLATFORM_ROLES: readonly PlatformRole[] = [
  'super_admin',
  'exam_admin',
  'question_author',
  'question_reviewer',
  'candidate',
  'analyst',
] as const

export const PLATFORM_ROLE_LABELS: Record<PlatformRole, string> = {
  super_admin: 'Super Administrator',
  exam_admin: 'Examination Administrator',
  question_author: 'Question Author',
  question_reviewer: 'Question Reviewer',
  candidate: 'Candidate',
  analyst: 'Read-only Analyst',
}

// ---------------------------------------------------------------------------
// Permission catalogue
// ---------------------------------------------------------------------------

export type PlatformPermission =
  // candidate self-service
  | 'exams.catalog.read'
  | 'registration.self'
  | 'attempt.create'
  | 'attempt.read'
  | 'attempt.save'
  | 'attempt.heartbeat'
  | 'attempt.submit'
  | 'attempt.result.read'
  | 'dashboard.read'
  | 'revision.read'
  | 'defect.report.create'
  // examination administration
  | 'examdef.read'
  | 'examdef.manage'
  | 'examdef.publish'
  | 'examdef.results.release'
  | 'accommodation.manage'
  // CBT operations (Prompt 21 — administration dashboard): examination
  // incident investigation and result governance stay separated from
  // content permissions and from each other — investigating an attempt
  // must not imply the right to change scores.
  | 'cbt.attempts.admin'
  | 'cbt.results.recalculate'
  // question bank
  | 'qbank.read'
  | 'qbank.answerKeys'
  | 'qbank.author'
  | 'qbank.verify'
  | 'qbank.review'
  | 'qbank.lifecycle'
  | 'qbank.import'
  | 'qbank.banks'
  // analytics and audit
  | 'analytics.read'
  | 'audit.read'
  // platform administration
  | 'users.read'
  | 'users.manage'
  | 'roles.assign'

export const PLATFORM_PERMISSIONS: readonly PlatformPermission[] = [
  'exams.catalog.read',
  'registration.self',
  'attempt.create',
  'attempt.read',
  'attempt.save',
  'attempt.heartbeat',
  'attempt.submit',
  'attempt.result.read',
  'dashboard.read',
  'revision.read',
  'defect.report.create',
  'examdef.read',
  'examdef.manage',
  'examdef.publish',
  'examdef.results.release',
  'accommodation.manage',
  'qbank.read',
  'qbank.answerKeys',
  'qbank.author',
  'qbank.verify',
  'qbank.review',
  'qbank.lifecycle',
  'qbank.import',
  'qbank.banks',
  'analytics.read',
  'audit.read',
  'users.read',
  'users.manage',
  'roles.assign',
] as const

/** Candidate self-service permissions granted to every candidate account. */
export const CANDIDATE_PERMISSIONS: readonly PlatformPermission[] = [
  'exams.catalog.read',
  'registration.self',
  'attempt.create',
  'attempt.read',
  'attempt.save',
  'attempt.heartbeat',
  'attempt.submit',
  'attempt.result.read',
  'dashboard.read',
  'revision.read',
  'defect.report.create',
]

/**
 * The granular role-to-permission matrix. Reviewer keeps the historical
 * `qbank.author` grant so existing reviewer workflows that fix question
 * wording during review continue to work.
 */
export const ROLE_PERMISSIONS: Record<PlatformRole, readonly PlatformPermission[]> = {
  super_admin: PLATFORM_PERMISSIONS,
  exam_admin: [
    'exams.catalog.read',
    'examdef.read',
    'examdef.manage',
    'examdef.publish',
    'examdef.results.release',
    'accommodation.manage',
    'analytics.read',
    'qbank.read',
    'cbt.attempts.admin',
    'cbt.results.recalculate',
    // The administration control centre (Prompt 21) exposes the examination
    // audit trail; the examination administrator needs to read it to govern
    // results (module 11 of the control centre).
    'audit.read',
    // administrators may test-drive the papers they administer
    'attempt.create',
    'attempt.read',
    'attempt.result.read',
  ],
  question_author: [
    'qbank.read',
    'qbank.answerKeys',
    'qbank.author',
    'qbank.verify',
  ],
  question_reviewer: [
    'qbank.read',
    'qbank.answerKeys',
    'qbank.author',
    'qbank.verify',
    'qbank.review',
  ],
  candidate: CANDIDATE_PERMISSIONS,
  analyst: [
    'analytics.read',
    'audit.read',
    'examdef.read',
    'qbank.read',
  ],
}

// ---------------------------------------------------------------------------
// Legacy database values -> platform roles
// ---------------------------------------------------------------------------

/**
 * Historical `User.role` values accepted from the database. `demo-user` is
 * the shared unauthenticated identity used when AUTH_SECRET is not
 * configured; it is treated as a candidate for read/attempt purposes.
 */
const LEGACY_ROLE_MAP: Record<string, PlatformRole> = {
  admin: 'super_admin',
  reviewer: 'question_reviewer',
  student: 'candidate',
  candidate: 'candidate',
  demo: 'candidate',
  unauthenticated: 'candidate',
}

export function normalizePlatformRole(role: string | null | undefined): PlatformRole {
  if (!role) return 'candidate'
  const lowered = role.trim().toLowerCase()
  if (lowered in ROLE_PERMISSIONS) return lowered as PlatformRole
  return LEGACY_ROLE_MAP[lowered] ?? 'candidate'
}

export function isPlatformRole(role: string | null | undefined): role is PlatformRole {
  return typeof role === 'string' && PLATFORM_ROLES.includes(role as PlatformRole)
}

export function permissionsForRole(role: string | null | undefined): readonly PlatformPermission[] {
  return ROLE_PERMISSIONS[normalizePlatformRole(role)]
}

export function roleHasPermission(
  role: string | null | undefined,
  permission: PlatformPermission,
): boolean {
  return permissionsForRole(role).includes(permission)
}

/** Platform roles that may bypass candidate registration for managed exams. */
export const STAFF_BYPASS_ROLES: readonly PlatformRole[] = [
  'super_admin',
  'exam_admin',
  'question_author',
  'question_reviewer',
]

export function isStaffRole(role: string | null | undefined): boolean {
  return STAFF_BYPASS_ROLES.includes(normalizePlatformRole(role))
}

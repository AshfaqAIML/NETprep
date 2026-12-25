/**
 * Admin authorization for the portable /api/cbt/v1/admin namespace.
 *
 * Two trusted sources, mirroring the candidate-side identity resolution:
 *
 *   1. An identity assertion minted by a trusted issuer carrying staff
 *      roles ('admin' | 'reviewer'). The assertion IS the trusted identity
 *      — roles in it are honoured exactly like a CS Prep staff account
 *      with the same database role.
 *   2. The existing CS Prep staff session (database role wins, same as the
 *      in-app admin routes).
 *
 * Raw role claims from a browser without a valid signature are never
 * accepted: only verified assertions carry weight.
 */

import { NextRequest } from 'next/server'
import { getServerSessionSafe } from '@/lib/auth'
import {
  QbankAdminError,
  requireQbankActor,
  resolveQbankActor,
  roleHas,
  type QbankActor,
  type QbankPermission,
} from '../../qbank/admin-auth'
import { resolveV1Identity } from './http'
import type { CbtIdentityAssertionClaims } from './identity'

function actorFromClaims(claims: CbtIdentityAssertionClaims): QbankActor {
  const role = claims.roles?.includes('admin') ? 'admin' : 'reviewer'
  return {
    userId: `assertion:${claims.iss}:${claims.sub}`,
    // Synthetic identifier for the audit trail; the issuer asserted this
    // staff identity, no mailbox is implied.
    email: `${claims.sub}@${claims.iss}.cbt-assertion`,
    name: claims.name,
    role,
  }
}

/**
 * Resolve a staff actor and require a permission for a v1 admin call.
 * Throws QbankAdminError (401/403) which the v1 error mapper renders.
 */
export async function requireV1Admin(
  request: NextRequest,
  permission: QbankPermission,
): Promise<QbankActor> {
  const header = request.headers.get('authorization')?.trim() ?? ''
  if (header.toLowerCase().startsWith('bearer ')) {
    const { claims } = await resolveV1Identity(request)
    const actor = actorFromClaims(claims!)
    if (!roleHas(actor.role, permission)) {
      throw new QbankAdminError(
        403,
        'FORBIDDEN',
        `The asserted role (${actor.role}) does not include ${permission}`,
      )
    }
    return actor
  }

  // CS Prep session path — identical gate to the in-app admin routes.
  const session = await getServerSessionSafe().catch(() => null)
  return requireQbankActor(session, permission)
}

/** Resolve the staff actor (either source) without requiring a permission. */
export async function resolveV1Admin(
  request: NextRequest,
): Promise<QbankActor | null> {
  const header = request.headers.get('authorization')?.trim() ?? ''
  if (header.toLowerCase().startsWith('bearer ')) {
    const { claims } = await resolveV1Identity(request)
    return actorFromClaims(claims!)
  }
  const session = await getServerSessionSafe().catch(() => null)
  return resolveQbankActor(session)
}

export { QbankAdminError }

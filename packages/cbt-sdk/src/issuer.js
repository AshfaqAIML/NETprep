/**
 * NETPrep CBT Integration SDK — event contract + assertion helper (for
 * host backends). Node-oriented: mints the signed identity assertions the
 * v1 namespace accepts, so a host backend never has to re-implement the
 * format. The secret stays on the server.
 */

import { createHmac } from 'node:crypto'

/**
 * Mint a candidate identity assertion. Server-side use only.
 *
 * @param {{
 *   issuer: string,
 *   secret: string,
 *   subject: string,
 *   name: string,
 *   candidateId?: string,
 *   roles?: Array<'admin' | 'reviewer'>,
 *   ttlSec?: number,
 * }} options
 * @returns {{ assertion: string, expiresAt: string }}
 */
export function mintIdentityAssertion(options) {
  const {
    issuer,
    secret,
    subject,
    name,
    candidateId,
    roles,
    ttlSec = 60 * 60 * 4,
  } = options
  if (!issuer || !secret || !subject || !name) {
    throw new Error('mintIdentityAssertion requires issuer, secret, subject and name')
  }
  const now = Math.floor(Date.now() / 1000)
  const payload = {
    v: 'cbt-identity-v1',
    iss: issuer,
    sub: subject,
    name,
    ...(candidateId ? { candidateId } : {}),
    ...(roles && roles.length > 0 ? { roles } : {}),
    iat: now,
    exp: now + ttlSec,
  }
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = createHmac('sha256', secret).update(encoded).digest('base64url')
  return {
    assertion: `${encoded}.${signature}`,
    expiresAt: new Date((now + ttlSec) * 1000).toISOString(),
  }
}

export const CBT_EVENT_TYPES = [
  'cbt:ready',
  'cbt:started',
  'cbt:saved',
  'cbt:submitted',
  'cbt:result',
  'cbt:error',
  'cbt:exit',
]

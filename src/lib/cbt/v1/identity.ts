/**
 * Portable CBT identity adapter (Prompt 18, /api/cbt/v1).
 *
 * The versioned integration API can be driven by two authentication
 * sources, resolved in this order:
 *
 *   1. Standalone / external identity assertions — an HMAC-SHA256-signed
 *      token minted by a trusted issuer (the standalone CBT host, an
 *      external OIDC-connected service). The browser never supplies a raw
 *      user id; it supplies a signed assertion the server verifies against
 *      a configured issuer secret. This is the "independently deployed
 *      backend connected to another frontend" and "trusted external
 *      identity provider" mode.
 *   2. The existing NETPrep session (NextAuth cookie) — mode A, the CBT
 *      running inside NETPrep.
 *
 * Issuer secrets are configured server-side via CBT_IDENTITY_SECRETS
 * (a JSON object mapping issuer -> secret). No signing key is ever
 * exposed to frontend code: assertions are minted by the issuer's backend
 * (or, for demos only, the env-gated demo assertion endpoint).
 */

import { createHmac, timingSafeEqual } from 'crypto'
import { CbtAttemptError } from '../attempt'
import { candidateIdFor } from '../candidate'
import type { CbtIdentity } from '../candidate'

/** Assertion envelope version. */
export const ASSERTION_VERSION = 'cbt-identity-v1'

export interface CbtIdentityAssertionClaims {
  /** Fixed envelope marker; rejects tokens minted for other purposes. */
  v: string
  /** Issuer key — must exist in the configured secrets map. */
  iss: string
  /** Subject: the user id the issuer asserts. Never taken from the browser. */
  sub: string
  /** Candidate display name. */
  name: string
  /** Candidate id override; derived from `sub` when omitted. */
  candidateId?: string
  /** Staff capabilities; empty for plain candidates. */
  roles?: Array<'admin' | 'reviewer'>
  /** Seconds since epoch. */
  iat: number
  /** Seconds since epoch; expired assertions are rejected. */
  exp: number
}

export interface ResolvedV1Identity {
  identity: CbtIdentity
  /** How the caller was authenticated. */
  authKind: 'identity-assertion' | 'netprep-session'
  /** Present for assertion auth. */
  claims?: CbtIdentityAssertionClaims
}

/* ------------------------------------------------------------------ */
/* Secret configuration                                               */
/* ------------------------------------------------------------------ */

/**
 * Configured assertion issuers: `{ issuer: secret }` from the
 * CBT_IDENTITY_SECRETS environment variable (JSON object).
 */
export function identityIssuers(): Record<string, string> {
  const raw = process.env.CBT_IDENTITY_SECRETS?.trim()
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const secrets: Record<string, string> = {}
    for (const [issuer, secret] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        typeof issuer === 'string' &&
        issuer.length > 0 &&
        typeof secret === 'string' &&
        secret.length >= 16
      ) {
        secrets[issuer] = secret
      }
    }
    return secrets
  } catch {
    return {}
  }
}

/** Is the env-gated demo assertion endpoint enabled? Demo only. */
export function demoAssertionsEnabled(): boolean {
  const flag = process.env.CBT_DEMO_ASSERTIONS?.trim().toLowerCase()
  return flag === '1' || flag === 'true' || flag === 'yes'
}

/** The demo issuer (must also exist in CBT_IDENTITY_SECRETS). */
export function demoIssuer(): { issuer: string; secret: string } | null {
  const issuer = process.env.CBT_DEMO_ASSERTION_ISSUER?.trim() || 'standalone-demo'
  const secret = identityIssuers()[issuer]
  if (!secret) return null
  return { issuer, secret }
}

/* ------------------------------------------------------------------ */
/* Minting and verifying assertions                                   */
/* ------------------------------------------------------------------ */

function base64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url')
}

function issuerSecretFor(secrets: Record<string, string>, issuer: string): string {
  const secret = secrets[issuer]
  if (!secret) {
    throw new CbtAttemptError(
      401,
      'UNKNOWN_ASSERTION_ISSUER',
      `Identity issuer "${issuer}" is not configured on this deployment`,
    )
  }
  return secret
}

/** Mint a signed identity assertion for the given claims. */
export function signIdentityAssertion(
  claims: Omit<CbtIdentityAssertionClaims, 'v'>,
  secret: string,
): string {
  const payload: CbtIdentityAssertionClaims = { v: ASSERTION_VERSION, ...claims }
  const encoded = base64Url(JSON.stringify(payload))
  const signature = base64Url(createHmac('sha256', secret).update(encoded).digest())
  return `${encoded}.${signature}`
}

function constantTimeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a)
  const bufferB = Buffer.from(b)
  if (bufferA.length !== bufferB.length) return false
  return timingSafeEqual(bufferA, bufferB)
}

/**
 * Verify a raw assertion and return its claims. Throws CbtAttemptError
 * (401) for malformed tokens, unknown issuers, bad signatures or expired
 * assertions — never returns null.
 */
export function verifyIdentityAssertion(
  raw: string,
  now: Date = new Date(),
): CbtIdentityAssertionClaims {
  const malformed = (detail: string) =>
    new CbtAttemptError(401, 'INVALID_IDENTITY_ASSERTION', detail)

  const parts = raw.split('.')
  if (parts.length !== 2) {
    throw malformed('Identity assertions must carry a payload and a signature')
  }
  const [encoded, signature] = parts
  if (encoded.length === 0 || signature.length === 0) {
    throw malformed('Identity assertion payload or signature is empty')
  }

  let claims: CbtIdentityAssertionClaims
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
    if (!decoded || typeof decoded !== 'object') throw new Error('not an object')
    claims = decoded as CbtIdentityAssertionClaims
  } catch {
    throw malformed('Identity assertion payload is not valid JSON')
  }

  if (claims.v !== ASSERTION_VERSION) {
    throw malformed('Identity assertion carries an unsupported envelope version')
  }
  if (typeof claims.iss !== 'string' || claims.iss.length === 0) {
    throw malformed('Identity assertion names no issuer')
  }

  // Signature check against the configured issuer secret.
  const secrets = identityIssuers()
  const issuerSecret = issuerSecretFor(secrets, claims.iss)
  const expected = base64Url(createHmac('sha256', issuerSecret).update(encoded).digest())
  if (!constantTimeEqual(signature, expected)) {
    throw malformed('Identity assertion signature does not verify')
  }

  if (typeof claims.sub !== 'string' || claims.sub.trim().length === 0) {
    throw malformed('Identity assertion carries no subject')
  }
  if (typeof claims.name !== 'string' || claims.name.trim().length === 0) {
    throw malformed('Identity assertion carries no candidate name')
  }
  const expMs = typeof claims.exp === 'number' ? claims.exp * 1000 : 0
  const iatMs = typeof claims.iat === 'number' ? claims.iat * 1000 : 0
  if (!expMs || expMs <= now.getTime()) {
    throw malformed('Identity assertion has expired')
  }
  if (iatMs && iatMs > now.getTime() + 60_000) {
    throw malformed('Identity assertion was issued in the future')
  }

  return claims
}

/** Convenience: map verified claims onto the engine's CbtIdentity. */
export function assertionIdentity(claims: CbtIdentityAssertionClaims): CbtIdentity {
  return {
    userId: claims.sub,
    candidate: {
      name: claims.name,
      id: claims.candidateId?.trim() || candidateIdFor(claims.sub),
    },
  }
}

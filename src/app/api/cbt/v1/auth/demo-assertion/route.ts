import { NextRequest } from 'next/server'
import { z } from 'zod'
import { CbtAttemptError } from '@/lib/cbt/attempt'
import {
  demoAssertionsEnabled,
  demoIssuer,
  signIdentityAssertion,
} from '@/lib/cbt/v1/identity'
import {
  v1Body,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
  v1RateLimit,
} from '@/lib/cbt/v1/http'

/**
 * POST /api/cbt/v1/auth/demo-assertion — mint a candidate identity
 * assertion for the ISOLATED DEMO HOST ONLY.
 *
 * This endpoint exists so the sample integration application
 * (examples/cbt-host) can demonstrate mode C/D — a foreign frontend with
 * its own authentication configuration — without a backend of its own. It
 * is hard-gated behind CBT_DEMO_ASSERTIONS=1 and mints assertions from the
 * demo issuer configured in CBT_IDENTITY_SECRETS. Production deployments
 * leave the flag off and mint assertions from their own issuer backends
 * instead; the demo endpoint then returns 404.
 *
 * Body: { candidateName, roles? }. The subject id is generated server-side;
 * the browser can never choose an arbitrary user id.
 */
const demoAssertionSchema = z.object({
  candidateName: z.string().trim().min(1).max(120),
  roles: z.array(z.enum(['admin', 'reviewer'])).max(2).optional(),
})

export async function POST(request: NextRequest) {
  try {
    if (!demoAssertionsEnabled()) {
      throw new CbtAttemptError(
        404,
        'DEMO_ASSERTIONS_DISABLED',
        'Demo assertion minting is disabled on this deployment',
      )
    }
    const issuer = demoIssuer()
    if (!issuer) {
      throw new CbtAttemptError(
        503,
        'DEMO_ISSUER_UNCONFIGURED',
        'The demo issuer is not configured in CBT_IDENTITY_SECRETS',
      )
    }
    v1RateLimit(request, 'v1.write')
    const body = await v1Body(request, demoAssertionSchema)
    const now = Math.floor(Date.now() / 1000)
    const subjectId = `demo-${issuer.issuer}-${Math.random().toString(36).slice(2, 10)}`
    const ttlSec = 60 * 60 * 6
    const assertion = signIdentityAssertion(
      {
        iss: issuer.issuer,
        sub: subjectId,
        name: body.candidateName,
        ...(body.roles && body.roles.length > 0 ? { roles: body.roles } : {}),
        iat: now,
        exp: now + ttlSec,
      },
      issuer.secret,
    )
    return v1Json(request, {
      assertion,
      issuer: issuer.issuer,
      subject: subjectId,
      expiresAt: new Date((now + ttlSec) * 1000).toISOString(),
      note: 'Demo-only minting for the isolated sample host; production deployments mint assertions from their own issuer backends.',
    })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

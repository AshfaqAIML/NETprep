import { NextRequest } from 'next/server'
import {
  allowedV1Origins,
  v1ErrorResponse,
  v1Json,
  v1Preflight,
} from '@/lib/cbt/v1/http'

/**
 * GET /api/cbt/v1/embed — embedding configuration for host applications:
 * the origins allowed to receive postMessage events from the embedded
 * examination container. Public by design: it is the allowlist the
 * container checks before communicating with its parent, and hosts need
 * it to debug their configuration. An empty list means the deployment has
 * not restricted embedding; the container then trusts the origin passed
 * in the handoff (documented: configure CBT_EMBED_ALLOWED_ORIGINS in
 * production).
 */
export async function GET(request: NextRequest) {
  try {
    return v1Json(request, {
      allowedOrigins: allowedV1Origins(),
      restrictOrigins: allowedV1Origins().length > 0,
      events: [
        'cbt:ready',
        'cbt:started',
        'cbt:saved',
        'cbt:submitted',
        'cbt:result',
        'cbt:error',
        'cbt:exit',
      ],
    })
  } catch (error) {
    return v1ErrorResponse(request, error)
  }
}

export async function OPTIONS(request: NextRequest) {
  return v1Preflight(request)
}

/**
 * NETPrep CBT security layer (Prompt 19).
 *
 * Composition: roles/permissions -> guard pipeline (csrf/origin -> rate
 * limit -> identity -> permission -> audit) -> validation helpers -> audit
 * trail. See docs/cbt/31-security-hardening.md for the full audit report.
 */

export * from './roles'
export {
  SecurityHttpError,
  securityErrorResponse,
} from './errors'
export {
  auditIpSalt,
  clientIpFromHeaders,
  hashIp,
  logSecurityEvent,
  userAgentFromHeaders,
} from './audit'
export {
  consumeRateLimit,
  effectiveRateLimitRules,
  parseOverrides,
  RATE_LIMIT_DEFAULTS,
  rateLimitEnabled,
  resetRateLimits,
} from './rate-limit'
export {
  assertSameOrigin,
  configuredAppOrigins,
  constantTimeEqual,
  createCsrfToken,
  isUnsafeMethod,
  requestHostCandidates,
  requestHostOrigin,
  requestOrigin,
  verifySameOrigin,
} from './csrf'
export {
  bodySizeLimit,
  BODY_SIZE_DEFAULTS,
  parseContentLength,
  readJsonBody,
} from './validation'
export {
  guardRequest,
  type GuardOptions,
  type GuardOutcome,
  type ResolvedSecurityIdentity,
} from './guard'
export {
  isSecureCookieMode,
  pinnedCookieOptions,
  sessionCookieName,
} from './cookies'

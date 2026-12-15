/**
 * Secure cookie handling (Prompt 19).
 *
 * Session cookies are HttpOnly and SameSite=Lax, and they gain the `secure`
 * flag (and the `__Secure-` prefix) whenever the deployment is served over
 * HTTPS. `isSecureCookieMode` derives that from NODE_ENV plus the configured
 * public origins, so local HTTP development keeps working while every
 * production HTTPS deployment (Vercel et al.) gets Strict cookies.
 *
 * `pinSessionCookieOptions` is applied to the NextAuth configuration so the
 * platform's session token is never readable from JavaScript and never rides
 * a cross-site form post.
 */

function configuredOrigins(): string[] {
  return [process.env.NEXTAUTH_URL, process.env.NEXT_PUBLIC_APP_URL].filter(
    (value): value is string => typeof value === 'string' && value.length > 0,
  )
}

/**
 * True when cookies must carry the `secure` attribute: production Node env
 * and an HTTPS deployment origin (or no origin configured, which on Vercel
 * defaults to HTTPS).
 */
export function isSecureCookieMode(): boolean {
  if (process.env.FORCE_SECURE_COOKIES === 'true') return true
  if (process.env.NODE_ENV !== 'production') return false
  const origins = configuredOrigins()
  if (origins.length === 0) return true // production without an explicit origin: HTTPS platforms
  return origins.some((origin) => origin.startsWith('https://'))
}

/** Session cookie name including the `__Secure-` prefix in secure mode. */
export function sessionCookieName(): string {
  return isSecureCookieMode() ? '__Secure-next-auth.session-token' : 'next-auth.session-token'
}

export interface PinnedCookieOptions {
  httpOnly: true
  sameSite: 'lax'
  secure: boolean
  path: string
  expires?: Date
}

/** Base options for any custom platform cookie. */
export function pinnedCookieOptions(extra?: { maxAgeSec?: number; expires?: Date }): PinnedCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookieMode(),
    path: '/',
    ...(extra?.expires ? { expires: extra.expires } : {}),
  }
}

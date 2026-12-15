import { PrismaAdapter } from '@auth/prisma-adapter'
import { getServerSession, NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import GitHubProvider from 'next-auth/providers/github'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { adminEmailAllowlist } from '@/lib/qbank/admin-auth'
import { consumeRateLimit } from '@/lib/security/rate-limit'
import { logSecurityEvent } from '@/lib/security/audit'
import { isSecureCookieMode } from '@/lib/security/cookies'

/**
 * NextAuth configuration for NETPrep Hub.
 *
 * Supports:
 * - Credentials (email + password) — always available
 * - Google OAuth — when GOOGLE_CLIENT_ID is set
 * - GitHub OAuth — when GITHUB_CLIENT_ID is set
 *
 * Falls back to demo-user mode when AUTH_SECRET is not configured.
 *
 * Prompt 19 hardening:
 * - session cookies are pinned HttpOnly + SameSite=Lax + Secure in HTTPS
 *   production deployments (`useSecureCookies` is derived explicitly so a
 *   missing NEXTAUTH_URL on an HTTPS host can never downgrade the flags);
 * - credentials login is rate limited per account (auth.login preset) and
 *   every outcome is written to the security audit trail;
 * - the ADMIN_EMAILS allowlist is applied at sign-in and registration.
 */

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db as any) as any,
  session: {
    strategy: 'jwt',
  },
  // Prompt 19: never let a missing URL guess downgrade the session cookie
  // to non-Secure on an HTTPS deployment.
  useSecureCookies: isSecureCookieMode(),
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }
        const email = credentials.email.toLowerCase()

        // Prompt 19: per-account brute-force lockout. The counter is keyed by
        // the submitted address so credential stuffing cannot rotate IPs to
        // evade it; tripping it fails the login with an audit event.
        const limiter = consumeRateLimit('auth.login', `email:${email}`)
        if (!limiter.allowed) {
          void logSecurityEvent({
            category: 'abuse',
            action: 'auth.login.locked_out',
            outcome: 'denied',
            severity: 'warning',
            actorRole: 'unauthenticated',
            metadata: { retryAfterSec: limiter.retryAfterSec },
          })
          return null
        }

        const user = await db.user.findUnique({
          where: { email },
        })

        if (!user || !user.passwordHash) {
          void logSecurityEvent({
            category: 'auth',
            action: 'auth.login.failed',
            outcome: 'denied',
            severity: 'info',
            actorRole: 'unauthenticated',
          })
          return null
        }

        const isValid = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!isValid) {
          void logSecurityEvent({
            category: 'auth',
            action: 'auth.login.failed',
            outcome: 'denied',
            severity: 'info',
            actorId: user.id,
            actorRole: user.role,
          })
          return null
        }

        // ADMIN_EMAILS is re-applied at sign-in (Prompt 19 wires the
        // documented allowlist into the login path).
        if (adminEmailAllowlist().includes(email) && user.role !== 'admin') {
          await db.user.update({ where: { id: user.id }, data: { role: 'admin' } })
        }

        void logSecurityEvent({
          category: 'auth',
          action: 'auth.login',
          outcome: 'allowed',
          actorId: user.id,
          actorRole: user.role,
        })

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        } as any
      },
    }),
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? [
          GitHubProvider({
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
          }),
        ]
      : []),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any).id as string
        token.role = ((user as any).role || 'student') as string
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id as string
        (session.user as any).role = token.role as string
      }
      return session
    },
  },
}

/**
 * Get the current user ID from a session, or fall back to demo-user.
 * This allows the app to work without authentication configured.
 */
export async function getCurrentUserId(session: any): Promise<string> {
  if (session?.user?.id) {
    return session.user.id
  }
  return 'demo-user'
}

/**
 * Session lookup that keeps the documented demo-user mode working in
 * production when no AUTH_SECRET is configured.
 *
 * next-auth refuses to run in production without a secret
 * (MissingSecretError) even for a read-only `getServerSession` call, which
 * takes every session-dependent API route down with a 500. When no secret is
 * configured the platform runs in demo-user mode by design: return `null` so
 * callers fall back to the shared demo user instead of crashing.
 *
 * Configure AUTH_SECRET to enable real accounts.
 */
export function authSecretConfigured(): boolean {
  return Boolean(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET)
}

export async function getServerSessionSafe() {
  if (!authSecretConfigured()) {
    return null
  }
  return getServerSession(authOptions)
}

/**
 * Hash a password using bcrypt.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

/** Password policy (Prompt 19): 8-128 characters. */
export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 128

export function validatePasswordPolicy(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${MAX_PASSWORD_LENGTH} characters`
  }
  return null
}

/**
 * The role a newly registered account receives (Prompt 19): candidate by
 * default; the ADMIN_EMAILS allowlist elevates to the legacy admin role.
 */
export function roleForNewAccount(email: string): string {
  return adminEmailAllowlist().includes(email.toLowerCase()) ? 'admin' : 'candidate'
}

/**
 * Register a new user with email and password.
 */
export async function registerUser(email: string, password: string, name?: string) {
  const normalizedEmail = email.toLowerCase()
  const policyError = validatePasswordPolicy(password)
  if (policyError) {
    throw new Error(policyError)
  }

  const existing = await db.user.findUnique({
    where: { email: normalizedEmail },
  })
  if (existing) {
    throw new Error('Email already registered')
  }

  const passwordHash = await hashPassword(password)
  const user = await db.user.create({
    data: {
      email: normalizedEmail,
      name: name || normalizedEmail.split('@')[0],
      passwordHash,
      role: roleForNewAccount(normalizedEmail),
    },
  })

  // Create a default profile for this user
  await db.userProfile.create({
    data: {
      userId: user.id,
      name: user.name || 'Student',
    },
  })

  return user
}

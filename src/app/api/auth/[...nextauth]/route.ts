import { NextResponse } from 'next/server'
import NextAuth from 'next-auth'
import { authOptions, authSecretConfigured } from '@/lib/auth'

/**
 * NextAuth HTTP handler.
 *
 * When no AUTH_SECRET is configured the platform runs in demo-user mode by
 * design (`getServerSessionSafe` returns null instead of throwing). The
 * auth endpoints then have nothing to serve: answer with a clear
 * service-unavailable response instead of next-auth's cryptic secret error,
 * so a visitor pressing "Sign In" on an unconfigured deployment sees an
 * honest message rather than a stack trace.
 */
const handler = authSecretConfigured()
  ? NextAuth(authOptions)
  : (req: Request) =>
      NextResponse.json(
        {
          error:
            'Authentication is not configured on this deployment. Set AUTH_SECRET to enable sign-in.',
        },
        { status: 503 },
      )

export { handler as GET, handler as POST }

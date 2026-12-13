/**
 * Question-bank staff authorization tests (Prompt 9).
 *
 * Run: bun test tests/unit/qbank-admin-auth.test.ts
 *
 * Requires a reachable DATABASE_URL. Creates and removes its own rows.
 */

import { describe, expect, test } from 'bun:test'
import {
  QbankAdminError,
  adminEmailAllowlist,
  permissionsFor,
  resolveQbankActor,
  requireQbankActor,
  roleHas,
} from '../../src/lib/qbank/admin-auth.ts'
import { db } from '../../src/lib/db.ts'

const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 100000)}`

async function withStaff(
  role: 'admin' | 'reviewer' | 'student',
  fn: (email: string, session: never) => Promise<void>,
) {
  const email = `qbank-test-${role}-${SUFFIX}@netprep.test`
  const user = await db.user.upsert({
    where: { email },
    update: { role },
    create: { email, name: `Test ${role}`, role },
  })
  expect(user.role).toBe(role)
  const session = { user: { email } } as never
  await fn(email, session)
  await db.user.delete({ where: { email } }).catch(() => {})
}

describe('qbank staff authorization', () => {
  test('role permission matrix separates reviewer from admin', () => {
    expect(roleHas('admin', 'qbank.banks')).toBe(true)
    expect(roleHas('admin', 'qbank.import')).toBe(true)
    expect(roleHas('reviewer', 'qbank.review')).toBe(true)
    expect(roleHas('reviewer', 'qbank.banks')).toBe(false)
    expect(roleHas('reviewer', 'qbank.import')).toBe(false)
    expect(permissionsFor('admin')).toContain('qbank.lifecycle')
    expect(permissionsFor('reviewer')).not.toContain('qbank.lifecycle')
  })

  test('ADMIN_EMAILS parsing ignores blanks and case', () => {
    const previous = process.env.ADMIN_EMAILS
    process.env.ADMIN_EMAILS = ' One@Example.COM , , two@example.com '
    try {
      expect(adminEmailAllowlist()).toEqual(['one@example.com', 'two@example.com'])
    } finally {
      if (previous === undefined) delete process.env.ADMIN_EMAILS
      else process.env.ADMIN_EMAILS = previous
    }
  })

  test('missing sessions resolve to no actor', async () => {
    expect(await resolveQbankActor(null)).toBeNull()
    expect(await resolveQbankActor({ user: {} } as never)).toBeNull()
  })

  test('student sessions resolve to no actor and are refused', async () => {
    await withStaff('student', async (_email, session) => {
      expect(await resolveQbankActor(session)).toBeNull()
      try {
        await requireQbankActor(session, 'qbank.read')
        throw new Error('should have thrown')
      } catch (error) {
        expect(error).toBeInstanceOf(QbankAdminError)
        expect((error as QbankAdminError).status).toBe(401)
      }
    })
  })

  test('reviewers pass editorial gates but fail lifecycle gates', async () => {
    await withStaff('reviewer', async (_email, session) => {
      const actor = await requireQbankActor(session, 'qbank.review')
      expect(actor?.role).toBe('reviewer')
      try {
        await requireQbankActor(session, 'qbank.banks')
        throw new Error('should have thrown')
      } catch (error) {
        expect((error as QbankAdminError).status).toBe(403)
        expect((error as QbankAdminError).code).toBe('FORBIDDEN')
      }
    })
  })

  test('promotion takes effect on the next request (role re-read from db)', async () => {
    await withStaff('student', async (email, session) => {
      await db.user.update({ where: { email }, data: { role: 'reviewer' } })
      const actor = await requireQbankActor(session, 'qbank.review')
      expect(actor?.role).toBe('reviewer')
      await db.user.update({ where: { email }, data: { role: 'admin' } })
      const admin = await requireQbankActor(session, 'qbank.import')
      expect(admin?.role).toBe('admin')
    })
  })
})

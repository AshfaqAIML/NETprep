/**
 * Promote a user to question-bank staff (Prompt 9).
 *
 * Run: bun scripts/promote-admin.ts <email> [--role admin|reviewer] [--name "..."]
 *
 * The role lives on the User row; the auth gate re-reads it from the
 * database at request time, so promotion takes effect on the next request.
 */

import { db } from '../src/lib/db'

function usage(): never {
  console.log('Usage: bun scripts/promote-admin.ts <email> [--role admin|reviewer] [--name "Full Name"]')
  process.exit(1)
}

const args = process.argv.slice(2)
const email = args[0]
if (!email || !email.includes('@')) usage()

const roleIndex = args.indexOf('--role')
const role = roleIndex >= 0 ? args[roleIndex + 1] : 'admin'
if (role !== 'admin' && role !== 'reviewer') usage()
const nameIndex = args.indexOf('--name')
const name = nameIndex >= 0 ? args[nameIndex + 1] : undefined

const normalized = email.toLowerCase()
const existing = await db.user.findUnique({ where: { email: normalized } })
if (!existing) {
  console.error(`No user exists with email ${normalized}; sign in once first so the account is created.`)
  process.exit(1)
}

await db.user.update({
  where: { email: normalized },
  data: { role, ...(name ? { name } : {}) },
})
console.log(`${normalized} is now role=${role}`)

await db.$disconnect()

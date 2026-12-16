/**
 * Reproduction of the Vercel "Dashboard unavailable" incident.
 *
 * Runs the exact database reads the candidate dashboard performs
 * (getCandidateDashboard -> examDefinition / examAttempt / examRegistration,
 * ops health -> cbtJob) against whatever DATABASE_URL is set, and prints
 * the raw Prisma error. Healthy DB -> three table lists; stale DB ->
 * Prisma P2021.
 */
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

async function main() {
  const definitions = await db.examDefinition.count()
  console.log('examDefinition rows:', definitions)
  const attempts = await db.examAttempt.count()
  console.log('examAttempt rows:', attempts)
  const registrations = await db.examRegistration.count()
  console.log('examRegistration rows:', registrations)
  const jobs = await db.cbtJob.count()
  console.log('cbtJob rows:', jobs)
  console.log('PROBE_OK')
  await db.$disconnect()
}

main().catch(async (error) => {
  console.log('PROBE_FAILED')
  console.log('error name:  ', error?.name)
  console.log('error code:  ', error?.code)
  console.log('error message:', error?.message)
  await db.$disconnect().catch(() => {})
  process.exit(1)
})

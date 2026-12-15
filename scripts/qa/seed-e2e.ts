/**
 * QA acceptance E2E seed (Prompt 23).
 *
 * Run: bun scripts/qa/seed-e2e.ts   (requires DATABASE_URL)
 *
 * Idempotently prepares the browser-E2E fixtures against the harness
 * database:
 *
 *   - qa.admin@netprep.test     (role admin)     password Qa#Mock2026
 *   - qa.candidate@netprep.test (role student)   password Qa#Mock2026
 *   - "QA Acceptance Mock — CBT Full Journey": a published managed
 *     examination (8 questions: 4 MCQ + 2 MSQ + 2 NAT, GATE-CS-2027 base,
 *     20 minutes, auto result release, 3 attempts allowed) that the
 *     candidate can start immediately.
 *
 * The seed is intentionally NOT cleaned up: it is the fixture the browser
 * E2E pass drives and it also gives the live preview a demo journey a
 * human can repeat. Re-running the seed resets the examination to a fresh
 * published state (previous QA attempts/registrations for this exam are
 * removed).
 */

import bcrypt from 'bcryptjs'
import { db } from '../../src/lib/db'
import {
  createManagedExam,
  publishManagedExam,
} from '../../src/lib/exam-builder/managed-exams'
import type { ExamBlueprint } from '../../src/lib/exam-builder/blueprint'

const ADMIN_EMAIL = 'qa.admin@netprep.test'
const CANDIDATE_EMAIL = 'qa.candidate@netprep.test'
const PASSWORD = 'Qa#Mock2026'
const EXAM_TITLE = 'QA Acceptance Mock — CBT Full Journey'

const ACTOR = {
  userId: 'qa-acceptance-admin',
  email: ADMIN_EMAIL,
  role: 'admin',
}

async function upsertUsers(): Promise<void> {
  const passwordHash = await bcrypt.hash(PASSWORD, 12)

  await db.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash, role: 'admin', name: 'QA Admin' },
    create: { email: ADMIN_EMAIL, name: 'QA Admin', passwordHash, role: 'admin' },
  })

  const candidate = await db.user.upsert({
    where: { email: CANDIDATE_EMAIL },
    update: { passwordHash, name: 'QA Candidate' },
    create: {
      email: CANDIDATE_EMAIL,
      name: 'QA Candidate',
      passwordHash,
      role: 'student',
    },
  })

  await db.userProfile.upsert({
    where: { userId: candidate.id },
    update: { name: 'QA Candidate', targetExam: 'GATE CS & IT' },
    create: {
      userId: candidate.id,
      name: 'QA Candidate',
      targetExam: 'GATE CS & IT',
      paperTwoSubject: 'Computer Science',
    },
  })
}

async function recreateExam(): Promise<{ id: string; code: string }> {
  const stale = await db.examDefinition.findFirst({
    where: { title: EXAM_TITLE },
    select: { id: true, code: true },
  })
  if (stale) {
    await db.examAttempt.deleteMany({ where: { examDefinitionId: stale.id } })
    await db.examRegistration.deleteMany({ where: { examDefinitionId: stale.id } })
    await db.examDefinition.delete({ where: { id: stale.id } })
  }

  const blueprint: ExamBlueprint = {
    schemaVersion: 1,
    mode: 'custom',
    baseProfileCode: 'GATE-CS-2027',
    bankCodes: [],
    randomization: {
      questionOrder: 'seeded',
      optionOrder: 'seeded',
      perAttemptSeed: true,
      seed: null,
    },
    durationMinutes: 20,
    negativeMarking: 'inherit',
    instructions: [
      'QA acceptance fixture — drives the full CBT browser journey.',
      'Answer types include MCQ, MSQ and NAT; marking follows GATE CS rules.',
    ],
    sections: [
      {
        id: 'qa-e2e-mcq',
        code: 'QA1',
        name: 'Single-correct (MCQ)',
        count: 4,
        marksPerQuestion: 2,
        source: { strategy: 'random' },
        difficultyMix: null,
        typeMix: { single: 4, multiple: 0, numeric: 0 },
        marksDistribution: null,
        allowDuplicates: false,
        requireVerified: true,
      },
      {
        id: 'qa-e2e-msq',
        code: 'QA2',
        name: 'Multiple-select (MSQ)',
        count: 2,
        marksPerQuestion: 2,
        source: { strategy: 'random' },
        difficultyMix: null,
        typeMix: { single: 0, multiple: 2, numeric: 0 },
        marksDistribution: null,
        allowDuplicates: false,
        requireVerified: true,
      },
      {
        id: 'qa-e2e-nat',
        code: 'QA3',
        name: 'Numeric answer (NAT)',
        count: 2,
        marksPerQuestion: 2,
        source: { strategy: 'random' },
        difficultyMix: null,
        typeMix: { single: 0, multiple: 0, numeric: 2 },
        marksDistribution: null,
        allowDuplicates: false,
        requireVerified: true,
      },
    ],
  }

  const managed = await createManagedExam(ACTOR, {
    title: EXAM_TITLE,
    description:
      'Browser E2E fixture for the Prompt 23 acceptance pass: start, answer MCQ/MSQ/NAT, review-mark, navigate, submit, review the evaluated result.',
    blueprint,
    controls: { resultRelease: 'auto', attemptLimit: 3 },
  })
  await publishManagedExam(ACTOR, managed.id, new Date())
  return { id: managed.id, code: managed.code }
}

async function main(): Promise<void> {
  await upsertUsers()
  const exam = await recreateExam()
  console.log(
    JSON.stringify(
      {
        admin: { email: ADMIN_EMAIL, password: PASSWORD },
        candidate: { email: CANDIDATE_EMAIL, password: PASSWORD },
        exam: { title: EXAM_TITLE, code: exam.code },
      },
      null,
      2,
    ),
  )
  await db.$disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await db.$disconnect()
  process.exit(1)
})

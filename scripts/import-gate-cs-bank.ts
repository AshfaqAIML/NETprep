/**
 * Import the original GATE-CS practice bank into the review queue (Prompt 11).
 *
 * Run: bun scripts/import-gate-cs-bank.ts
 *      bun scripts/import-gate-cs-bank.ts --area DL
 *      bun scripts/import-gate-cs-bank.ts --reset-review
 *
 * New rows are created with status "review". They are invisible to the CBT
 * pool until an administrator approves them through the audited workflow
 * (scripts/publish-gate-cs-bank.ts or /api/admin/questions/review).
 * Re-running the importer updates content without silently republishing a
 * rejected or archived question unless --reset-review is supplied.
 *
 * Bank placement is set at import time: General Aptitude rows join the
 * `gate-general-aptitude` bank, Engineering Mathematics and subject rows
 * join `gate-cs-original`, so the profile-scoped pools never depend on a
 * later backfill to become deliverable.
 */

import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { db } from '../src/lib/db'
import { ensureBank } from '../src/lib/qbank/banks'
import { GATE_BANK_AREAS, gateBankArea } from '../content/gate-cs/manifest'
import type { GateQuestion } from '../content/gate-cs/types'

const contentDir = join(import.meta.dir, '..', 'content', 'gate-cs')
const areaFilter = (() => {
  const index = process.argv.indexOf('--area')
  return index >= 0 ? process.argv[index + 1] : null
})()
const resetReview = process.argv.includes('--reset-review')

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Editorial Subject whose Unit hierarchy hosts each area's topics. General
 * Aptitude topics live under the Paper I editorial units the aptitude pool
 * already classifies from; subject topics live under the CS units.
 */
const EDITORIAL_SUBJECT: Record<string, string> = {
  'general-aptitude': 'Paper I — Teaching & Research Aptitude',
  'engineering-mathematics': 'Computer Science & Applications',
  'computer-science': 'Computer Science & Applications',
}

function bankCodeFor(question: GateQuestion): string {
  return question.gateSection === 'general-aptitude'
    ? 'gate-general-aptitude'
    : 'gate-cs-original'
}

function assertImportable(question: GateQuestion): void {
  if (!question.code || !/^GCS-[A-Z]{2,3}-\d{3}$/.test(question.code)) {
    throw new Error(`Invalid question code: ${question.code}`)
  }
  if (question.examName !== 'GATE CS') {
    throw new Error(`${question.code}: examName must be GATE CS`)
  }
  if (question.sourceType !== 'practice' || question.source !== 'NETPrep GATE-CS original practice bank') {
    throw new Error(`${question.code}: source must be NETPrep GATE-CS original practice bank`)
  }
  if (question.responseType === 'single' && !['A', 'B', 'C', 'D'].includes(question.correctAnswer ?? '')) {
    throw new Error(`${question.code}: invalid single-response answer`)
  }
  if (question.responseType === 'multiple') {
    const options = question.correctOptions ?? []
    if (options.length < 2 || options.length > 4) {
      throw new Error(`${question.code}: multiple-response answers need 2 to 4 letters`)
    }
  }
  if (question.responseType === 'numeric' && typeof question.numericAnswer !== 'number') {
    throw new Error(`${question.code}: numeric-answer questions need a numericAnswer`)
  }
  if (question.responseType !== 'numeric') {
    for (const key of ['A', 'B', 'C', 'D'] as const) {
      if (!question.options[key]?.trim()) {
        throw new Error(`${question.code}: option ${key} is empty`)
      }
    }
  }
}

const glob = new Bun.Glob('*-b*.ts')
const files = Array.from(glob.scanSync({ cwd: contentDir })).sort()
if (files.length === 0) {
  console.log('No GATE-CS bank batch files found.')
  process.exit(0)
}

const questions: GateQuestion[] = []
for (const file of files) {
  const bankModule = (await import(pathToFileURL(join(contentDir, file)).href)) as {
    questions?: GateQuestion[]
  }
  if (!Array.isArray(bankModule.questions)) {
    throw new Error(`${file}: must export a named questions array`)
  }
  for (const question of bankModule.questions) {
    if (areaFilter && question.area !== areaFilter) continue
    assertImportable(question)
    questions.push(question)
  }
}

// Ensure the two banks exist, then cache their ids for direct placement.
const bankIds = new Map<string, string>()
for (const code of ['gate-general-aptitude', 'gate-cs-original']) {
  const bank = await ensureBank(
    {
      code,
      name:
        code === 'gate-general-aptitude'
          ? 'GATE General Aptitude bank'
          : 'GATE CS & IT original bank',
      family: 'GATE',
      subjectCode: code === 'gate-general-aptitude' ? null : 'CS',
      description:
        code === 'gate-general-aptitude'
          ? 'Cross-subject General Aptitude pool shared by GATE CS and GATE DA (15 marks each).'
          : 'Original practice questions for GATE Computer Science and Information Technology.',
    },
    'system',
  )
  bankIds.set(code, bank.id)
}

const unitRows = await db.unit.findMany({ include: { subject: true } })
const unitIndex = new Map<string, { id: string }>()
for (const row of unitRows) {
  unitIndex.set(`${row.subject.name}::${row.name}`, { id: row.id })
}

const topicIndex = new Map<string, string>()
async function resolveTopic(question: GateQuestion): Promise<string> {
  const area = gateBankArea(question.area)
  const subjectName = EDITORIAL_SUBJECT[area.gateSection]
  const unit = unitIndex.get(`${subjectName}::${question.unit}`)
  if (!unit) {
    throw new Error(
      `${question.code}: editorial unit "${question.unit}" was not found under ${subjectName}`,
    )
  }
  const key = `${unit.id}::${question.topic}`
  const cached = topicIndex.get(key)
  if (cached) return cached
  const slug = slugify(question.topic)
  const topic = await db.topic.upsert({
    where: { unitId_slug: { unitId: unit.id, slug } },
    update: {},
    create: {
      unitId: unit.id,
      slug,
      name: question.topic,
      importance: 'medium',
    },
    select: { id: true },
  })
  topicIndex.set(key, topic.id)
  return topic.id
}

function answerKeyFor(question: GateQuestion): {
  correctAnswer: string
  correctOptions: string | null
  numericAnswer: number | null
  numericTolerance: number | null
  numericToleranceMode: string | null
  numericPrecision: number | null
} {
  if (question.responseType === 'single') {
    return {
      correctAnswer: question.correctAnswer ?? '',
      correctOptions: null,
      numericAnswer: null,
      numericTolerance: null,
      numericToleranceMode: null,
      numericPrecision: null,
    }
  }
  if (question.responseType === 'multiple') {
    const options = [...(question.correctOptions ?? [])].sort()
    return {
      correctAnswer: options.join(','),
      correctOptions: JSON.stringify(options),
      numericAnswer: null,
      numericTolerance: null,
      numericToleranceMode: null,
      numericPrecision: null,
    }
  }
  return {
    correctAnswer: String(question.numericAnswer),
    correctOptions: null,
    numericAnswer: question.numericAnswer ?? null,
    numericTolerance: question.numericTolerance ?? null,
    numericToleranceMode: question.numericToleranceMode ?? null,
    numericPrecision: question.numericPrecision ?? null,
  }
}

let created = 0
let updated = 0
let staged = 0
let published = 0

for (const question of questions) {
  const topicId = await resolveTopic(question)
  const answers = answerKeyFor(question)
  const bankId = bankIds.get(bankCodeFor(question))
  if (!bankId) throw new Error(`${question.code}: bank was not ensured`)

  const data = {
    topicId,
    // GATE-authored rows map their syllabus through the official GATE section
    // tag; they never carry a UGC syllabusUnit code.
    syllabusUnit: null,
    questionCode: question.code,
    examName: question.examName,
    subject: question.subject,
    subtopic: question.subtopic,
    cognitiveSkill: question.cognitiveSkill,
    marks: question.marks,
    batch: question.batch,
    provenance: question.provenance,
    verificationData: question.verification ? JSON.stringify(question.verification) : null,
    questionText: question.questionText,
    optionA: question.options.A,
    optionB: question.options.B,
    optionC: question.options.C,
    optionD: question.options.D,
    correctAnswer: answers.correctAnswer,
    correctOptions: answers.correctOptions,
    numericAnswer: answers.numericAnswer,
    numericTolerance: answers.numericTolerance,
    numericToleranceMode: answers.numericToleranceMode,
    numericPrecision: answers.numericPrecision,
    explanation: question.explanation,
    difficulty: question.difficulty,
    questionType: question.questionType,
    paper: question.paper,
    responseType: question.responseType,
    presentationType: question.presentationType,
    passage: question.passage ?? null,
    codeSnippet: question.codeSnippet ?? null,
    tableMarkdown: question.tableMarkdown ?? null,
    imageUrl: question.imageUrl ?? null,
    gateSection: question.gateSection,
    sourceType: 'practice',
    isPYQ: false,
    pyqYear: null,
    pyqSession: null,
    pyqShift: null,
    pyqQuestionNumber: null,
    pyqExamDate: null,
    pyqPaperId: null,
    source: question.source,
    sourceUrl: question.sourceUrl ?? null,
    sourceReference: question.code,
    answerKeyRef: question.verification ? 'NETPrep verification harness' : null,
    verificationStatus: 'unverified',
    answerConfidence: 'medium',
    answerSource: question.verification
      ? 'NETPrep independent verification harness'
      : 'NETPrep editorial review',
    fingerprint: `gate-cs-bank-${question.code}`,
    isCurrentSyllabus: true,
    syllabusVersion: '2027',
    learningObjective: question.learningObjective,
    tags: question.tags.join(','),
  }

  const existing = await db.question.findUnique({
    where: { questionCode: question.code },
    select: { id: true, status: true },
  })

  if (existing) {
    await db.question.update({
      where: { id: existing.id },
      data: resetReview
        ? {
            ...data,
            status: 'review',
            verified: false,
            verifiedAt: null,
            verificationStatus: 'unverified',
            answerConfidence: 'medium',
            reviewedBy: null,
            reviewNotes: null,
          }
        : data,
    })
    updated += 1
    if (resetReview) staged += 1
    else if (existing.status === 'published') published += 1
  } else {
    await db.question.create({
      data: {
        ...data,
        bankId,
        status: 'review',
        verified: false,
        verifiedAt: null,
        verificationStatus: 'unverified',
        answerConfidence: 'medium',
        reviewedBy: null,
        reviewNotes: null,
      },
    })
    created += 1
    staged += 1
  }
}

console.log(
  `GATE-CS bank import: ${created} created, ${updated} updated, ${staged} staged for review, ${published} already published.`,
)
const bankRows = await db.question.groupBy({
  by: ['gateSection', 'responseType', 'status'],
  where: { questionCode: { startsWith: 'GCS-' } },
  _count: { _all: true },
})
for (const row of bankRows) {
  console.log(
    `  ${row.gateSection ?? '(none)'} ${row.responseType} ${row.status}: ${row._count._all}`,
  )
}
for (const area of GATE_BANK_AREAS) {
  if (areaFilter && area.code !== areaFilter) continue
  const rows = await db.question.count({
    where: { questionCode: { startsWith: `GCS-${area.code}-` } },
  })
  console.log(
    `  ${area.code} ${area.name}: ${rows} rows in the database (target ${area.targetCount})`,
  )
}

await db.$disconnect()

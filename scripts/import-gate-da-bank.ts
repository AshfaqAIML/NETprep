/**
 * Import the original GATE-DA practice bank into the review queue (Prompt 12).
 *
 * Run: bun scripts/import-gate-da-bank.ts
 *      bun scripts/import-gate-da-bank.ts --area PS
 *      bun scripts/import-gate-da-bank.ts --reset-review
 *
 * The importer first ensures the editorial DA taxonomy exists: a dedicated
 * subject "Data Science & Artificial Intelligence" whose seven units mirror
 * the official GATE 2027 DA syllabus sections exactly (the "complete syllabus
 * taxonomy" deliverable). Both subject and units are created idempotently, so
 * re-running the importer is always safe.
 *
 * New rows are created with status "review". They are invisible to the CBT
 * pool until an administrator approves them through the audited workflow
 * (scripts/publish-gate-da-bank.ts or /api/admin/questions/review).
 * Re-running the importer updates content without silently republishing a
 * rejected or archived question unless --reset-review is supplied.
 *
 * Bank placement is set at import time: every DA row joins the
 * `gate-da-original` bank (General Aptitude rows come from the shared
 * Prompt-11 `gate-general-aptitude` bank and are never authored here), so the
 * profile-scoped pool never depends on a later backfill to become
 * deliverable.
 */

import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { db } from '../src/lib/db'
import { ensureBank } from '../src/lib/qbank/banks'
import {
  GATE_DA_BANK_AREAS,
  GATE_DA_EDITORIAL_SUBJECT,
  gateDaBankArea,
} from '../content/gate-da/manifest'
import type { GateDaQuestion } from '../content/gate-da/types'

const contentDir = join(import.meta.dir, '..', 'content', 'gate-da')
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

// ---------------------------------------------------------------------------
// Editorial taxonomy: the GATE DA syllabus as Subject > Units (idempotent)
// ---------------------------------------------------------------------------

async function ensureDaTaxonomy(): Promise<string> {
  const subject = await db.subject.upsert({
    where: { slug: GATE_DA_EDITORIAL_SUBJECT.slug },
    update: {},
    create: {
      slug: GATE_DA_EDITORIAL_SUBJECT.slug,
      name: GATE_DA_EDITORIAL_SUBJECT.name,
      code: GATE_DA_EDITORIAL_SUBJECT.code,
      paper: GATE_DA_EDITORIAL_SUBJECT.paper,
      description: GATE_DA_EDITORIAL_SUBJECT.description,
    },
  })
  const unitIds = new Map<string, string>()
  let order = 0
  for (const area of GATE_DA_BANK_AREAS) {
    order += 1
    const slug = slugify(area.unit)
    const unit = await db.unit.upsert({
      where: { subjectId_slug: { subjectId: subject.id, slug } },
      update: {},
      create: {
        subjectId: subject.id,
        slug,
        name: area.unit,
        number: order,
        description: `Official GATE 2027 DA syllabus section ${area.syllabusSectionId}: ${area.name}.`,
      },
    })
    unitIds.set(area.unit, unit.id)
  }
  console.log(
    `[import-gate-da-bank] taxonomy ready: subject "${GATE_DA_EDITORIAL_SUBJECT.name}" with ${unitIds.size} official-section units`,
  )
  return subject.id
}

// ---------------------------------------------------------------------------
// Bank placement
// ---------------------------------------------------------------------------

function assertImportable(question: GateDaQuestion): void {
  if (!question.code || !/^GDA-[A-Z]{2,3}-\d{3}$/.test(question.code)) {
    throw new Error(`Invalid question code: ${question.code}`)
  }
  if (question.examName !== 'GATE DA') {
    throw new Error(`${question.code}: examName must be GATE DA`)
  }
  if (question.sourceType !== 'practice' || question.source !== 'CS Prep GATE-DA original practice bank') {
    throw new Error(`${question.code}: source must be CS Prep GATE-DA original practice bank`)
  }
  if (question.gateSection !== 'data-science-ai' || question.paper !== 'II') {
    throw new Error(`${question.code}: DA bank rows must be data-science-ai / paper II`)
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
  console.log('No GATE-DA bank batch files found.')
  process.exit(0)
}

const questions: GateDaQuestion[] = []
for (const file of files) {
  const bankModule = (await import(pathToFileURL(join(contentDir, file)).href)) as {
    questions?: GateDaQuestion[]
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

await ensureDaTaxonomy()

// Ensure the DA bank exists, then cache its id for direct placement.
const bank = await ensureBank(
  {
    code: 'gate-da-original',
    name: 'GATE Data Science & AI original bank',
    family: 'GATE',
    subjectCode: 'DA',
    description:
      'Original practice questions for GATE Data Science and Artificial Intelligence (GATE 2027 DA syllabus).',
  },
  'system',
)
const bankId = bank.id

const topicIndex = new Map<string, string>()
async function resolveTopic(question: GateDaQuestion): Promise<string> {
  const area = gateDaBankArea(question.area)
  const unitRow = await db.unit.findFirst({
    where: {
      subject: { slug: GATE_DA_EDITORIAL_SUBJECT.slug },
      name: area.unit,
    },
    select: { id: true },
  })
  if (!unitRow) {
    throw new Error(
      `${question.code}: editorial unit "${area.unit}" was not found under ${GATE_DA_EDITORIAL_SUBJECT.name}`,
    )
  }
  const key = `${unitRow.id}::${question.topic}`
  const cached = topicIndex.get(key)
  if (cached) return cached
  const slug = slugify(question.topic)
  const topic = await db.topic.upsert({
    where: { unitId_slug: { unitId: unitRow.id, slug } },
    update: {},
    create: {
      unitId: unitRow.id,
      slug,
      name: question.topic,
      importance: 'medium',
    },
    select: { id: true },
  })
  topicIndex.set(key, topic.id)
  return topic.id
}

function answerKeyFor(question: GateDaQuestion): {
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
    answerKeyRef: question.verification ? 'CS Prep verification harness' : null,
    verificationStatus: 'unverified',
    answerConfidence: 'medium',
    answerSource: question.verification
      ? 'CS Prep independent verification harness'
      : 'CS Prep editorial review',
    fingerprint: `gate-da-bank-${question.code}`,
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
  `GATE-DA bank import: ${created} created, ${updated} updated, ${staged} staged for review, ${published} already published.`,
)
const bankRows = await db.question.groupBy({
  by: ['gateSection', 'responseType', 'status'],
  where: { questionCode: { startsWith: 'GDA-' } },
  _count: { _all: true },
})
for (const row of bankRows) {
  console.log(
    `  ${row.gateSection ?? '(none)'} ${row.responseType} ${row.status}: ${row._count._all}`,
  )
}
for (const area of GATE_DA_BANK_AREAS) {
  if (areaFilter && area.code !== areaFilter) continue
  const rows = await db.question.count({
    where: { questionCode: { startsWith: `GDA-${area.code}-` } },
  })
  console.log(
    `  ${area.code} ${area.name}: ${rows} rows in the database (target ${area.targetCount})`,
  )
}

await db.$disconnect()

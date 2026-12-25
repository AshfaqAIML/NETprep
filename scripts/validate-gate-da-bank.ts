/**
 * Independent validator for the CS Prep GATE-DA original practice bank.
 *
 * Run: bun scripts/validate-gate-da-bank.ts
 *      bun scripts/validate-gate-da-bank.ts --area PS
 *
 * Structural checks are always applied, and every question carrying
 * mathematics, code, SQL, automata, graphs or Boolean circuits is re-computed
 * here through the shared editorial harness (src/lib/qbank/verification.ts):
 * a question cannot reach the administrator review queue unless its answer
 * survives the independent executable check. This mirrors the GATE-CS and
 * UGC validators on the shared, bank-generic harness.
 *
 * Beyond the GATE-CS rules this validator also enforces:
 *  - every question belongs to the official DA subject component
 *    (gateSection 'data-science-ai', paper II) — the DA paper has no
 *    Engineering Mathematics component;
 *  - the editorial unit matches the question's official syllabus section;
 *  - no question text duplicates the UGC or GATE-CS banks after
 *    normalization (cross-bank dedupe).
 */

import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  runExecutableVerification,
  tieToCorrectOption,
  verificationSchema,
  normalizeVerificationText,
  type QuestionVerification,
} from '../src/lib/qbank/verification'
import {
  GATE_DA_BANK_AREAS,
  GATE_DA_BANK_REQUIRED_TAGS,
  GATE_DA_BANK_TOTAL,
  gateDaBankArea,
} from '../content/gate-da/manifest'
import type { GateDaQuestion } from '../content/gate-da/types'

const contentDir = join(import.meta.dir, '..', 'content', 'gate-da')
const crossBankDirs = [
  join(import.meta.dir, '..', 'content', 'gate-cs'),
  join(import.meta.dir, '..', 'content', 'ugc-net'),
]
const areaFilter = (() => {
  const index = process.argv.indexOf('--area')
  return index >= 0 ? process.argv[index + 1] : null
})()
const verbose = process.argv.includes('--verbose')

const failures: string[] = []
const warnings: string[] = []
const questions: Array<{ question: GateDaQuestion; file: string }> = []

function fail(message: string): void {
  failures.push(message)
}

function warn(message: string): void {
  warnings.push(message)
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function normalize(value: string): string {
  return normalizeVerificationText(value)
}

function normalizedQuestion(question: GateDaQuestion): string {
  return normalize(
    [
      question.questionText,
      question.passage ?? '',
      question.codeSnippet ?? '',
      question.tableMarkdown ?? '',
    ].join(' '),
  )
}

function hasTag(question: GateDaQuestion, tag: string): boolean {
  return question.tags.some((entry) => entry.toLowerCase() === tag.toLowerCase())
}

const QUESTION_TYPE_FOR: Record<GateDaQuestion['responseType'], string> = {
  single: 'mcq',
  multiple: 'msq',
  numeric: 'nat',
}

// ---------------------------------------------------------------------------
// Code execution (authored programs run only here, never in an HTTP route)
// ---------------------------------------------------------------------------

function runProcess(command: string, args: string[], timeout = 8000): {
  stdout: string
  stderr: string
  exitCode: number
} {
  const result = Bun.spawnSync({
    cmd: [command, ...args],
    stdout: 'pipe',
    stderr: 'pipe',
    timeout,
  })
  return {
    stdout: new TextDecoder().decode(result.stdout).trim(),
    stderr: new TextDecoder().decode(result.stderr).trim(),
    exitCode: result.exitCode ?? -1,
  }
}

function verifyCode(
  verification: Extract<QuestionVerification, { kind: 'code' }>,
): void {
  let result = { stdout: '', stderr: '', exitCode: -1 }
  if (verification.language === 'javascript') {
    result = runProcess('bun', ['-e', verification.code])
  } else {
    result = runProcess('python', ['-c', verification.code])
    if (result.exitCode === -1 || result.stderr.includes('not found')) {
      result = runProcess('py', ['-c', verification.code])
    }
  }
  if (result.exitCode !== 0) {
    throw new Error(
      `code exited with ${result.exitCode}: ${result.stderr || result.stdout || 'no output'}`,
    )
  }
  if (result.stdout !== verification.expectedOutput.trim()) {
    throw new Error(
      `code output mismatch: expected "${verification.expectedOutput.trim()}", got "${result.stdout}"`,
    )
  }
}

// ---------------------------------------------------------------------------
// Executable evidence, shared harness + bank-specific tie rules
// ---------------------------------------------------------------------------

function correctOptionTexts(question: GateDaQuestion): string[] {
  if (question.responseType === 'single' && question.correctAnswer) {
    const text = question.options[question.correctAnswer]
    return isNonEmpty(text) ? [text] : []
  }
  if (question.responseType === 'multiple') {
    return (question.correctOptions ?? []).map((letter) => question.options[letter])
  }
  return []
}

function verifyEvidence(question: GateDaQuestion): void {
  const verification = question.verification
  if (!verification) return

  const parsed = verificationSchema.safeParse(verification)
  if (!parsed.success) {
    throw new Error(`verification metadata is malformed: ${parsed.error.issues[0]?.message}`)
  }
  const evidence = parsed.data

  if (evidence.kind === 'code') {
    verifyCode(evidence)
  } else {
    const outcome = runExecutableVerification(evidence)
    if (outcome.status === 'fail') {
      throw new Error(`${evidence.kind} verification failed: ${outcome.detail}`)
    }
  }

  // A numeric-answer question must agree with its recomputed evidence.
  if (
    question.responseType === 'numeric' &&
    evidence.kind === 'math' &&
    typeof question.numericAnswer === 'number'
  ) {
    const tolerance = evidence.tolerance ?? 1e-9
    if (Math.abs(evidence.expected - question.numericAnswer) > tolerance) {
      throw new Error(
        `math evidence expects ${evidence.expected} but the numeric answer key is ${question.numericAnswer}`,
      )
    }
  }

  const texts = correctOptionTexts(question)
  if (texts.length === 0) return
  if (question.responseType === 'single') {
    const tie = tieToCorrectOption(evidence, texts[0])
    if (!tie.ok) throw new Error(tie.reason)
    return
  }
  if (evidence.answerMatch) {
    const needle = normalize(evidence.answerMatch)
    if (!texts.some((text) => normalize(text).includes(needle))) {
      throw new Error(
        `verification.answerMatch "${evidence.answerMatch}" is not present in any correct option`,
      )
    }
  }
}

// ---------------------------------------------------------------------------
// Structural checks
// ---------------------------------------------------------------------------

const LETTERS = ['A', 'B', 'C', 'D'] as const

function validateStructure(question: GateDaQuestion, file: string): void {
  const label = question.code || file
  if (!/^GDA-[A-Z]{2,3}-\d{3}$/.test(question.code)) {
    fail(`${label}: question code must match GDA-PS-001`)
  }
  const areaCode = question.code.split('-')[1]
  if (areaCode !== question.area) {
    fail(`${label}: question code area ${areaCode} does not match the declared area ${question.area}`)
  }
  const area = (() => {
    try {
      return gateDaBankArea(question.area)
    } catch {
      fail(`${label}: unknown area ${question.area}`)
      return null
    }
  })()
  if (area) {
    if (question.gateSection !== area.gateSection) {
      fail(`${label}: gateSection must be ${area.gateSection} for area ${area.code}`)
    }
    if (question.paper !== area.paper) {
      fail(`${label}: paper must be ${area.paper} for area ${area.code}`)
    }
    if (question.subject !== area.subject) {
      fail(`${label}: subject must be "${area.subject}" for area ${area.code}`)
    }
    if (question.unit !== area.unit) {
      fail(`${label}: unit "${question.unit}" must be the official section unit "${area.unit}" for ${area.code}`)
    }
    if (!area.coverage.some((entry) => normalize(question.topic).includes(normalize(entry.split(':')[0].split('(')[0].split(' such as ')[0]).slice(0, 12)))) {
      // Coverage strings are prose; a loose keyword overlap check only.
      const topicWords = normalize(question.topic).split(' ')
      const coverageBlob = normalize(area.coverage.join(' '))
      if (!topicWords.some((word) => word.length >= 4 && coverageBlob.includes(word))) {
        warn(`${label}: topic "${question.topic}" has no obvious coverage-string overlap; review the manifest`)
      }
    }
  }
  if (question.gateSection !== 'data-science-ai') {
    fail(`${label}: the DA bank authors only data-science-ai questions (General Aptitude is shared)`)
  }
  if (question.examName !== 'GATE DA') fail(`${label}: examName must be GATE DA`)
  if (question.marks !== 1 && question.marks !== 2) {
    fail(`${label}: marks must be 1 or 2`)
  }
  if (!['easy', 'medium', 'hard'].includes(question.difficulty)) {
    fail(`${label}: invalid difficulty ${question.difficulty}`)
  }
  if (
    !['remember', 'understand', 'apply', 'analyse', 'evaluate', 'create'].includes(
      question.cognitiveSkill,
    )
  ) {
    fail(`${label}: invalid cognitiveSkill ${question.cognitiveSkill}`)
  }
  if (QUESTION_TYPE_FOR[question.responseType] !== question.questionType) {
    fail(
      `${label}: questionType ${question.questionType} does not match responseType ${question.responseType}`,
    )
  }
  if (
    ![
      'text',
      'passage',
      'table',
      'diagram',
      'code',
      'mathematical',
      'data-interpretation',
    ].includes(question.presentationType)
  ) {
    fail(`${label}: invalid presentationType ${question.presentationType}`)
  }
  if (!isNonEmpty(question.topic)) fail(`${label}: topic is required`)
  if (!isNonEmpty(question.subtopic)) fail(`${label}: subtopic is required`)
  if (!isNonEmpty(question.learningObjective)) {
    fail(`${label}: learningObjective is required`)
  }
  if (!isNonEmpty(question.batch) || !/^[A-Z]{2,3}-B\d+$/.test(question.batch)) {
    fail(`${label}: batch must look like PS-B1`)
  }
  if (!question.batch.startsWith(question.area)) {
    fail(`${label}: batch must start with ${question.area}`)
  }
  if (question.source !== 'CS Prep GATE-DA original practice bank') {
    fail(`${label}: source must be CS Prep GATE-DA original practice bank`)
  }
  if (question.sourceType !== 'practice') fail(`${label}: sourceType must be practice`)
  if (!isNonEmpty(question.provenance)) fail(`${label}: provenance is required`)
  if (!Array.isArray(question.tags) || question.tags.length === 0) {
    fail(`${label}: at least one tag is required`)
  }
  if (!isNonEmpty(question.explanation) || question.explanation.trim().length < 80) {
    fail(`${label}: explanation must be at least 80 characters and teach the concept`)
  }
  if (!isNonEmpty(question.questionText)) fail(`${label}: questionText is required`)

  // Response-type specific answer-key checks.
  if (question.responseType === 'single') {
    if (!LETTERS.includes(question.correctAnswer ?? '')) {
      fail(`${label}: single-response questions need exactly one correct option letter`)
    }
    if (question.correctOptions) {
      fail(`${label}: single-response questions must not declare correctOptions`)
    }
  } else if (question.responseType === 'multiple') {
    const selected = question.correctOptions ?? []
    if (
      selected.length < 2 ||
      selected.length > 4 ||
      selected.some((letter) => !LETTERS.includes(letter))
    ) {
      fail(`${label}: multiple-response questions need 2 to 4 valid option letters`)
    }
    if (new Set(selected).size !== selected.length) {
      fail(`${label}: correctOptions contains duplicates`)
    }
    const sorted = [...selected].sort()
    if (JSON.stringify(selected) !== JSON.stringify(sorted)) {
      fail(`${label}: correctOptions must be sorted, e.g. ["A", "C"]`)
    }
    if (question.correctAnswer) {
      fail(`${label}: multiple-response questions must not declare correctAnswer`)
    }
  } else {
    if (typeof question.numericAnswer !== 'number' || !Number.isFinite(question.numericAnswer)) {
      fail(`${label}: numeric-answer questions need a finite numericAnswer`)
    }
    if ((question.numericTolerance ?? 0) < 0) {
      fail(`${label}: numericTolerance cannot be negative`)
    }
    if (
      question.numericToleranceMode !== undefined &&
      !['absolute', 'relative', 'none'].includes(question.numericToleranceMode)
    ) {
      fail(`${label}: numericToleranceMode must be absolute, relative or none`)
    }
    if (
      question.numericPrecision !== undefined &&
      (!Number.isInteger(question.numericPrecision) ||
        question.numericPrecision < 0 ||
        question.numericPrecision > 12)
    ) {
      fail(`${label}: numericPrecision must be an integer between 0 and 12`)
    }
    if (question.correctAnswer || (question.correctOptions ?? []).length > 0) {
      fail(`${label}: numeric-answer questions must not declare option answers`)
    }
  }

  // Options: present for single/multiple, blank for numeric (GATE NAT style).
  const options = question.options
  if (!options || typeof options !== 'object') {
    fail(`${label}: options object is required`)
    return
  }
  for (const key of LETTERS) {
    const text = options[key]
    if (question.responseType === 'numeric') {
      if (typeof text === 'string' && text.trim()) {
        fail(`${label}: numeric-answer questions must keep option ${key} blank`)
      }
    } else if (!isNonEmpty(text)) {
      fail(`${label}: option ${key} is empty`)
    }
  }
  if (question.responseType !== 'numeric') {
    const seen = new Set<string>()
    for (const key of LETTERS) {
      const normalized = normalize(options[key])
      if (seen.has(normalized)) fail(`${label}: options contain a duplicate`)
      seen.add(normalized)
    }
  }

  if (question.presentationType === 'passage' && !isNonEmpty(question.passage)) {
    fail(`${label}: passage presentation requires passage text`)
  }
  if (
    (question.presentationType === 'table' ||
      question.presentationType === 'data-interpretation') &&
    !isNonEmpty(question.tableMarkdown)
  ) {
    fail(`${label}: ${question.presentationType} presentation requires tableMarkdown`)
  }
  if (question.presentationType === 'code' && !isNonEmpty(question.codeSnippet)) {
    fail(`${label}: code presentation requires codeSnippet`)
  }
  if (
    question.presentationType === 'mathematical' &&
    !question.questionText.includes('$') &&
    !question.tableMarkdown
  ) {
    warn(`${label}: mathematical presentation carries no math marker; review the rendering`)
  }
  if (question.responseType === 'numeric' && question.presentationType === 'code') {
    warn(`${label}: code-presented NAT questions are allowed but review the rendering`)
  }

  // Provenance discipline: original practice content never claims to be a past
  // examination question.
  const lowerText = `${question.questionText}\n${question.explanation}`.toLowerCase()
  for (const phrase of [
    'previous year',
    'previous-year',
    'past paper',
    'asked in gate',
    'asked in ugc net',
    'official question',
  ]) {
    if (lowerText.includes(phrase)) {
      fail(
        `${label}: original practice content must not claim to be a past examination question (${phrase})`,
      )
    }
  }

  // Evidence requirements: computable formats must carry executable proof.
  const requiresVerification =
    question.responseType === 'numeric' ||
    question.presentationType === 'code' ||
    question.presentationType === 'mathematical' ||
    ['code', 'sql', 'automata', 'dfa', 'graph', 'circuit', 'boolean', 'calculation'].some(
      (tag) => hasTag(question, tag),
    )
  if (requiresVerification && !question.verification) {
    fail(`${label}: a calculation/code/SQL/automata/graph/circuit question needs verification metadata`)
  }
  if (question.verification) {
    try {
      verifyEvidence(question)
    } catch (error) {
      fail(`${label}: verification failed — ${(error as Error).message}`)
    }
  }
}

// ---------------------------------------------------------------------------
// Load and run
// ---------------------------------------------------------------------------

const glob = new Bun.Glob('*-b*.ts')
const files = Array.from(glob.scanSync({ cwd: contentDir })).sort()
if (files.length === 0) {
  console.log('No GATE-DA bank batch files found.')
  process.exit(0)
}

for (const file of files) {
  if (file === 'types.ts' || file === 'manifest.ts') continue
  const bankModule = (await import(pathToFileURL(join(contentDir, file)).href)) as {
    questions?: GateDaQuestion[]
  }
  if (!Array.isArray(bankModule.questions)) {
    fail(`${file}: must export a named questions array`)
    continue
  }
  for (const question of bankModule.questions) {
    if (areaFilter && question.area !== areaFilter) continue
    questions.push({ question, file })
    validateStructure(question, file)
  }
}

const codes = new Map<string, string>()
const texts = new Map<string, string>()
for (const { question, file } of questions) {
  if (codes.has(question.code)) {
    fail(`${file}: duplicate question code ${question.code}`)
  } else {
    codes.set(question.code, file)
  }
  const normalized = normalizedQuestion(question)
  if (texts.has(normalized)) {
    fail(
      `${file}: question ${question.code} duplicates ${texts.get(normalized)} after normalisation`,
    )
  } else {
    texts.set(normalized, question.code)
  }
}

// Cross-bank dedupe: no DA question may restate UGC or GATE-CS material.
for (const dir of crossBankDirs) {
  const otherFiles = Array.from(glob.scanSync({ cwd: dir })).sort()
  for (const file of otherFiles) {
    if (file === 'types.ts' || file === 'manifest.ts' || file === '_template.ts') continue
    const bankModule = (await import(pathToFileURL(join(dir, file)).href)) as {
      questions?: Array<{ questionText: string; passage?: string; codeSnippet?: string; tableMarkdown?: string }>
    }
    if (!Array.isArray(bankModule.questions)) continue
    for (const other of bankModule.questions) {
      const normalized = normalize(
        [
          other.questionText,
          other.passage ?? '',
          other.codeSnippet ?? '',
          other.tableMarkdown ?? '',
        ].join(' '),
      )
      if (texts.has(normalized)) {
        fail(`question ${texts.get(normalized)} duplicates ${file} material after normalisation`)
      }
    }
  }
}

const byArea = new Map<string, GateDaQuestion[]>()
for (const { question } of questions) {
  const list = byArea.get(question.area) ?? []
  list.push(question)
  byArea.set(question.area, list)
}

for (const area of GATE_DA_BANK_AREAS) {
  if (areaFilter && area.code !== areaFilter) continue
  const list = byArea.get(area.code) ?? []
  if (list.length !== area.targetCount) {
    fail(`${area.code}: expected ${area.targetCount} questions, found ${list.length}`)
  }
  const topics = new Set(list.map((question) => normalize(question.topic)))
  const subtopics = new Set(list.map((question) => normalize(question.subtopic)))
  if (topics.size < 3) fail(`${area.code}: expected at least 3 distinct topics, found ${topics.size}`)
  if (subtopics.size < 4) {
    fail(`${area.code}: expected at least 4 distinct subtopics, found ${subtopics.size}`)
  }
  const cognitiveSkills = new Set(list.map((question) => question.cognitiveSkill))
  if (cognitiveSkills.size < 3) {
    fail(`${area.code}: expected at least 3 cognitive skills, found ${cognitiveSkills.size}`)
  }
  const presentationTypes = new Set(list.map((question) => question.presentationType))
  if (presentationTypes.size < 2) {
    fail(`${area.code}: expected at least 2 presentation types`)
  }
  const difficultyCounts = { easy: 0, medium: 0, hard: 0 }
  for (const question of list) difficultyCounts[question.difficulty] += 1
  for (const [difficulty, count] of Object.entries(difficultyCounts)) {
    if (list.length > 0 && count < Math.ceil(list.length * 0.15)) {
      fail(
        `${area.code}: too few ${difficulty} questions (${count}/${list.length}); aim for a balanced paper`,
      )
    }
  }
  const answerCounts = { A: 0, B: 0, C: 0, D: 0 }
  const optioned = list.filter(
    (question) => question.responseType === 'single' || question.responseType === 'multiple',
  )
  for (const question of optioned) {
    const letters =
      question.responseType === 'single'
        ? [question.correctAnswer ?? '']
        : question.correctOptions ?? []
    for (const letter of letters) answerCounts[letter] += 1
  }
  for (const [option, count] of Object.entries(answerCounts)) {
    if (optioned.length >= 4 && count === 0) {
      fail(`${area.code}: no correct answer uses option ${option}`)
    }
    if (optioned.length > 0 && count > Math.ceil(optioned.length * 0.5)) {
      warn(`${area.code}: option ${option} is the answer ${count} times`)
    }
  }
  for (const requirement of GATE_DA_BANK_REQUIRED_TAGS[area.code] ?? []) {
    const count = list.filter((question) => hasTag(question, requirement.tag)).length
    if (count < requirement.min) {
      fail(
        `${area.code}: tag "${requirement.tag}" needs at least ${requirement.min} questions, found ${count}`,
      )
    }
  }
}

if (verbose) {
  for (const warning of warnings) console.log(`WARN  ${warning}`)
}

if (failures.length > 0) {
  console.error(`\nGATE-DA bank validation failed with ${failures.length} issue(s):`)
  for (const failure of failures) console.error(`  FAIL  ${failure}`)
  process.exit(1)
}

const total = questions.length
if (total !== GATE_DA_BANK_TOTAL) {
  console.error(
    `\nGATE-DA bank validation failed: authored ${total} questions but the manifest plans ${GATE_DA_BANK_TOTAL}`,
  )
  process.exit(1)
}
const byType = {
  single: questions.filter((q) => q.question.responseType === 'single').length,
  multiple: questions.filter((q) => q.question.responseType === 'multiple').length,
  numeric: questions.filter((q) => q.question.responseType === 'numeric').length,
}
const verified = questions.filter((q) => q.question.verification).length
console.log(
  `GATE-DA bank validation passed: ${total} questions across ${byArea.size} areas ` +
    `(single ${byType.single}, MSQ ${byType.multiple}, NAT ${byType.numeric}; ${verified} with executable evidence).`,
)
for (const area of GATE_DA_BANK_AREAS) {
  if (areaFilter && area.code !== areaFilter) continue
  const list = byArea.get(area.code) ?? []
  console.log(
    `  ${area.code} ${area.name}: ${list.length} authored (pool ${area.gateSection}, unit ${area.unit})`,
  )
}

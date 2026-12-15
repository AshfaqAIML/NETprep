/**
 * Generation engines for the expansion pipeline (Prompt 13).
 *
 * Four strategies compose candidates as interchange-shaped payloads with
 * attached evidence. The engines STAMP a proposed answer but never validate
 * it — the independent solver (solver.ts) re-derives every answer from the
 * rendered text, the editorial harness re-computes the mechanical evidence,
 * and a human approves one candidate at a time. There is no bulk publish path
 * anywhere in this module.
 *
 * Strategies:
 *   numeric — seeded parameter instantiation of a numeric template
 *   code    — structured-IR program families with dual execution
 *   concept — curated registry assembly with documented misconception distractors
 *   variant — re-run of a base template seeded from a published anchor
 */

import type { QuestionVerification } from '../verification'
import type { CandidateDifficulty, ExpansionResponseType, TemplateTopic } from './templates'
import { findTemplate, MAX_BATCH_COUNT } from './templates'
import type { NumericTemplateSpec, NumericInstantiation } from './templates-numeric'
import { renderAnswer } from './templates-numeric'
import {
  RECURSION_TEMPLATE_ID,
  buildRecursionProgram,
  renderProgramC,
  renderProgramJs,
  renderRecursionC,
  renderRecursionJs,
  runProgram,
  runRecursion,
  withCondBound,
  withDivisor,
  withInit,
  type CodeProgram,
} from './templates-code'
import { CONCEPT_TEMPLATE_SPECS, type ConceptRow } from './templates-concept'
import { hashString, mulberry32, type SeededRandom } from './rng'
import { solveCodeProgram, solveConceptQuestion, solveNumericStem } from './solver'

void MAX_BATCH_COUNT

// ---------------------------------------------------------------------------
// Candidate payload (interchange-shaped, safe: it carries the answer because
// it never leaves the admin surface)
// ---------------------------------------------------------------------------

export interface CandidatePayload {
  questionText: string
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  responseType: 'single' | 'numeric'
  correctAnswer: string
  numericAnswer: number | null
  numericTolerance: number | null
  numericToleranceMode: string | null
  numericPrecision: number | null
  explanation: string
  difficulty: CandidateDifficulty
  presentationType: 'text' | 'code'
  codeSnippet: string | null
  passage: string | null
  tableMarkdown: string | null
  paper: 'I' | 'II'
  syllabusUnit: string | null
  gateSection: string | null
  examName: string
  subject: string
  subtopic: string
  marks: number
  tags: string
  learningObjective: string
  cognitiveSkill: 'remember' | 'understand' | 'apply' | 'analyse'
  sourceType: 'practice'
  source: string
  sourceReference: string | null
  questionCode: string | null
}

export interface EngineCandidate {
  payload: CandidatePayload
  evidence: {
    generation: {
      templateId: string
      strategy: string
      seed: number
      difficulty: CandidateDifficulty
      generatorVersion: string
      note: string
    }
    /** Harness evidence stored on the imported question at approval time. */
    verification: QuestionVerification | null
    /** Precomputed independent-solve expectation (re-run by the service). */
    solver: string
  }
}

const GENERATOR_VERSION = '1'

/** Deterministic option shuffling: place values into letters A-D. */
function placeOptions(values: Array<{ text: string; correct: boolean }>, rng: SeededRandom): {
  options: { A: string; B: string; C: string; D: string }
  correctAnswer: string
} {
  const slots = ['A', 'B', 'C', 'D'] as const
  const shuffled = rng.shuffle(values.map((value) => ({ ...value })))
  const options = { A: '', B: '', C: '', D: '' }
  let correctAnswer = ''
  shuffled.forEach((value, index) => {
    const letter = slots[index] as (typeof slots)[number]
    options[letter] = value.text
    if (value.correct) correctAnswer = letter
  })
  return { options, correctAnswer }
}

function basePayload(topic: TemplateTopic, difficulty: CandidateDifficulty): Omit<CandidatePayload, 'questionText' | 'optionA' | 'optionB' | 'optionC' | 'optionD' | 'responseType' | 'correctAnswer' | 'numericAnswer' | 'explanation' | 'presentationType' | 'codeSnippet'> {
  return {
    numericTolerance: null,
    numericToleranceMode: null,
    numericPrecision: null,
    difficulty,
    passage: null,
    tableMarkdown: null,
    paper: topic.paper,
    syllabusUnit: topic.syllabusUnit,
    gateSection: topic.gateSection,
    examName: topic.examName,
    subject: topic.subject,
    subtopic: topic.subtopic,
    marks: topic.marks,
    tags: '',
    learningObjective: '',
    cognitiveSkill: 'apply',
    sourceType: 'practice',
    source: 'NETPrep original practice',
    sourceReference: null,
    questionCode: null,
  }
}

// ---------------------------------------------------------------------------
// Numeric engine
// ---------------------------------------------------------------------------

function numericCandidate(input: {
  spec: NumericTemplateSpec
  rng: SeededRandom
  seed: number
  difficulty: CandidateDifficulty
  responseType: ExpansionResponseType
  topic: TemplateTopic
  variantOf: string | null
  inspiredByRef: string | null
}): EngineCandidate {
  const { spec, rng, seed, difficulty, responseType, topic } = input
  const inst = spec.generate(rng, difficulty)
  const stem = spec.renderStem(inst)
  const tags = [topic.subtopic, ...spec.anchorTags.slice(0, 2), ...(input.variantOf ? [`variant-of:${input.variantOf}`] : [])].join(', ')

  let payload: CandidatePayload
  let verification: QuestionVerification

  const evidenceTolerance = inst.answerDecimals >= 4 ? 1e-4 : inst.answerDecimals === 0 ? 1e-6 : 5e-3

  if (responseType === 'numeric') {
    payload = {
      ...basePayload(topic, difficulty),
      questionText: stem,
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      responseType: 'numeric',
      correctAnswer: String(inst.answer),
      numericAnswer: inst.answer,
      numericTolerance: spec.natTolerance,
      numericToleranceMode: spec.natToleranceMode,
      numericPrecision: spec.natPrecision,
      explanation: `${inst.steps.join(' ')} Enter the value correct to ${inst.answerDecimals} decimal place${inst.answerDecimals === 1 ? '' : 's'}${inst.answerUnit ? `, in ${inst.answerUnit}` : ''}.`,
      presentationType: 'text',
      codeSnippet: null,
    }
    verification = {
      kind: 'math',
      expression: inst.evidenceExpression,
      expected: inst.answer,
      tolerance: evidenceTolerance,
    }
  } else {
    // MCQ: correct value + documented error-model distractors, guaranteed distinct.
    const seen = new Set<string>([renderAnswer(inst, inst.answer)])
    const texts: Array<{ text: string; correct: boolean }> = [{ text: renderAnswer(inst, inst.answer), correct: true }]
    const rawDistractors = spec.distractors(inst)
    let bump = 1
    for (const raw of rawDistractors) {
      let value = raw
      while (seen.has(renderAnswer(inst, value)) && bump <= 6) {
        value = Math.abs(value) < 1e-9 ? bump * 0.5 : roundTo(value * (1 + 0.04 * bump), inst.answerDecimals)
        bump += 1
      }
      const text = renderAnswer(inst, value)
      if (!seen.has(text)) {
        seen.add(text)
        texts.push({ text, correct: false })
      }
      if (texts.length === 4) break
    }
    // Deterministic fallback fill if the error models collided too often.
    let filler = 2
    while (texts.length < 4) {
      const value = inst.answer * (1 + 0.15 * filler) + filler
      const text = renderAnswer(inst, roundTo(value, inst.answerDecimals))
      if (!seen.has(text)) {
        seen.add(text)
        texts.push({ text, correct: false })
      }
      filler += 1
    }
    const { options, correctAnswer } = placeOptions(texts, rng)
    payload = {
      ...basePayload(topic, difficulty),
      questionText: stem,
      optionA: options.A,
      optionB: options.B,
      optionC: options.C,
      optionD: options.D,
      responseType: 'single',
      correctAnswer,
      numericAnswer: null,
      explanation: inst.steps.join(' '),
      presentationType: 'text',
      codeSnippet: null,
    }
    verification = {
      kind: 'math',
      expression: inst.evidenceExpression,
      expected: inst.answer,
      tolerance: evidenceTolerance,
      answerMatch: formatAnswerMatch(inst),
    }
  }

  payload.tags = tags
  payload.learningObjective = `Solve ${spec.title.toLowerCase()} problems under exam conditions`
  payload.sourceReference = [
    input.variantOf ? `variant-of:${input.variantOf}` : null,
    input.inspiredByRef ? `pattern-inspired-by:${input.inspiredByRef}` : null,
  ].filter(Boolean).join(' ') || null
  payload.cognitiveSkill = difficulty === 'easy' ? 'apply' : 'analyse'

  return {
    payload,
    evidence: {
      generation: {
        templateId: spec.id,
        strategy: 'numeric',
        seed,
        difficulty,
        generatorVersion: GENERATOR_VERSION,
        note: `numeric template ${spec.id}; parameters drawn from the seeded tier space`,
      },
      verification,
      solver: `numeric:${spec.id}`,
    },
  }
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals
  return Math.round(value * f) / f
}

/** The answer string the tie check looks for inside the correct option. */
function formatAnswerMatch(inst: NumericInstantiation): string {
  return inst.answer.toFixed(inst.answerDecimals)
}

// ---------------------------------------------------------------------------
// Code engine
// ---------------------------------------------------------------------------

function traceWhileProgram(program: CodeProgram): string {
  const decls = program.decls.map((d) => `${d.name} = ${d.value}`).join(', ')
  return `The program starts with ${decls}.`
}

function codeCandidate(input: {
  templateId: string
  rng: SeededRandom
  seed: number
  difficulty: CandidateDifficulty
  topic: TemplateTopic
  variantOf: string | null
}): EngineCandidate {
  const { templateId, rng, seed, difficulty, topic } = input

  let codeText: string
  let jsTranslation: string
  let answer: number
  let explanation: string
  const distractorValues: Array<{ label: string; value: number }> = []

  if (templateId === RECURSION_TEMPLATE_ID) {
    const program = buildRecursionProgram(rng, difficulty)
    answer = runRecursion(program)
    codeText = renderRecursionC(program)
    jsTranslation = renderRecursionJs(program)
    const unfolded: number[] = []
    let current = program.k
    while (current > program.base) {
      unfolded.push(current)
      current -= program.step
    }
    explanation =
      `The function f(n) returns ${program.baseValue} whenever n <= ${program.base}; otherwise it returns n + f(n - ${program.step}). ` +
      `Evaluating f(${program.k}) unfolds the chain ${unfolded.join(' -> ')} -> ${program.base} (base case), ` +
      `and summing the unfolded values plus the base value gives ${answer}. The printf therefore prints ${answer}.`
    for (const mutation of [
      { label: 'base case off by one', program: { ...program, base: program.base + 1, baseValue: program.baseValue + 1 } },
      { label: 'step off by one', program: { ...program, step: program.step + 1 } },
      { label: 'argument off by one', program: { ...program, k: program.k + 1 } },
    ]) {
      try {
        distractorValues.push({ label: mutation.label, value: runRecursion(mutation.program) })
      } catch {
        // mutation produced an invalid program — skip it
      }
    }
  } else {
    const spec = findTemplate(templateId)
    if (!spec || spec.strategy !== 'code') throw new Error(`unknown code template ${templateId}`)
    const program = spec.buildProgram!(rng, difficulty)
    answer = runProgram(program)
    codeText = renderProgramC(program)
    jsTranslation = renderProgramJs(program)
    explanation =
      `${traceWhileProgram(program)} ` +
      `Execute the loop body exactly as written, keeping integer division truncating: the trace ends with the printed variable holding ${answer}. ` +
      `Since printf uses the %d format, the program prints ${answer}.`
    for (const mutation of [
      { label: 'loop bound relaxed', program: withCondBound(program, (op) => (op === '>' ? '>=' : op === '<' ? '<=' : op)) },
      { label: 'divisor changed', program: withDivisor(program, 1) },
      { label: 'initial value shifted', program: withInit(program, program.printVar, 1) },
    ]) {
      try {
        distractorValues.push({ label: mutation.label, value: runProgram(mutation.program) })
      } catch {
        // mutation produced a non-terminating or invalid program — skip it
      }
    }
  }

  // Assemble four distinct options.
  const seen = new Set<string>([String(answer)])
  const texts: Array<{ text: string; correct: boolean }> = [{ text: String(answer), correct: true }]
  for (const distractor of distractorValues) {
    if (texts.length >= 4) break
    const text = String(distractor.value)
    if (!seen.has(text)) {
      seen.add(text)
      texts.push({ text, correct: false })
    }
  }
  let filler = 1
  while (texts.length < 4) {
    const value = answer + filler * (answer >= 3 ? 2 : 1) + filler
    const text = String(value)
    if (!seen.has(text)) {
      seen.add(text)
      texts.push({ text, correct: false })
    }
    filler += 1
  }
  const { options, correctAnswer } = placeOptions(texts, rng)

  const payload: CandidatePayload = {
    ...basePayload(topic, difficulty),
    questionText: 'What is the output of the following C program?',
    optionA: options.A,
    optionB: options.B,
    optionC: options.C,
    optionD: options.D,
    responseType: 'single',
    correctAnswer,
    numericAnswer: null,
    explanation,
    presentationType: 'code',
    codeSnippet: codeText,
  }
  payload.tags = [topic.subtopic, 'c-programming', 'output-prediction', ...(input.variantOf ? [`variant-of:${input.variantOf}`] : [])].join(', ')
  payload.learningObjective = 'Trace C programs with loops, conditions and recursion'
  payload.cognitiveSkill = 'analyse'
  payload.sourceReference = input.variantOf ? `variant-of:${input.variantOf}` : null

  return {
    payload,
    evidence: {
      generation: {
        templateId,
        strategy: 'code',
        seed,
        difficulty,
        generatorVersion: GENERATOR_VERSION,
        note: 'structured-IR program rendered to C; answer computed by the IR interpreter',
      },
      verification: {
        kind: 'code',
        language: 'javascript',
        code: jsTranslation,
        expectedOutput: String(answer),
      },
      solver: `code:${templateId}`,
    },
  }
}

// ---------------------------------------------------------------------------
// Concept engine
// ---------------------------------------------------------------------------

function conceptCandidate(input: {
  templateId: string
  rng: SeededRandom
  seed: number
  topic: TemplateTopic
  variantOf: string | null
}): EngineCandidate {
  const spec = CONCEPT_TEMPLATE_SPECS.find((entry) => entry.id === input.templateId)
  if (!spec) throw new Error(`unknown concept template ${input.templateId}`)
  const row: ConceptRow = input.rng.pick(spec.rows)
  const stem = input.rng.next() < 0.5 ? row.stems[0] : row.stems[1]

  const texts = [
    { text: row.correct, correct: true },
    ...row.misconceptions.map((m) => ({ text: m.text, correct: false })),
  ]
  const { options, correctAnswer } = placeOptions(texts, input.rng)

  const distractorNotes = row.misconceptions
    .map((misconception) => {
      const letter = (['A', 'B', 'C', 'D'] as const).find(
        (l) => options[l] === misconception.text,
      )
      return `Option ${letter} is a common misconception: ${misconception.why}.`
    })
    .join(' ')

  const payload: CandidatePayload = {
    ...basePayload(input.topic, 'medium'),
    questionText: stem,
    optionA: options.A,
    optionB: options.B,
    optionC: options.C,
    optionD: options.D,
    responseType: 'single',
    correctAnswer,
    numericAnswer: null,
    explanation: `${row.note} ${distractorNotes}`,
    presentationType: 'text',
    codeSnippet: null,
  }
  payload.difficulty = 'medium'
  payload.tags = [input.topic.subtopic, 'concept', ...(input.variantOf ? [`variant-of:${input.variantOf}`] : [])].join(', ')
  payload.learningObjective = `Distinguish the canonical statement from documented misconceptions (${spec.title})`
  payload.cognitiveSkill = 'understand'
  payload.sourceReference = input.variantOf ? `variant-of:${input.variantOf}` : null

  return {
    payload,
    evidence: {
      generation: {
        templateId: input.templateId,
        strategy: 'concept',
        seed: input.seed,
        difficulty: 'medium',
        generatorVersion: GENERATOR_VERSION,
        note: `concept registry row ${row.id}`,
      },
      verification: null,
      solver: `concept:${input.templateId}`,
    },
  }
}

// ---------------------------------------------------------------------------
// Public generation entry point
// ---------------------------------------------------------------------------

export interface GenerateCandidateInput {
  templateId: string
  seed: number
  difficulty: CandidateDifficulty
  responseType: ExpansionResponseType
  topic: TemplateTopic
  /** Variant strategy: the published anchor this candidate derives from. */
  variantOf?: string | null
  /** Optional PYQ pattern inspiration (metadata only, never content provenance). */
  inspiredByRef?: string | null
}

export function generateCandidate(input: GenerateCandidateInput): EngineCandidate {
  const rng = mulberry32(input.seed)
  const template = findTemplate(input.templateId)
  if (!template) throw new Error(`unknown template ${input.templateId}`)

  if (template.strategy === 'numeric') {
    return numericCandidate({
      spec: template,
      rng,
      seed: input.seed,
      difficulty: input.difficulty,
      responseType: input.responseType,
      topic: input.topic,
      variantOf: input.variantOf ?? null,
      inspiredByRef: input.inspiredByRef ?? null,
    })
  }
  if (template.strategy === 'code') {
    return codeCandidate({
      templateId: input.templateId,
      rng,
      seed: input.seed,
      difficulty: input.difficulty,
      topic: input.topic,
      variantOf: input.variantOf ?? null,
    })
  }
  if (template.strategy === 'concept') {
    return conceptCandidate({
      templateId: input.templateId,
      rng,
      seed: input.seed,
      topic: input.topic,
      variantOf: input.variantOf ?? null,
    })
  }
  throw new Error(`template ${input.templateId} has no direct engine; use the variant flow`)
}

/** Derive a deterministic variant seed from an anchor question code. */
export function variantSeed(anchorQuestionCode: string, ordinal: number): number {
  return hashString(`${anchorQuestionCode}::variant-${ordinal}`)
}

export { solveNumericStem, solveCodeProgram, solveConceptQuestion }

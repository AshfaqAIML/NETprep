/**
 * Unit tests for the question verification harness, covering the
 * configuration-driven answer formats (single, multiple, numeric) and the
 * GATE-authored row mapping added for the GATE-CS bank (Prompt 11).
 */

import { describe, expect, test } from 'bun:test'
import {
  runExecutableVerification,
  tieToCorrectOption,
  validateQuestionStructure,
  type StructuralQuestionInput,
} from '@/lib/qbank/verification'

function baseQuestion(
  overrides: Partial<StructuralQuestionInput> = {},
): StructuralQuestionInput {
  return {
    questionText: 'What is the determinant of the matrix shown?',
    optionA: 'Option A',
    optionB: 'Option B',
    optionC: 'Option C',
    optionD: 'Option D',
    responseType: 'single',
    correctAnswer: 'B',
    correctOptions: null,
    numericAnswer: null,
    numericTolerance: null,
    numericToleranceMode: null,
    numericPrecision: null,
    explanation:
      'The explanation is long enough to satisfy the editorial minimum and teaches the concept behind the answer.',
    difficulty: 'medium',
    presentationType: 'text',
    passage: null,
    codeSnippet: null,
    tableMarkdown: null,
    sourceType: 'practice',
    source: 'CS Prep GATE-CS original practice bank',
    sourceUrl: null,
    answerKeyRef: null,
    syllabusUnit: 'P1-U01',
    gateSection: null,
    paper: 'I',
    tags: 'determinant,linear-algebra',
    verification: null,
    ...overrides,
  }
}

describe('validateQuestionStructure across response types', () => {
  test('a single-response MCQ with distinct options passes', () => {
    const report = validateQuestionStructure(baseQuestion())
    expect(report.passed).toBe(true)
  })

  test('a multiple-response MSQ needs at least two valid letters', () => {
    const msq = baseQuestion({
      responseType: 'multiple',
      correctAnswer: null,
      correctOptions: ['A', 'C'],
    })
    expect(validateQuestionStructure(msq).passed).toBe(true)

    const bad = baseQuestion({
      responseType: 'multiple',
      correctAnswer: null,
      correctOptions: ['A'],
    })
    expect(validateQuestionStructure(bad).passed).toBe(false)
  })

  test('a numeric NAT question may keep all option columns blank', () => {
    const nat = baseQuestion({
      responseType: 'numeric',
      correctAnswer: null,
      correctOptions: null,
      numericAnswer: 16,
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
    })
    expect(validateQuestionStructure(nat).passed).toBe(true)
  })

  test('a NAT question with option text is rejected', () => {
    const nat = baseQuestion({
      responseType: 'numeric',
      correctAnswer: null,
      numericAnswer: 16,
      optionA: '16',
      optionB: '',
      optionC: '',
      optionD: '',
    })
    const report = validateQuestionStructure(nat)
    expect(report.passed).toBe(false)
    expect(report.issues.some((issue) => issue.field === 'optionA')).toBe(true)
  })

  test('a NAT question needs a finite numeric answer key', () => {
    const nat = baseQuestion({
      responseType: 'numeric',
      correctAnswer: null,
      numericAnswer: null,
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
    })
    expect(validateQuestionStructure(nat).passed).toBe(false)
  })
})

describe('GATE-authored syllabus mapping', () => {
  test('a paper-II GATE row with an official gateSection needs no UGC unit code', () => {
    const gateRow = baseQuestion({
      paper: 'II',
      gateSection: 'computer-science',
      syllabusUnit: null,
    })
    expect(validateQuestionStructure(gateRow).passed).toBe(true)
  })

  test('a paper-I GATE row mapping General Aptitude also passes without a unit code', () => {
    const gateRow = baseQuestion({
      paper: 'I',
      gateSection: 'general-aptitude',
      syllabusUnit: null,
    })
    expect(validateQuestionStructure(gateRow).passed).toBe(true)
  })

  test('a UGC paper-II row without a syllabus unit is still rejected', () => {
    const ugcRow = baseQuestion({
      paper: 'II',
      gateSection: null,
      syllabusUnit: null,
    })
    const report = validateQuestionStructure(ugcRow)
    expect(report.passed).toBe(false)
    expect(report.issues.some((issue) => issue.field === 'syllabusUnit')).toBe(true)
  })

  test('a UGC paper-II row keeps requiring a valid UGC unit code', () => {
    const ugcRow = baseQuestion({
      paper: 'II',
      gateSection: null,
      syllabusUnit: 'P2-U04',
    })
    expect(validateQuestionStructure(ugcRow).passed).toBe(true)
  })

  test('an unknown gateSection value is rejected', () => {
    const weird = baseQuestion({
      paper: 'G',
      gateSection: 'not-a-section',
    })
    const report = validateQuestionStructure(weird)
    expect(report.passed).toBe(false)
    expect(report.issues.some((issue) => issue.field === 'gateSection')).toBe(true)
  })
})

describe('runExecutableVerification and evidence ties', () => {
  test('math evidence recomputes the authored answer', async () => {
    const outcome = await runExecutableVerification({
      kind: 'math',
      expression: '2 * 2 * 2 * 2',
      expected: 16,
    })
    expect(outcome.status).toBe('pass')
  })

  test('a failing math evaluation is reported as a fail', async () => {
    const outcome = await runExecutableVerification({
      kind: 'math',
      expression: '2 + 2',
      expected: 5,
    })
    expect(outcome.status).toBe('fail')
  })

  test('boolean evidence re-runs the full truth table', async () => {
    const outcome = await runExecutableVerification({
      kind: 'boolean',
      expression: '!P && !Q',
      variables: ['P', 'Q'],
      expectedTruthTable: [
        { assignment: { P: false, Q: false }, value: true },
        { assignment: { P: false, Q: true }, value: false },
        { assignment: { P: true, Q: false }, value: false },
        { assignment: { P: true, Q: true }, value: false },
      ],
    })
    expect(outcome.status).toBe('pass')
  })

  test('tieToCorrectOption rejects an answerMatch that the option does not contain', () => {
    const tie = tieToCorrectOption(
      {
        kind: 'boolean',
        expression: '!(A && B)',
        variables: ['A', 'B'],
        expectedTruthTable: [{ assignment: { A: true, B: true }, value: false }],
        answerMatch: 'nand',
      },
      'A OR B',
    )
    expect(tie.ok).toBe(false)
  })
})

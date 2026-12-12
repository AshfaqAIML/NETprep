/**
 * Bank interchange format tests (Prompt 4: versioned import/export).
 *
 * Run: bun test tests/unit/qbank-interchange.test.ts
 */

import { describe, expect, test } from 'bun:test'
import {
  BANK_INTERCHANGE_SCHEMA_VERSION,
  BankInterchangeError,
  bankInterchangeDocumentSchema,
  interchangeAnswerIssues,
} from '../../src/lib/qbank/interchange.ts'
import type { InterchangeQuestion } from '../../src/lib/qbank/interchange.ts'

function sampleQuestion(overrides: Partial<InterchangeQuestion> = {}): InterchangeQuestion {
  return {
    questionCode: 'TEST-Q001',
    questionText: 'Which data structure uses FIFO ordering?',
    optionA: 'Stack',
    optionB: 'Queue',
    optionC: 'Tree',
    optionD: 'Graph',
    responseType: 'single',
    correctAnswer: 'B',
    explanation: 'A queue is first-in-first-out by definition.',
    difficulty: 'easy',
    presentationType: 'text',
    paper: 'II',
    tags: 'queues',
    sourceType: 'practice',
    status: 'review',
    ...overrides,
  }
}

function sampleDocument(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: BANK_INTERCHANGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    bank: {
      code: 'test-bank',
      name: 'Test Bank',
      family: 'GATE',
      description: 'unit test fixture',
    },
    questions: [sampleQuestion()],
    ...overrides,
  }
}

describe('bank interchange document schema', () => {
  test('accepts a well-formed document and applies defaults', () => {
    const parsed = bankInterchangeDocumentSchema.parse(sampleDocument())
    expect(parsed.schemaVersion).toBe(1)
    expect(parsed.bank.status).toBe('active')
    expect(parsed.questions[0].difficulty).toBe('easy')
    expect(parsed.questions[0].sourceType).toBe('practice')
  })

  test('rejects unknown schema versions', () => {
    expect(() =>
      bankInterchangeDocumentSchema.parse(sampleDocument({ schemaVersion: 99 })),
    ).toThrow()
  })

  test('rejects documents with duplicate-relevant fields missing', () => {
    expect(() =>
      bankInterchangeDocumentSchema.parse(
        sampleDocument({ questions: [sampleQuestion({ questionCode: '' })] }),
      ),
    ).toThrow()
    expect(() =>
      bankInterchangeDocumentSchema.parse({ schemaVersion: 1, bank: {}, questions: [] }),
    ).toThrow()
  })

  test('requires every question to carry a questionCode (stable identity)', () => {
    const doc = sampleDocument({
      questions: [sampleQuestion({ questionCode: 'A-1' }), sampleQuestion({ questionCode: 'A-1' })],
    })
    // The schema itself permits it; import-side duplicate reporting handles it.
    expect(bankInterchangeDocumentSchema.parse(doc).questions).toHaveLength(2)
  })
})

describe('interchange answer validation', () => {
  test('single-response questions need an A–D answer', () => {
    expect(interchangeAnswerIssues(sampleQuestion())).toEqual([])
    expect(
      interchangeAnswerIssues(sampleQuestion({ correctAnswer: 'E' as never })),
    ).not.toEqual([])
    expect(interchangeAnswerIssues(sampleQuestion({ correctAnswer: null }))).not.toEqual([])
  })

  test('MSQ questions need at least two distinct correct options', () => {
    const msq = sampleQuestion({
      responseType: 'multiple',
      correctOptions: ['A', 'C'],
      correctAnswer: 'A,C',
    })
    expect(interchangeAnswerIssues(msq)).toEqual([])
    expect(
      interchangeAnswerIssues({ ...msq, correctOptions: ['A'] as string[] }),
    ).not.toEqual([])
    expect(
      interchangeAnswerIssues({ ...msq, correctOptions: ['A', 'A'] as string[] }),
    ).not.toEqual([])
  })

  test('NAT questions need a finite numeric answer', () => {
    const nat = sampleQuestion({
      responseType: 'numeric',
      correctAnswer: '42',
      numericAnswer: 42,
    })
    expect(interchangeAnswerIssues(nat)).toEqual([])
    expect(
      interchangeAnswerIssues(sampleQuestion({ responseType: 'numeric', numericAnswer: null })),
    ).not.toEqual([])
    expect(
      interchangeAnswerIssues(
        sampleQuestion({ responseType: 'numeric', numericAnswer: Number.NaN }),
      ),
    ).not.toEqual([])
  })

  test('BankInterchangeError carries a machine-readable code', () => {
    const error = new BankInterchangeError('DOCUMENT_INVALID', 'boom')
    expect(error.code).toBe('DOCUMENT_INVALID')
    expect(error.name).toBe('BankInterchangeError')
  })
})

/**
 * Question fingerprint tests (Prompt 4: duplicate detection).
 *
 * Run: bun test tests/unit/qbank-fingerprint.test.ts
 */

import { describe, expect, test } from 'bun:test'
import {
  contentFingerprint,
  legacyBankFingerprint,
  normalizeFingerprintText,
  resolveFingerprint,
} from '../../src/lib/qbank/fingerprint.ts'

const CONTENT = {
  questionText: 'What is the time complexity of binary search?',
  optionA: 'O(1)',
  optionB: 'O(log n)',
  optionC: 'O(n)',
  optionD: 'O(n log n)',
  passage: null,
  codeSnippet: null,
  tableMarkdown: null,
}

describe('question fingerprints', () => {
  test('is deterministic across key order and spacing', () => {
    const a = contentFingerprint(CONTENT)
    const b = contentFingerprint({
      questionText: 'What  is the time complexity of  binary search? ',
      optionD: 'O(n log n)',
      optionB: 'O(log n)',
      optionC: 'O(n)',
      optionA: 'O(1)',
      tableMarkdown: null,
      codeSnippet: null,
      passage: null,
    })
    expect(a).toBe(b)
    expect(a).toHaveLength(64) // sha-256 hex
  })

  test('changes when the question text changes', () => {
    const a = contentFingerprint(CONTENT)
    const b = contentFingerprint({ ...CONTENT, questionText: 'What is the space complexity of binary search?' })
    expect(a).not.toBe(b)
  })

  test('changes when any option changes', () => {
    const a = contentFingerprint(CONTENT)
    const b = contentFingerprint({ ...CONTENT, optionB: 'O(n log n)' })
    expect(a).not.toBe(b)
  })

  test('ignores punctuation and case, keeps Devanagari', () => {
    expect(normalizeFingerprintText('Hello, World!  ')).toBe('hello world')
    expect(normalizeFingerprintText('अनुसंधान  योग्यता!')).toContain('अनुसंधान')
    // The two strings below differ only by punctuation/case: same fingerprint.
    const a = contentFingerprint({ ...CONTENT, questionText: 'TCP is a connection-oriented protocol.' })
    const b = contentFingerprint({ ...CONTENT, questionText: 'tcp is a connectionoriented protocol' })
    expect(a).toBe(b)
  })

  test('passage, code and table participate in the hash', () => {
    const base = contentFingerprint(CONTENT)
    const withPassage = contentFingerprint({ ...CONTENT, passage: 'Read the passage.' })
    const withCode = contentFingerprint({ ...CONTENT, codeSnippet: 'print(1)' })
    const withTable = contentFingerprint({ ...CONTENT, tableMarkdown: '| a | b |' })
    expect(withPassage).not.toBe(base)
    expect(withCode).not.toBe(base)
    expect(withTable).not.toBe(base)
  })

  test('explicit fingerprints win over computed ones', () => {
    const explicit = legacyBankFingerprint('ugc-bank', 'P1-U01-Q001')
    expect(resolveFingerprint(explicit, CONTENT)).toBe(explicit)
    expect(resolveFingerprint('  ', CONTENT)).toBe(contentFingerprint(CONTENT))
    expect(resolveFingerprint(null, CONTENT)).toBe(contentFingerprint(CONTENT))
    expect(resolveFingerprint(undefined, CONTENT)).toBe(contentFingerprint(CONTENT))
  })

  test('legacy convention stays stable', () => {
    // This must never change: existing rows in the production bank use it.
    expect(legacyBankFingerprint('ugc-bank', 'P2-U03-Q012')).toBe('ugc-bank-P2-U03-Q012')
  })
})

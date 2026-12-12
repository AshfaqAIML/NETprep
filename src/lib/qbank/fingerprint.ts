/**
 * Content fingerprints for question deduplication (Prompt 4).
 *
 * Two questions are duplicates when their normalized *content* matches,
 * regardless of cosmetic differences (whitespace, case, trailing punctuation)
 * or of where they are stored. A stable explicit fingerprint (for example the
 * legacy `ugc-bank-<code>` values) always wins over a computed one so existing
 * rows keep their identity across re-imports.
 */

import { createHash } from 'node:crypto'

export interface FingerprintInput {
  questionText: string
  optionA?: string | null
  optionB?: string | null
  optionC?: string | null
  optionD?: string | null
  passage?: string | null
  codeSnippet?: string | null
  tableMarkdown?: string | null
}

/**
 * Normalization rules (aligned with scripts/validate-ugc-bank.ts):
 * lowercase, collapse whitespace, drop punctuation — while preserving
 * Devanagari (UGC NET bilingual content) and basic math symbols.
 */
export function normalizeFingerprintText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9\u0900-\u097f ]/g, '')
    .trim()
}

/**
 * Legacy fingerprints minted by the UGC importer are stable strings derived
 * from the human question code. Keep that convention available.
 */
export function legacyBankFingerprint(prefix: string, questionCode: string): string {
  return `${prefix}-${questionCode}`
}

export function contentFingerprint(input: FingerprintInput): string {
  const normalized = [
    input.questionText,
    input.passage ?? '',
    input.codeSnippet ?? '',
    input.tableMarkdown ?? '',
    input.optionA ?? '',
    input.optionB ?? '',
    input.optionC ?? '',
    input.optionD ?? '',
  ]
    .map((part) => normalizeFingerprintText(String(part ?? '')))
    .join('\u0001')

  return createHash('sha256').update(normalized).digest('hex')
}

/**
 * Chooses the stored fingerprint for a question row:
 * an explicit fingerprint when the importer provided one, otherwise the
 * computed content fingerprint.
 */
export function resolveFingerprint(
  explicit: string | null | undefined,
  content: FingerprintInput,
): string {
  const trimmed = typeof explicit === 'string' ? explicit.trim() : ''
  return trimmed.length > 0 ? trimmed : contentFingerprint(content)
}

/**
 * Similarity and duplicate checks for the expansion pipeline (Prompt 13,
 * stage 11: "Check similarity and duplicates").
 *
 * Three independent checks:
 *  - exact duplicates: content fingerprint (the Prompt-4 fingerprint module)
 *    against every non-archived question in the target bank family;
 *  - near-duplicates: trigram Jaccard similarity of the normalised stem plus
 *    options against existing published stems of the same syllabus node;
 *  - within-batch parameter collisions: candidates of the same template with
 *    an identical parameter tuple are rejected as duplicates (template
 *    siblings with distinct parameters are allowed by design and noted).
 */

const DUPLICATE_THRESHOLD = 0.85
const FLAG_THRESHOLD = 0.70

export function normalizeForSimilarity(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function trigrams(value: string): Set<string> {
  const text = normalizeForSimilarity(value)
  const out = new Set<string>()
  if (text.length < 3) {
    if (text.length > 0) out.add(text)
    return out
  }
  for (let i = 0; i + 3 <= text.length; i += 1) {
    out.add(text.slice(i, i + 3))
  }
  return out
}

/** Trigram Jaccard similarity in [0, 1]. */
export function trigramSimilarity(a: string, b: string): number {
  const left = trigrams(a)
  const right = trigrams(b)
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const gram of left) {
    if (right.has(gram)) shared += 1
  }
  return shared / (left.size + right.size - shared)
}

export interface SimilarityVerdict {
  score: number
  duplicate: boolean
  flagged: boolean
  duplicateOfCode: string | null
  note: string
}

export function classifySimilarity(
  score: number,
  duplicateOfCode: string | null,
): SimilarityVerdict {
  const duplicate = score >= DUPLICATE_THRESHOLD || duplicateOfCode !== null
  const flagged = !duplicate && score >= FLAG_THRESHOLD
  return {
    score,
    duplicate,
    flagged,
    duplicateOfCode,
    note: duplicate
      ? duplicateOfCode
        ? `exact or near-exact duplicate of question ${duplicateOfCode}`
        : `similarity ${score.toFixed(2)} exceeds the duplicate threshold ${DUPLICATE_THRESHOLD}`
      : flagged
        ? `similarity ${score.toFixed(2)} is high; reviewer attention recommended`
        : `similarity ${score.toFixed(2)} is within limits`,
  }
}

export const SIMILARITY_DUPLICATE_THRESHOLD = DUPLICATE_THRESHOLD
export const SIMILARITY_FLAG_THRESHOLD = FLAG_THRESHOLD

/**
 * Full comparison text for a candidate: stem, options and any attached
 * presentation material (code snippet, table, passage). Code questions share
 * one stem by design, so the program text is part of the content identity.
 */
export function candidateComparisonText(input: {
  questionText: string
  optionA?: string | null
  optionB?: string | null
  optionC?: string | null
  optionD?: string | null
  codeSnippet?: string | null
  tableMarkdown?: string | null
  passage?: string | null
}): string {
  return [
    input.questionText,
    input.codeSnippet ?? '',
    input.tableMarkdown ?? '',
    input.passage ?? '',
    input.optionA ?? '',
    input.optionB ?? '',
    input.optionC ?? '',
    input.optionD ?? '',
  ]
  .map((part) => part.trim())
  .filter(Boolean)
  .join('\n')
}

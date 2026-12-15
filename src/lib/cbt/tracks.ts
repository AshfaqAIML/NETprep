/**
 * Shared "examination track" taxonomy for the three flagship CBT products.
 *
 * The catalogue models GATE CS and GATE DA as one `GATE` family
 * distinguished by `subjectCode`; candidates think of them as separate
 * exams. This module gives one place that maps a user-facing track
 * (UGC NET / GATE CS / GATE DA) onto catalogue profile summaries, used by
 * the deep-linked /cbt routes (Prompt 24) and the mock-test catalogue
 * filter.
 */

export type CbtTrackKey = 'UGC_NET' | 'GATE_CS' | 'GATE_DA'

export interface CbtTrackInfo {
  key: CbtTrackKey
  /** Human label used in headings and filter chips. */
  label: string
  /** Short label for compact badges. */
  shortLabel: string
  /** One-line description of the track. */
  description: string
}

export const CBT_TRACKS: CbtTrackInfo[] = [
  {
    key: 'UGC_NET',
    label: 'UGC NET',
    shortLabel: 'UGC NET',
    description: 'NTA UGC NET — Computer Science & Applications (Paper I + Paper II)',
  },
  {
    key: 'GATE_CS',
    label: 'GATE CS & IT',
    shortLabel: 'GATE CS',
    description: 'IIT Madras GATE — Computer Science & Information Technology',
  },
  {
    key: 'GATE_DA',
    label: 'GATE DS & AI',
    shortLabel: 'GATE DA',
    description: 'IIT Madras GATE — Data Science & Artificial Intelligence',
  },
]

export const CBT_TRACK_LABELS: Record<CbtTrackKey, string> = {
  UGC_NET: 'UGC NET',
  GATE_CS: 'GATE CS & IT',
  GATE_DA: 'GATE DS & AI',
}

const TRACK_KEYS = new Set<string>(['UGC_NET', 'GATE_CS', 'GATE_DA'])

/** Narrow an untrusted value (route param, query) to a track key. */
export function asCbtTrackKey(value: unknown): CbtTrackKey | undefined {
  return typeof value === 'string' && TRACK_KEYS.has(value)
    ? (value as CbtTrackKey)
    : undefined
}

/**
 * Does a catalogue profile belong to the given track?
 * Mirrors the homepage grouping (family + subjectCode) so every surface
 * partitions the catalogue the same way.
 */
export function profileMatchesTrack(
  profile: { family: string; subjectCode?: string | null },
  track: CbtTrackKey,
): boolean {
  if (track === 'UGC_NET') return profile.family === 'UGC_NET'
  if (track === 'GATE_CS') {
    return profile.family === 'GATE' && profile.subjectCode === 'CS'
  }
  return profile.family === 'GATE' && profile.subjectCode === 'DA'
}

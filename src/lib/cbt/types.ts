/**
 * CBT delivery types.
 *
 * These types sit between the pure examination engine and the database/UI.
 * The engine owns scoring rules; these types describe a delivered attempt,
 * its frozen paper snapshot, and the sanitized payload sent to the browser.
 */

import type {
  ExamFamily,
  ExamLanguage,
  ExamProfileStatus,
  ExamSection,
  LanguageConfig,
  MarkingScheme,
  NavigationConfig,
  NumericToleranceMode,
  QuestionOutcome,
  QuestionPresentationType,
  ResponseType,
  ResponseTypeScore,
  ResultConfig,
  ScoreCounts,
  ScoringStrategyStamp,
  SectionScore,
  AccessibilityConfig,
} from '../exam/types'

export type CbtAttemptStatus = 'in_progress' | 'submitted' | 'abandoned'
export type CbtSubmittedReason = 'manual' | 'timer_expired'

/**
 * Interface configuration frozen into a paper snapshot (Prompt 6).
 *
 * A verbatim copy of the profile `NavigationConfig` plus the display
 * capabilities announced by the profile's accessibility policy. It contains
 * no answer material, so the sanitized paper delivers it to the browser; the
 * server enforces the same values inside `saveAttempt`. Snapshots frozen
 * before Prompt 6 have no block and resolve to permissive defaults.
 */
export interface CbtPaperNavigation {
  allowBackwardNavigation: boolean
  allowSectionSwitching: boolean
  allowReviewMarking: boolean
  allowAnswerChange: boolean
  autoSubmitOnExpiry: boolean
  sectionLocking: 'none' | 'sequential'
  showQuestionPalette: boolean
  showSectionTimer: boolean
  questionOrder: 'fixed' | 'randomized'
  optionOrder: 'fixed' | 'randomized'
  calculator: 'none' | 'virtual'
  display: {
    fontScaling: boolean
    highContrast: boolean
  }
}

export interface CbtCandidate {
  name: string
  id: string
}

export interface CbtOption {
  id: string
  label: string
  text: string
}

export type CbtNegativeMarking =
  | { mode: 'none' }
  | {
      mode: 'fraction'
      numerator: number
      denominator: number
      label: string
    }

export interface CbtNumericAnswerKey {
  value: number
  tolerance?: number
  toleranceMode?: NumericToleranceMode
  precision?: number
}

/**
 * Reviewed Hindi presentation for one question. `explanation` is included only
 * in the post-submission review payload, never in the live attempt payload.
 */
export interface CbtHindiContent {
  questionText: string
  passage: string | null
  codeSnippet: string | null
  tableMarkdown: string | null
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  /** Post-submission review only; omitted from the live attempt payload. */
  explanation?: string | null
}

export interface CbtPaperLanguage {
  default: ExamLanguage
  available: ExamLanguage[]
  bilingual: boolean
}

/**
 * A question as frozen into an attempt. This object is server-only until the
 * attempt is submitted; the sanitized variant removes every answer key.
 */
export interface CbtAttemptQuestion {
  id: string
  /** Global 1-based question number shown to the candidate. */
  number: number
  /** 0-based order within the delivered paper. */
  order: number
  sectionId: string
  sectionCode: string
  sectionName: string
  sectionOrder: number
  /** 1-based question number within the section. */
  sectionNumber: number
  responseType: ResponseType
  marks: number
  presentationType: QuestionPresentationType
  questionText: string
  passage?: string | null
  codeSnippet?: string | null
  tableMarkdown?: string | null
  imageUrl?: string | null
  options: CbtOption[]
  correctOptionId?: string | null
  correctOptionIds?: string[] | null
  numericAnswer?: CbtNumericAnswerKey | null
  explanation: string
  topicName?: string | null
  unitName?: string | null
  /** Official UGC syllabus unit code and name, when mapped. */
  syllabusUnit?: string | null
  syllabusUnitName?: string | null
  /** Reviewed Hindi presentation; null means English fallback. */
  hindi?: CbtHindiContent | null
  difficulty?: string | null
  negativeMarking: CbtNegativeMarking
  status: 'active' | 'dropped'
}

export interface CbtPaperSection {
  id: string
  code: string
  name: string
  kind: ExamSection['kind']
  order: number
  marks: number
  questionCount: number | null
  parentIds: string[]
  parentNames: string[]
}

export interface CbtPaperSnapshot {
  id: string
  profileCode: string
  profileVersion: string
  profileName: string
  profileFamily: ExamFamily
  subjectName: string | null
  generatedAt: string
  /** Languages offered by the profile. Optional for pre-language snapshots. */
  language?: CbtPaperLanguage
  /** Interface configuration (Prompt 6). Optional for pre-Prompt-6 snapshots. */
  navigation?: CbtPaperNavigation
  /** Candidate-facing instructions (Prompt 6). Optional for legacy snapshots. */
  instructions?: string[]
  sections: CbtPaperSection[]
  questions: CbtAttemptQuestion[]
}

/** Client-safe question. No answer key and no explanation. */
export interface CbtSanitizedQuestion {
  id: string
  number: number
  order: number
  sectionId: string
  sectionCode: string
  sectionName: string
  sectionOrder: number
  sectionNumber: number
  responseType: ResponseType
  marks: number
  presentationType: QuestionPresentationType
  questionText: string
  passage?: string | null
  codeSnippet?: string | null
  tableMarkdown?: string | null
  imageUrl?: string | null
  options: CbtOption[]
  topicName?: string | null
  unitName?: string | null
  syllabusUnit?: string | null
  syllabusUnitName?: string | null
  /** Reviewed Hindi text and options; explanation is stripped before delivery. */
  hindi?: CbtHindiContent | null
  difficulty?: string | null
  negativeMarking: CbtNegativeMarking
  /** Decimal precision used by NAT evaluation, for the candidate hint. */
  numericPrecision: number
}

export interface CbtSanitizedPaper {
  id: string
  profileCode: string
  profileVersion: string
  profileName: string
  profileFamily: ExamFamily
  subjectName: string | null
  generatedAt: string
  language?: CbtPaperLanguage
  /** Interface configuration driving the runner (Prompt 6). */
  navigation?: CbtPaperNavigation
  /** Candidate-facing instructions, viewable during the examination. */
  instructions?: string[]
  sections: CbtPaperSection[]
  questions: CbtSanitizedQuestion[]
}

export interface CbtResponse {
  questionId: string
  selectedOptionId?: string | null
  selectedOptionIds?: string[] | null
  numericValue?: string | number | null
  markedForReview?: boolean
  visited?: boolean
  timeSpentSec?: number
}

export type CbtResponses = Record<string, CbtResponse>

export interface CbtAttemptCounts {
  total: number
  answered: number
  notAnswered: number
  marked: number
  answeredMarked: number
  visited: number
  notVisited: number
}

export interface CbtActiveAttempt {
  id: string
  status: CbtAttemptStatus
  startedAt: string
  expiresAt: string
  remainingSec: number
  submittedAt?: string | null
  submittedReason?: CbtSubmittedReason | null
  score?: number | null
  maxMarks?: number | null
}

export interface CbtAttemptState {
  id: string
  status: CbtAttemptStatus
  profileCode: string
  profileVersion: string
  profileName: string
  profileFamily: ExamFamily
  subjectName: string | null
  candidate: CbtCandidate
  startedAt: string
  expiresAt: string
  serverNow: string
  remainingSec: number
  durationSec: number
  submittedAt: string | null
  submittedReason: CbtSubmittedReason | null
  currentSectionId: string | null
  currentQuestionId: string | null
  totalQuestions: number
  counts: CbtAttemptCounts
  responses: CbtResponses
  lastSavedAt: string
  lastHeartbeatAt: string
  /**
   * Monotonic save sequence number (Prompt 7). Every acknowledged save
   * advances the integrity chain's `savedCount`, so each save response
   * carries a strictly increasing acknowledgement the runner can surface
   * and a second tab can mirror. Rows stored before the chain exists
   * report 0 until their first save backfills it.
   */
  saveSeq: number
  score: number | null
  maxMarks: number | null
  resultAvailable: boolean
}

export interface CbtAttemptPayload {
  attempt: CbtAttemptState
  paper: CbtSanitizedPaper
}

export interface CbtStartResponse extends CbtAttemptPayload {
  resumed: boolean
}

export interface CbtHeartbeatResponse {
  serverNow: string
  remainingSec: number
  status: CbtAttemptStatus
  submittedAt: string | null
  submittedReason: CbtSubmittedReason | null
  resultAvailable: boolean
}

export interface CbtSubmitResponse {
  attempt: CbtAttemptState
  result: CbtResult
}

export interface CbtSectionSummary {
  id: string
  code: string
  name: string
  kind: ExamSection['kind']
  order: number
  questionCount: number | null
  marks: number
  parentIds: string[]
  parentNames: string[]
  questionTypes: ResponseType[]
}

export interface CbtProfileSummary {
  id: string
  code: string
  name: string
  shortName: string
  family: ExamFamily
  authority: 'NTA' | 'IIT_MADRAS'
  subjectCode: string | null
  subjectName: string | null
  examYear: number
  session: string | null
  version: string
  status: ExamProfileStatus
  durationMinutes: number
  totalQuestions: number
  totalMarks: number
  questionTypes: ResponseType[]
  presentationTypes: QuestionPresentationType[]
  sections: CbtSectionSummary[]
  marking: MarkingScheme
  language: LanguageConfig
  navigation: NavigationConfig
  result: ResultConfig
  /** Accessibility policy (Prompt 5) — optional for legacy summaries. */
  accessibility?: AccessibilityConfig
  instructions: string[]
  publishedAt: string | null
  effectiveFrom: string | null
  derivedPractice: boolean
  officialPattern: boolean
  metadata?: Record<string, string | number | boolean | null | string[]>
}

export interface CbtContentRequirement {
  label: string
  required: number
  available: number
  unit: 'questions'
}

export interface CbtAvailability {
  available: boolean
  requirements: CbtContentRequirement[]
  note?: string
}

export interface CbtCatalogueEntry {
  profile: CbtProfileSummary
  availability: CbtAvailability
  activeAttempt: CbtActiveAttempt | null
}

export interface CbtCatalogueResponse {
  entries: CbtCatalogueEntry[]
  upcoming: Array<{ profile: CbtProfileSummary; availability: CbtAvailability }>
  candidate: CbtCandidate
  /**
   * Admin-built examinations (Prompt 14) keyed by their start code. Managed
   * exams also appear in `entries`/`upcoming` as synthesized profile
   * summaries so the existing cards render them; this array carries the
   * builder-specific metadata (mode badge, registration state, attempt
   * limit, blocked reason) the cards layer on top.
   */
  managedExams: CbtManagedExamCard[]
}

/**
 * Builder metadata for an admin-built examination, as the candidate sees it.
 */
export interface CbtManagedExamCard {
  code: string
  title: string
  description: string
  mode: string
  modeLabel: string
  family: string
  state: 'open' | 'upcoming' | 'closed'
  availabilityStart: string | null
  availabilityEnd: string | null
  registration: {
    required: boolean
    open: boolean
    registered: boolean
    start: string | null
    end: string | null
  }
  attemptLimit: number | null
  attemptsUsed: number
  resultRelease: string
  resultsPending: boolean
  /** False when the card must not show a start button. */
  startable: boolean
  /** Human-readable reason the exam cannot be started right now. */
  blockedReason: string | null
  visibility: string
}

export interface CbtProfileDetailResponse {
  profile: CbtProfileSummary
  availability: CbtAvailability
  candidate: CbtCandidate
  activeAttempt: CbtActiveAttempt | null
}

export interface CbtReviewQuestion {
  id: string
  number: number
  sectionId: string
  sectionCode: string
  sectionName: string
  responseType: ResponseType
  marks: number
  presentationType: QuestionPresentationType
  questionText: string
  passage?: string | null
  codeSnippet?: string | null
  tableMarkdown?: string | null
  imageUrl?: string | null
  options: CbtOption[]
  correctOptionId?: string | null
  correctOptionIds?: string[] | null
  numericAnswer?: CbtNumericAnswerKey | null
  numericPrecision: number
  explanation: string
  topicName?: string | null
  unitName?: string | null
  syllabusUnit?: string | null
  syllabusUnitName?: string | null
  /** Reviewed Hindi presentation, including explanation, after submission. */
  hindi?: CbtHindiContent | null
  difficulty?: string | null
  response: CbtResponse | null
  outcome: QuestionOutcome
  marksAwarded: number
  penalty: number
  netMarks: number
  answered: boolean
  markedForReview: boolean
  timeSpentSec: number
}

/** Paper-level performance for UGC combined and standalone attempts. */
export interface CbtPaperPerformance {
  id: string
  code: string
  name: string
  questionCount: number
  answered: number
  correct: number
  incorrect: number
  unanswered: number
  marksAwarded: number
  penalty: number
  finalScore: number
  maxMarks: number
  accuracy: number
  timeSpentSec: number
}

/** Official-unit performance computed from delivered `syllabusUnit` codes. */
export interface CbtUnitPerformance extends CbtPaperPerformance {
  paper: 'I' | 'II'
  unitCode: string
  unitName: string
  unitOrder: number
}

export interface CbtResult {
  attemptId: string
  profile: {
    id: string
    code: string
    name: string
    version: string
    family: ExamFamily
  }
  candidate: CbtCandidate
  submittedAt: string
  submittedReason: CbtSubmittedReason
  durationSec: number
  /** NETPrep-derived: wall-clock time between start and submission. */
  timeSpentSec: number
  /** Languages the delivered paper offered, for the review language toggle. */
  language?: CbtPaperLanguage
  /**
   * The versioned scoring strategy that produced the official marks
   * (Prompt 8 audit trail). Absent on results stored before Prompt 8, which
   * were all scored by `netprep-standard@1`.
   */
  strategy?: ScoringStrategyStamp
  /** Official total score (marking rules applied by the strategy). */
  totals: ScoreCounts
  /** Official section-wise score, including nested group sections. */
  sections: SectionScore[]
  /** Official question-type performance rollup (Prompt 8). */
  responseTypes?: ResponseTypeScore[]
  /** NETPrep-derived: present for UGC attempts; empty for patterns without paper sections. */
  papers?: CbtPaperPerformance[]
  /** NETPrep-derived: official unit breakdown; present only for questions carrying a unit code. */
  units?: CbtUnitPerformance[]
  exact: {
    rawScore: { numerator: number; denominator: number }
    finalScore: { numerator: number; denominator: number }
  }
  review: CbtReviewQuestion[]
}

export interface CbtStartRequest {
  profileCode: string
}

export interface CbtSaveRequest {
  response?: {
    questionId: string
    selectedOptionId?: string | null
    selectedOptionIds?: string[] | null
    numericValue?: string | number | null
    markedForReview?: boolean
    visited?: boolean
    timeSpentSec?: number
  }
  position?: {
    currentSectionId: string
    currentQuestionId: string
  }
}

export interface CbtSubmitRequest {
  responses?: CbtResponses
  reason?: CbtSubmittedReason
}

/**
 * A database-independent question candidate used by the pure paper selector.
 * The server adapter maps Prisma rows into this shape.
 */
export interface CbtQuestionCandidate {
  id: string
  paper: 'I' | 'II'
  responseType: ResponseType
  presentationType: QuestionPresentationType
  difficulty: 'easy' | 'medium' | 'hard'
  topicId: string | null
  topicName: string | null
  unitName: string | null
  /** Official UGC syllabus unit code and name. */
  syllabusUnit: string | null
  syllabusUnitName: string | null
  gateSection: string | null
  verified: boolean
  createdAt: string
  questionText: string
  optionA: string
  optionB: string
  optionC: string
  optionD: string
  correctAnswer: string
  explanation: string
  correctOptions: string[] | null
  numericAnswer: number | null
  numericTolerance: number | null
  numericToleranceMode: NumericToleranceMode | null
  numericPrecision: number | null
  passage: string | null
  codeSnippet: string | null
  tableMarkdown: string | null
  imageUrl: string | null
  /** Only reviewed Hindi translations are populated. */
  hindi: CbtHindiContent | null
  // --- Managed-examination allocation metadata (Prompt 14) ---
  /** Stable editorial code, recorded in allocation records. */
  questionCode?: string | null
  /** Editorial revision counter at pool time ("question version"). */
  revision?: number | null
  /** Normalized dedup hash, recorded in allocation records. */
  fingerprint?: string | null
  /** PYQ classification for PYQ-based selection (Prompt 14). */
  isPYQ?: boolean | null
  pyqYear?: number | null
  pyqPaperId?: string | null
}

export interface CbtSelectionAssignment {
  candidate: CbtQuestionCandidate
  sectionId: string
  marks: number
}

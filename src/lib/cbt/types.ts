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
  /** Bank topic id, for revision-workflow deep links (Prompt 16). */
  topicId?: string | null
  /** Source classification frozen at attempt build time (Prompt 16). */
  isPYQ?: boolean | null
  pyqYear?: number | null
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

/**
 * Official examination entitlement recorded on an attempt (Prompt 22).
 *
 * Compensatory time is an authorized entitlement: an administrator granted it
 * under the examination profile's `accessibility.compensatoryTime` policy, and
 * it extends the server-authoritative clock. It is deliberately distinct from
 * platform accessibility preferences (text size, high contrast, reduced
 * motion), which are cosmetic, always available and never change timing or
 * scoring.
 */
export interface CbtAppliedAccommodation {
  /** Extra seconds added to `durationSec` beyond the profile's base duration. */
  compensatorySec: number
  /** The administrator grants that produced the extra time (audit trail). */
  grants: Array<{
    kind: string
    value: number
    profileFamily: string | null
  }>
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
  /**
   * Authorized compensatory time applied to this attempt's clock (Prompt
   * 22). `null` when no accommodation was granted — the clock then equals
   * the profile's base duration exactly.
   */
  accommodation: CbtAppliedAccommodation | null
}

export interface CbtAttemptPayload {
  attempt: CbtAttemptState
  paper: CbtSanitizedPaper
}

/**
 * Prompt 20: the candidate autosave envelope. Deliberately paper-free —
 * the client already holds the frozen paper it was started with, so the
 * hottest write path answers with the acknowledged state only. The paper
 * still travels on navigation reads (GET) and stale-session resyncs.
 */
export interface CbtSaveResponse {
  attempt: CbtAttemptState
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

/* ------------------------------------------------------------------ */
/* Simulation mode (Prompt 17) — exam-centre-style full-length papers. */
/* ------------------------------------------------------------------ */

/** One labelled fact on the pre-exam pattern / time-and-marks steps. */
export interface CbtSimulatorFact {
  label: string
  value: string
}

/** A paper component of a simulation profile (e.g. UGC NET Paper I). */
export interface CbtSimulatorPaperPart {
  code: string
  name: string
  questionCount: number
  marks: number
}

/** Card-level view of one simulation profile on the simulator landing. */
export interface CbtSimulatorProfileCard {
  /** The same engine start code used by ordinary mock examinations. */
  code: string
  title: string
  shortTitle: string
  family: ExamFamily
  authority: 'NTA' | 'IIT_MADRAS'
  tagline: string
  durationMinutes: number
  totalQuestions: number
  totalMarks: number
  questionTypes: ResponseType[]
  negativeMarking: boolean
  papers: CbtSimulatorPaperPart[]
  availability: CbtAvailability
  activeAttempt: CbtActiveAttempt | null
}

export interface CbtSimulatorWelcome {
  title: string
  intro: string[]
  /**
   * Branding fidelity: CS Prep presents its own simulator and must never
   * claim to be an official NTA or GATE examination environment.
   */
  disclaimer: string[]
}

export interface CbtSimulatorCatalogueResponse {
  welcome: CbtSimulatorWelcome
  profiles: CbtSimulatorProfileCard[]
  candidate: CbtCandidate
}

/**
 * Full simulation gate for one profile: everything the candidate sees
 * between the welcome screen and the start confirmation. `detail` is the
 * ordinary profile detail (the same engine payload the mock-test
 * instructions screen consumes), extended with simulator-only facts.
 */
export interface CbtSimulatorProfileDetail {
  code: string
  welcome: CbtSimulatorWelcome
  patternFacts: CbtSimulatorFact[]
  timeAndMarksFacts: CbtSimulatorFact[]
  /** The profile's own instruction list (frozen, official-pattern text). */
  instructions: string[]
  detail: CbtProfileDetailResponse
}

/* ------------------------------------------------------------------ */
/* System compatibility check (Prompt 17 pre-exam step).               */
/* ------------------------------------------------------------------ */

/** Raw capabilities probed in the browser. */
export interface CbtSystemCheckFacts {
  viewportWidth: number
  viewportHeight: number
  online: boolean
  cookiesEnabled: boolean
  storageWritable: boolean
  /** Local-clock offset vs the server clock, seconds; null when unknown. */
  clockSkewSec: number | null
  /** False until the clock probe has finished (successfully or not). */
  clockProbed: boolean
  /** Modern layout engine detected (CSS grid + flexbox). */
  modernLayout: boolean
}

export type CbtSystemCheckStatus = 'pass' | 'warn' | 'fail'

export interface CbtSystemCheckResult {
  id:
    | 'viewport'
    | 'connectivity'
    | 'cookies'
    | 'storage'
    | 'clock-sync'
    | 'browser'
  label: string
  status: CbtSystemCheckStatus
  detail: string
  /** Fail on this check blocks the start; warnings do not. */
  required: boolean
}

export interface CbtSystemCheckReport {
  checks: CbtSystemCheckResult[]
  /** False when any required check failed. */
  canStart: boolean
  /** True while any check is still unresolved (null facts). */
  pending: boolean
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
  /** Bank topic id for practice deep links; null on legacy snapshots. */
  topicId?: string | null
  /** Source classification (Prompt 16); null on legacy snapshots. */
  isPYQ?: boolean | null
  pyqYear?: number | null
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
  /** CS Prep-derived: wall-clock time between start and submission. */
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
  /** CS Prep-derived: present for UGC attempts; empty for patterns without paper sections. */
  papers?: CbtPaperPerformance[]
  /** CS Prep-derived: official unit breakdown; present only for questions carrying a unit code. */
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

// ---------------------------------------------------------------------------
// Candidate dashboard and examination history (Prompt 15)
//
// The dashboard is a strict read model over the candidate's own ExamAttempt
// rows. Historical figures come from the result snapshot persisted at submit
// time (resultJson over the frozen paperJson), never from the live question
// bank, so later bank edits cannot rewrite a candidate's history.
// ---------------------------------------------------------------------------

export type CbtHistoryStatus = 'in_progress' | 'submitted' | 'abandoned'

/** One row in the chronological examination history. */
export interface CbtHistoryEntry {
  attemptId: string
  /** Profile code or managed MX- start code the attempt belongs to. */
  examCode: string
  examName: string
  family: string
  managed: boolean
  examDefinitionId: string | null
  status: CbtHistoryStatus
  startedAt: string
  expiresAt: string
  submittedAt: string | null
  submittedReason: string | null
  durationSec: number
  /** Wall-clock seconds between start and submission (or so far, live). */
  timeSpentSec: number | null
  totalQuestions: number
  answered: number
  marked: number
  visited: number
  /**
   * Official marks. null while the attempt is live, and for submitted
   * attempts whose managed release policy still withholds results — the
   * dashboard then reports resultAvailable=false with a reason.
   */
  score: number | null
  maxMarks: number | null
  percent: number | null
  correct: number | null
  incorrect: number | null
  penalty: number | null
  /** correct / answered, null when nothing was answered. */
  accuracy: number | null
  /** Delivered question formats, from the stored result snapshot. */
  questionTypes: string[]
  resultAvailable: boolean
  resultPendingReason: string | null
}

/** A distinct examination the candidate has attempted before. */
export interface CbtAttemptedExam {
  examCode: string
  examName: string
  family: string
  managed: boolean
  attempts: number
  submittedCount: number
  inProgressCount: number
  firstAttemptedAt: string
  lastAttemptedAt: string
  bestPercent: number | null
  latestPercent: number | null
  latestAttemptId: string | null
  latestStatus: CbtHistoryStatus
  latestResultAvailable: boolean
  questionTypes: string[]
}

/** One chronological point of the score / accuracy trend. */
export interface CbtTrendPoint {
  attemptId: string
  examName: string
  submittedAt: string
  /** Final score as a percentage of maximum marks. */
  percent: number
  /** Correct / answered, 0 when nothing was answered. */
  accuracy: number
  /** Wall-clock time spent divided by the allotted duration. */
  timeUsedRatio: number | null
}

/** Paper- or syllabus-unit-level rollup ("subject" on the dashboard). */
export interface CbtSubjectPerformance {
  key: string
  name: string
  /** Paper I/II sections or official syllabus units. */
  scope: 'paper' | 'unit'
  family: string
  attempts: number
  questions: number
  correct: number
  incorrect: number
  unanswered: number
  marksAwarded: number
  maxMarks: number
  percent: number
  accuracy: number
}

/** Topic-wise rollup across all stored results. */
export interface CbtTopicPerformance {
  topicName: string
  unitName: string | null
  syllabusUnit: string | null
  /** Distinct submitted attempts in which this topic appeared. */
  attempts: number
  questions: number
  correct: number
  incorrect: number
  unanswered: number
  /** correct / (correct + incorrect + unanswered). */
  accuracy: number
  /** correct / (correct + incorrect); null when never answered. */
  answeredAccuracy: number | null
  avgTimeSec: number
  marksPercent: number | null
}

/** Question-type rollup across all stored results. */
export interface CbtTypePerformance {
  type: 'single' | 'multiple' | 'numeric'
  questions: number
  correct: number
  partial: number
  incorrect: number
  unanswered: number
  accuracy: number
  marksAwarded: number
  penalty: number
  netMarks: number
}

/** Time-management indicators, aggregated from per-question timings. */
export interface CbtTimeManagement {
  avgSecPerQuestion: number
  avgSecOnCorrect: number | null
  avgSecOnIncorrect: number | null
  avgSecOnUnanswered: number | null
  /** timeSpentSec / durationSec across submitted attempts. */
  avgTimeUsedRatio: number | null
  slowestTopicName: string | null
  slowestTopicAvgSec: number | null
  indicators: string[]
}

/** A revision hint derived from weak topic performance. */
export interface CbtRevisionRecommendation {
  topicName: string
  unitName: string | null
  syllabusUnit: string | null
  attempts: number
  questions: number
  accuracy: number
  priority: 'high' | 'medium' | 'low'
  reason: string
}

/** Available / upcoming examination card enriched with prior attempts. */
export interface CbtDashboardExamCard {
  profile: CbtProfileSummary
  availability: CbtAvailability
  managed: CbtManagedExamCard | null
  activeAttempt: CbtActiveAttempt | null
  previousAttempts: number
  bestPercent: number | null
  latestPercent: number | null
  latestSubmittedAt: string | null
}

/** A live session the candidate can resume ("saved" examination). */
export interface CbtResumableAttempt {
  attemptId: string
  examCode: string
  examName: string
  family: string
  startedAt: string
  expiresAt: string
  remainingSec: number
  answered: number
  totalQuestions: number
}

/** A registered future examination ("saved" registration). */
export interface CbtSavedRegistration {
  code: string
  title: string
  modeLabel: string
  family: string
  registeredAt: string
  availabilityStart: string | null
  availabilityEnd: string | null
  registrationEnd: string | null
  attemptLimit: number | null
  resultRelease: string
}

export interface CbtCandidateDashboardResponse {
  candidate: CbtCandidate
  generatedAt: string
  summary: {
    totalAttempts: number
    submittedCount: number
    inProgressCount: number
    abandonedCount: number
    distinctExams: number
    resumableCount: number
    registeredUpcoming: number
    averagePercent: number | null
    bestPercent: number | null
    latestPercent: number | null
    averageAccuracy: number | null
    latestAccuracy: number | null
    totalTimeSpentSec: number
    averageTimeUsedRatio: number | null
  }
  available: CbtDashboardExamCard[]
  upcoming: CbtDashboardExamCard[]
  resumable: CbtResumableAttempt[]
  registered: CbtSavedRegistration[]
  latestScores: CbtHistoryEntry[]
  attemptedExams: CbtAttemptedExam[]
  history: CbtHistoryEntry[]
  historyTotal: number
  historyTruncated: boolean
  trends: {
    points: CbtTrendPoint[]
    improvement: {
      latestVsFirst: number | null
      secondHalfVsFirstHalf: number | null
    }
  }
  subjects: {
    strongest: CbtSubjectPerformance[]
    weakest: CbtSubjectPerformance[]
  }
  topics: CbtTopicPerformance[]
  questionTypes: CbtTypePerformance[]
  timeManagement: CbtTimeManagement
  recommendations: CbtRevisionRecommendation[]
}

// ---------------------------------------------------------------------------
// Advanced result analysis (Prompt 16)
//
// The per-attempt analytics bundle. Everything is computed from the stored
// result snapshot (frozen at submit) plus the candidate's own history —
// self-referential by construction. There is deliberately no cohort,
// percentile, AIR or cut-off estimation: any cross-candidate comparison
// would require sufficiently aggregated, privacy-safe cohort data, which
// this deployment does not fabricate.
// ---------------------------------------------------------------------------

/** Topic-level accuracy rollup for one attempt. */
export interface CbtResultTopicRollup {
  topicId: string | null
  topicName: string
  questions: number
  correct: number
  partial: number
  incorrect: number
  unanswered: number
  /** (correct + partial/2) / questions — proficiency score 0-100. */
  accuracy: number
  attemptRate: number
  avgTimeSec: number
  classification: 'strength' | 'weakness' | 'neutral'
}

/** Unit-level accuracy rollup for one attempt (official syllabus units). */
export interface CbtResultUnitRollup {
  unitCode: string
  unitName: string
  paper: 'I' | 'II' | null
  questions: number
  correct: number
  incorrect: number
  unanswered: number
  accuracy: number
  marksPercent: number
}

/** Difficulty-wise performance for one attempt. */
export interface CbtResultDifficultyRollup {
  difficulty: string
  questions: number
  answered: number
  correct: number
  partial: number
  incorrect: number
  unanswered: number
  attemptRate: number
  accuracy: number
  avgTimeSec: number
}

/** Section-level attempt-vs-accuracy analysis for one attempt. */
export interface CbtResultSectionAttempt {
  sectionId: string
  sectionName: string
  questions: number
  attempted: number
  attemptRate: number
  correct: number
  accuracy: number
  avgTimeSec: number
}

/** Time allocation across the attempt (Prompt 16 charts). */
export interface CbtResultTimeAllocation {
  totalSec: number
  avgSecPerQuestion: number
  bySection: Array<{ sectionName: string; totalSec: number; avgSec: number; questions: number }>
  byOutcome: Array<{ outcome: string; totalSec: number; avgSec: number; count: number }>
  /** Share of total time, 0-100. */
  slowestQuestionPctOfTime: number
}

/** One self-comparison point: this attempt vs an earlier released attempt. */
export interface CbtResultComparisonPoint {
  attemptId: string
  submittedAt: string
  percent: number
  accuracy: number | null
  /** This attempt minus that attempt, in percentage points. */
  percentDelta: number
  accuracyDelta: number | null
}

export interface CbtResultAnalytics {
  attemptId: string
  /** Echoes the release gate: analysis exists only when the result does. */
  resultAvailable: true
  topics: CbtResultTopicRollup[]
  units: CbtResultUnitRollup[]
  difficulties: CbtResultDifficultyRollup[]
  sections: CbtResultSectionAttempt[]
  timeAllocation: CbtResultTimeAllocation
  /** Classification summary derived from the topic rollups. */
  classification: {
    strengths: string[]
    weaknesses: string[]
    note: string
  }
  /** Same-exam previous attempts, newest first (self-comparison only). */
  previousAttempts: CbtResultComparisonPoint[]
  /** All released attempts of this candidate, for the progress chart. */
  historicalProgress: Array<{
    attemptId: string
    examName: string
    submittedAt: string
    percent: number
    accuracy: number
  }>
  comparison: {
    vsPrevious: {
      percentDelta: number | null
      accuracyDelta: number | null
      note: string
    }
    privacyNote: string
  }
}

/** A defect report as filed from the review screen (Prompt 16). */
export interface CbtDefectReportRequest {
  questionId: string
  category:
    | 'wrong_answer'
    | 'typo'
    | 'ambiguous'
    | 'outdated'
    | 'broken_image'
    | 'broken_code'
    | 'other'
  detail?: string
}
// ---------------------------------------------------------------------------
// Adaptive practice engine (Prompt 25 — AI-assisted intelligent practice)
// ---------------------------------------------------------------------------

/** Formative difficulty ladder used by practice sets. */
export type AdaptiveDifficulty = 'easy' | 'medium' | 'hard'

export type AdaptiveProficiencyLevel =
  | 'beginner'
  | 'developing'
  | 'proficient'
  | 'strong'

/** How the candidate's outcome on one practice item grades the spaced schedule. */
export type AdaptiveReviewQuality = 0 | 1 | 2 | 3 | 4 | 5

/**
 * One unified practice event. The engine folds three sources into this
 * shape: released CBT result snapshots (read-only), legacy CS Prep practice
 * attempts, and adaptive PracticeSession items.
 */
export interface AdaptivePracticeEvent {
  topicKey: string
  topicName: string
  family: string | null
  unitName: string | null
  syllabusUnit: string | null
  difficulty: string | null
  responseType: string | null
  outcome: 'correct' | 'partial' | 'incorrect' | 'unanswered'
  timeSpentSec: number
  occurredAt: string
  source: 'cbt' | 'legacy' | 'practice'
}

export interface AdaptiveTopicProficiency {
  topicKey: string
  topicName: string
  family: string | null
  unitName: string | null
  syllabusUnit: string | null
  /** Total delivered questions across all sources. */
  questions: number
  correct: number
  partial: number
  incorrect: number
  unanswered: number
  /** Answered-side accuracy, percent (partial counts half). */
  accuracy: number | null
  /** 0-100 weighted mastery signal (accuracy, recency, difficulty, speed). */
  proficiency: number | null
  level: AdaptiveProficiencyLevel | null
  avgTimeSec: number | null
  /** Times the same topic was answered incorrectly. */
  incorrectCount: number
  lastPracticedAt: string | null
  /** Number of distinct questions seen (not rows). */
  distinctQuestions: number
}

export type AdaptiveGapKind =
  | 'low-accuracy'
  | 'slow-unstable'
  | 'misconception'
  | 'unattempted'
  | 'stale'

export interface AdaptiveGap {
  kind: AdaptiveGapKind
  topicKey: string
  topicName: string
  /** 1 (watch) .. 3 (urgent) */
  severity: number
  detail: string
}

export interface AdaptiveScheduleEntry {
  topicKey: string
  topicName: string
  family: string | null
  intervalDays: number
  repetitions: number
  dueAt: string
  /** Days overdue (positive), or days until due (negative). */
  overdueDays: number
  status: 'due' | 'overdue' | 'upcoming'
  lastReviewedAt: string | null
}

export interface AdaptiveWeakTopic {
  topicKey: string
  topicName: string
  accuracy: number | null
  proficiency: number | null
  questions: number
  reason: string
}

export type AdaptiveSessionFocus =
  | 'recommended'
  | 'weak_topics'
  | 'gaps'
  | 'overdue_revision'
  | 'manual'

export interface AdaptiveNextSessionRecommendation {
  focus: AdaptiveSessionFocus
  topics: Array<{
    topicKey: string
    topicName: string
    reason: string
  }>
  targetDifficulty: AdaptiveDifficulty
  size: number
  estimatedMin: number
  rationale: string
  /** True when insufficient history exists to personalize anything. */
  coldStart: boolean
}

export interface AdaptivePracticeTrendPoint {
  sessionId: string
  origin: string
  completedAt: string
  accuracy: number
  items: number
  targetDifficulty: AdaptiveDifficulty
}

export interface AdaptiveInsightsResponse {
  generatedAt: string
  summary: {
    totalQuestions: number
    sessions: number
    avgAccuracy: number | null
    topicsTracked: number
    /** Topics currently due or overdue for spaced revision. */
    revisionsDue: number
  }
  proficiency: AdaptiveTopicProficiency[]
  weakTopics: AdaptiveWeakTopic[]
  gaps: AdaptiveGap[]
  schedule: AdaptiveScheduleEntry[]
  recommendation: AdaptiveNextSessionRecommendation
  trend: AdaptivePracticeTrendPoint[]
  safeguards: {
    practiceNote: string
    explanationNote: string
  }
}

/** One served practice block. Answer keys are never part of any payload. */
export interface AdaptiveBlock {
  index: number
  difficulty: AdaptiveDifficulty
  questionIds: string[]
  /** Recorded when the block was served, for recency weighting. */
  servedAt: string
  rationale: string
}

/** Question payload for the practice runner (answer key stripped). */
export interface AdaptivePracticeItem {
  questionId: string
  questionCode: string | null
  responseType: 'single' | 'multiple' | 'numeric'
  presentationType: string
  difficulty: string
  topicKey: string
  topicName: string
  unitName: string | null
  syllabusUnitName: string | null
  family: string | null
  marks: number
  questionText: string
  passage: string | null
  codeSnippet: string | null
  tableMarkdown: string | null
  imageUrl: string | null
  options: Array<{ id: string; text: string }>
  sourceType: string | null
  isPYQ: boolean
  pyqLabel: string | null
  /** True when the engine re-selected a previously missed question. */
  retry: boolean
}

export interface AdaptiveAnswerFeedback {
  questionId: string
  outcome: 'correct' | 'partial' | 'incorrect'
  /** Verified key, revealed only after the answer is committed. */
  correctAnswerDisplay: string
  editorialExplanation: string
  marksAwarded: number
  /** Practice feedback is formative; official marking is never implied. */
  note: string
}

/** AI-assisted explanation, always explicitly labelled at the API boundary. */
export interface AdaptiveAiExplanation {
  questionId: string
  explanationText: string
  origin: 'template' | 'llm'
  generatedAt: string
  reviewStatus: 'unreviewed' | 'approved' | 'flagged'
  provenance: {
    sourceType: string | null
    source: string | null
    sourceUrl: string | null
    answerKeyRef: string | null
    isPYQ: boolean
    pyqLabel: string | null
  }
  disclaimer: string
}

export interface AdaptivePracticeSessionState {
  sessionId: string
  status: 'active' | 'completed' | 'abandoned'
  origin: string
  family: string | null
  focus: {
    topics: Array<{ topicKey: string; topicName: string; reason: string }>
    targetDifficulty: AdaptiveDifficulty
    rationale: string
  }
  blocks: Array<{
    index: number
    difficulty: AdaptiveDifficulty
    served: boolean
    rationale: string
    itemCount: number
  }>
  currentBlock: AdaptiveBlock | null
  items: AdaptivePracticeItem[]
  answeredCount: number
  itemCount: number
  progress: { blockIndex: number; inBlock: number; blockAnswered: number }
}

export interface AdaptiveSessionSummary {
  sessionId: string
  answeredCount: number
  correctCount: number
  partialCount: number
  incorrectCount: number
  accuracy: number
  durationSec: number
  perTopic: Array<{
    topicKey: string
    topicName: string
    answered: number
    correct: number
    accuracy: number
    reviewQuality: number
    nextDueAt: string
    intervalDays: number
  }>
  difficultyWalk: Array<{ blockIndex: number; difficulty: string; accuracy: number }>
}

/** Simple typed fetch helpers for the API routes */
import type { ViewKey } from '@/lib/store'
import type {
  AdaptiveAiExplanation,
  AdaptiveAnswerFeedback,
  AdaptiveInsightsResponse,
  AdaptivePracticeSessionState,
  AdaptiveSessionSummary,
  CbtAttemptPayload,
  CbtSaveResponse,
  CbtCatalogueResponse,
  CbtCandidateDashboardResponse,
  CbtHeartbeatResponse,
  CbtHistoryEntry,
  CbtProfileDetailResponse,
  CbtResult,
  CbtResultAnalytics,
  CbtSimulatorCatalogueResponse,
  CbtSimulatorProfileDetail,
  CbtStartResponse,
  CbtSubmitResponse,
} from '@/lib/cbt/types'

/** Error carrying the API's machine-readable code (e.g. STALE_SAVE_SEQ). */
export class ApiError extends Error {
  readonly code?: string
  readonly status?: number

  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new ApiError(err.error || `Request failed: ${res.status}`, err.code, res.status)
  }
  return res.json()
}

export const api = {
  subjects: () => fetchJson<{ subjects: any[] }>('/api/subjects'),
  subject: (slug: string) => fetchJson<{ subject: any }>(`/api/subjects/${slug}`),

  notes: (params?: { subjectId?: string; topicId?: string; featured?: boolean; limit?: number }) => {
    const qs = new URLSearchParams()
    if (params?.subjectId) qs.set('subjectId', params.subjectId)
    if (params?.topicId) qs.set('topicId', params.topicId)
    if (params?.featured) qs.set('featured', 'true')
    if (params?.limit) qs.set('limit', String(params.limit))
    return fetchJson<{ notes: any[] }>(`/api/notes?${qs.toString()}`)
  },
  note: (slug: string) => fetchJson<{ note: any; related: any[] }>(`/api/notes/${slug}`),

  cheatSheets: () => fetchJson<{ cheatSheets: any[] }>('/api/cheat-sheets'),

  books: () => fetchJson<{ books: any[] }>('/api/books'),

  questions: (params?: {
    subject?: string
    unit?: string
    topicId?: string
    difficulty?: string
    pyq?: boolean
    sourceType?: string
    year?: string
    mode?: 'practice' | 'exam' | 'revision' | 'weak'
    limit?: number
  }) => {
    const qs = new URLSearchParams()
    if (params?.subject) qs.set('subject', params.subject)
    if (params?.unit) qs.set('unit', params.unit)
    if (params?.topicId) qs.set('topicId', params.topicId)
    if (params?.difficulty) qs.set('difficulty', params.difficulty)
    if (params?.pyq) qs.set('pyq', 'true')
    if (params?.sourceType) qs.set('sourceType', params.sourceType)
    if (params?.year) qs.set('year', params.year)
    if (params?.mode) qs.set('mode', params.mode)
    if (params?.limit) qs.set('limit', String(params.limit))
    return fetchJson<{ questions: any[]; count: number }>(`/api/questions?${qs.toString()}`)
  },
  attemptQuestion: (body: { questionId: string; selectedAnswer: string; timeSpentSec?: number; mode?: string }) =>
    fetchJson<{ attempt: any; correct: boolean; correctAnswer: string; explanation: string }>(`/api/questions/attempt`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  questionHistory: (questionId: string) =>
    fetchJson<any>(`/api/questions/${questionId}/history`),

  pyqs: (params?: {
    subject?: string
    year?: string
    session?: string
    shift?: string
    paper?: string
    topicId?: string
    difficulty?: string
    sourceType?: string
    attempted?: boolean
    correct?: boolean
    bookmarked?: boolean
    search?: string
    limit?: number
  }) => {
    const qs = new URLSearchParams()
    if (params?.subject) qs.set('subject', params.subject)
    if (params?.year) qs.set('year', params.year)
    if (params?.session) qs.set('session', params.session)
    if (params?.shift) qs.set('shift', params.shift)
    if (params?.paper) qs.set('paper', params.paper)
    if (params?.topicId) qs.set('topicId', params.topicId)
    if (params?.difficulty) qs.set('difficulty', params.difficulty)
    if (params?.sourceType) qs.set('sourceType', params.sourceType)
    if (params?.attempted) qs.set('attempted', 'true')
    if (params?.correct === true) qs.set('correct', 'true')
    if (params?.correct === false) qs.set('correct', 'false')
    if (params?.bookmarked) qs.set('bookmarked', 'true')
    if (params?.search) qs.set('search', params.search)
    if (params?.limit) qs.set('limit', String(params.limit))
    return fetchJson<any>(`/api/pyqs?${qs.toString()}`)
  },
  pyqStats: () => fetchJson<any>('/api/pyqs/stats'),
  pyqDashboard: () => fetchJson<any>('/api/pyqs/dashboard'),
  pyqAnalytics: () => fetchJson<any>('/api/pyqs/analytics'),
  pyqSources: () => fetchJson<any>('/api/pyqs/sources'),
  pyqCoverage: () => fetchJson<any>('/api/pyqs/coverage'),
  pyqDedup: () => fetchJson<any>('/api/pyqs/dedup'),

  mockTests: () => fetchJson<{ mockTests: any[] }>('/api/mock-tests'),
  mockTest: (slug: string) => fetchJson<{ mockTest: any }>(`/api/mock-tests/${slug}`),
  submitMock: (body: { mockTestId: string; answers: Record<string, string>; timeSpentSec: number }) =>
    fetchJson<{ attempt: any; result: any }>(`/api/mock-tests/submit`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Full-length CBT examinations
  exams: () => fetchJson<CbtCatalogueResponse>('/api/exams'),
  examProfile: (code: string) =>
    fetchJson<CbtProfileDetailResponse>(`/api/exams/${encodeURIComponent(code)}`),
  /** Simulation mode (Prompt 17) — pre-exam landing and gate data. */
  simulatorCatalogue: () =>
    fetchJson<CbtSimulatorCatalogueResponse>('/api/exams/simulator'),
  simulatorProfile: (code: string) =>
    fetchJson<CbtSimulatorProfileDetail>(
      `/api/exams/simulator?code=${encodeURIComponent(code)}`,
    ),
  /** Candidate self-registration for an admin-built exam (Prompt 14). */
  registerExam: (code: string) =>
    fetchJson<{ managed: any }>(`/api/exams/${encodeURIComponent(code)}/register`, {
      method: 'POST',
    }),
  startExam: (profileCode: string) =>
    fetchJson<CbtStartResponse>('/api/exams/attempts', {
      method: 'POST',
      body: JSON.stringify({ profileCode }),
    }),
  examAttempt: (attemptId: string) =>
    fetchJson<CbtAttemptPayload>(`/api/exams/attempts/${encodeURIComponent(attemptId)}`),
  saveExamResponse: (
    attemptId: string,
    body: {
      response?: {
        questionId: string
        selectedOptionId?: string | null
        selectedOptionIds?: string[] | null
        numericValue?: string | number | null
        markedForReview?: boolean
        visited?: boolean
        timeSpentSec?: number
      }
      position?: { currentSectionId: string; currentQuestionId: string }
      baseSaveSeq?: number
    },
  ) =>
    fetchJson<CbtSaveResponse>(
      `/api/exams/attempts/${encodeURIComponent(attemptId)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
    ),
  examHeartbeat: (attemptId: string) =>
    fetchJson<CbtHeartbeatResponse>(
      `/api/exams/attempts/${encodeURIComponent(attemptId)}/heartbeat`,
      { method: 'POST' },
    ),
  submitExam: (
    attemptId: string,
    body: {
      reason?: 'manual' | 'timer_expired'
      responses?: Record<string, unknown>
    } = {},
  ) =>
    fetchJson<CbtSubmitResponse>(
      `/api/exams/attempts/${encodeURIComponent(attemptId)}/submit`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  examResult: (attemptId: string) =>
    fetchJson<{ result: CbtResult }>(
      `/api/exams/attempts/${encodeURIComponent(attemptId)}/result`,
    ),
  /** Advanced per-attempt analysis (Prompt 16), release-gated like the result. */
  examAttemptAnalysis: (attemptId: string) =>
    fetchJson<{ analytics: CbtResultAnalytics }>(
      `/api/exams/attempts/${encodeURIComponent(attemptId)}/analysis`,
    ),
  /** File a defect report from the result review screen (Prompt 16). */
  reportExamQuestion: (
    attemptId: string,
    body: { questionId: string; category: string; detail?: string },
  ) =>
    fetchJson<{ report: { id: string; status: string; category: string } }>(
      `/api/exams/attempts/${encodeURIComponent(attemptId)}/report`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  // Candidate dashboard and examination history (Prompt 15)
  examDashboard: () =>
    fetchJson<CbtCandidateDashboardResponse>('/api/exams/dashboard'),

  // ----- Adaptive practice engine (Prompt 25) -----

  adaptiveInsights: () => fetchJson<AdaptiveInsightsResponse>('/api/practice/insights'),

  startAdaptivePractice: (payload?: {
    focus?: 'recommended' | 'weak_topics' | 'gaps' | 'overdue_revision' | 'manual'
    family?: string | null
    size?: number
    topicKeys?: string[]
  }) =>
    fetchJson<{ session: AdaptivePracticeSessionState }>('/api/practice/sessions', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  adaptivePracticeSession: (sessionId: string) =>
    fetchJson<{ session: AdaptivePracticeSessionState }>(
      `/api/practice/sessions/${encodeURIComponent(sessionId)}`,
    ),

  answerAdaptivePractice: (
    sessionId: string,
    payload: {
      questionId: string
      response: {
        selectedOptionId?: string
        selectedOptionIds?: string[]
        numericValue?: string | number
      }
      timeSpentSec?: number
    },
  ) =>
    fetchJson<{ session: AdaptivePracticeSessionState; feedback: AdaptiveAnswerFeedback }>(
      `/api/practice/sessions/${encodeURIComponent(sessionId)}/answer`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  nextAdaptiveBlock: (sessionId: string) =>
    fetchJson<{ session: AdaptivePracticeSessionState }>(
      `/api/practice/sessions/${encodeURIComponent(sessionId)}/next`,
      { method: 'POST', body: JSON.stringify({}) },
    ),

  finishAdaptivePractice: (sessionId: string, abandon = false) =>
    fetchJson<{
      session: AdaptivePracticeSessionState
      summary: AdaptiveSessionSummary
    }>(
      `/api/practice/sessions/${encodeURIComponent(sessionId)}/finish`,
      { method: 'POST', body: JSON.stringify({ abandon }) },
    ),

  aiExplanation: (questionId: string) =>
    fetchJson<{ explanation: AdaptiveAiExplanation }>(
      `/api/practice/explanations/${encodeURIComponent(questionId)}`,
    ),

  flagAiExplanation: (questionId: string, reason?: string) =>
    fetchJson<{ flagged: boolean }>(
      `/api/practice/explanations/${encodeURIComponent(questionId)}/flag`,
      { method: 'POST', body: JSON.stringify({ reason: reason ?? null }) },
    ),

  examHistory: (params?: { limit?: number; offset?: number }) => {
    const qs = new URLSearchParams()
    if (params?.limit) qs.set('limit', String(params.limit))
    if (params?.offset) qs.set('offset', String(params.offset))
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return fetchJson<{ history: CbtHistoryEntry[]; total: number; truncated: boolean }>(
      `/api/exams/history${suffix}`,
    )
  },
  examHistoryAttempt: (attemptId: string) =>
    fetchJson<{ entry: CbtHistoryEntry; result: CbtResult | null }>(
      `/api/exams/history/${encodeURIComponent(attemptId)}`,
    ),

  bookmarks: (folder?: string) => fetchJson<{ bookmarks: any[] }>(`/api/bookmarks${folder ? `?folder=${folder}` : ''}`),
  bookmarksStatus: () => fetchJson<{ bookmarks: string[] }>('/api/bookmarks'),
  toggleBookmark: (body: { itemType: string; itemId: string; folder?: string; note?: string }) =>
    fetchJson<{ bookmarked: boolean; bookmark?: any }>(`/api/bookmarks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  progress: () => fetchJson<any>('/api/progress'),
  updateTopicProgress: (body: { topicId: string; status: string; confidence?: number }) =>
    fetchJson<{ progress: any }>(`/api/progress/topic`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  dashboard: () => fetchJson<any>('/api/dashboard'),

  planner: () => fetchJson<{ tasks: any[] }>('/api/planner'),
  createTask: (body: any) =>
    fetchJson<{ task: any }>(`/api/planner`, { method: 'POST', body: JSON.stringify(body) }),
  updateTask: (body: any) =>
    fetchJson<{ task: any }>(`/api/planner`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteTask: (id: string) =>
    fetchJson<{ deleted: boolean }>(`/api/planner/task/${id}`, { method: 'DELETE' }),

  articles: (category?: string) =>
    fetchJson<{ articles: any[] }>(`/api/articles${category ? `?category=${category}` : ''}`),
  article: (slug: string) => fetchJson<{ article: any }>(`/api/articles/${slug}`),

  faqs: () => fetchJson<{ faqs: Record<string, any[]> }>('/api/faqs'),
  resources: () => fetchJson<{ resources: any[] }>('/api/resources'),

  search: (q: string) => fetchJson<any>(`/api/search?q=${encodeURIComponent(q)}`),

  profile: () => fetchJson<{ profile: any }>('/api/profile'),
  updateProfile: (body: any) =>
    fetchJson<{ profile: any }>(`/api/profile`, { method: 'PATCH', body: JSON.stringify(body) }),

  // Revision center
  revision: () => fetchJson<any>('/api/revision'),

  // Analytics
  analytics: () => fetchJson<any>('/api/analytics'),

  // Exam info
  examInfo: () => fetchJson<{ examInfo: any[] }>('/api/exam-info'),

  // Personal notes
  userNotes: () => fetchJson<{ notes: any[] }>('/api/user-notes'),
  createUserNote: (body: any) =>
    fetchJson<{ note: any }>(`/api/user-notes`, { method: 'POST', body: JSON.stringify(body) }),
  updateUserNote: (body: any) =>
    fetchJson<{ note: any }>(`/api/user-notes`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteUserNote: (id: string) =>
    fetchJson<{ deleted: boolean }>(`/api/user-notes/${id}`, { method: 'DELETE' }),

  // Reports
  createReport: (body: any) =>
    fetchJson<{ report: any }>(`/api/reports`, { method: 'POST', body: JSON.stringify(body) }),

  // Admin
  adminStats: () => fetchJson<any>('/api/admin/stats'),
  adminQuestions: (params?: { sourceType?: string; paper?: string; status?: string; search?: string; limit?: number }) => {
    const qs = new URLSearchParams()
    if (params?.sourceType) qs.set('sourceType', params.sourceType)
    if (params?.paper) qs.set('paper', params.paper)
    if (params?.status) qs.set('status', params.status)
    if (params?.search) qs.set('search', params.search)
    if (params?.limit) qs.set('limit', String(params.limit))
    return fetchJson<{ questions: any[]; count: number }>(`/api/admin/questions?${qs.toString()}`)
  },
  adminCreateQuestion: (body: any) =>
    fetchJson<{ question: any }>(`/api/admin/questions`, { method: 'POST', body: JSON.stringify(body) }),
  adminUpdateQuestion: (id: string, body: any) =>
    fetchJson<{ question: any }>(`/api/admin/questions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  adminDeleteQuestion: (id: string) =>
    fetchJson<{ deleted: boolean }>(`/api/admin/questions/${id}`, { method: 'DELETE' }),
  adminReviewQueue: (params?: {
    status?: string
    unit?: string
    batch?: string
    search?: string
    limit?: number
  }) => {
    const qs = new URLSearchParams()
    if (params?.status) qs.set('status', params.status)
    if (params?.unit) qs.set('unit', params.unit)
    if (params?.batch) qs.set('batch', params.batch)
    if (params?.search) qs.set('search', params.search)
    if (params?.limit) qs.set('limit', String(params.limit))
    return fetchJson<any>(`/api/admin/questions/review?${qs.toString()}`)
  },
  adminReviewQuestions: (body: {
    ids: string[]
    action: 'approve' | 'reject' | 'reset'
    reviewer?: string
    notes?: string
  }) =>
    fetchJson<{ action: string; updated: number; reviewer: string; notes: string | null }>(
      `/api/admin/questions/review`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  adminReports: () => fetchJson<any>('/api/admin/reports'),
  adminUpdateReport: (id: string, status: string) =>
    fetchJson<any>(`/api/admin/reports`, { method: 'PATCH', body: JSON.stringify({ id, status }) }),

  // Candidate defect reports (Prompt 16)
  adminDefectReports: (params?: { status?: string; questionId?: string }) => {
    const qs = new URLSearchParams()
    if (params?.status) qs.set('status', params.status)
    if (params?.questionId) qs.set('questionId', params.questionId)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return fetchJson<any>(`/api/admin/qbank/defect-reports${suffix}`)
  },
  adminResolveDefectReport: (
    id: string,
    body: { status: 'resolved' | 'dismissed'; resolution?: string },
  ) =>
    fetchJson<any>(`/api/admin/qbank/defect-reports/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // CBT administration dashboard (Prompt 21)
  cbtAdminDashboard: () =>
    fetchJson<any>('/api/admin/cbt/dashboard'),
  cbtAdminAttempts: (
    params?: { status?: string; family?: string; flagged?: boolean; search?: string; limit?: number; offset?: number },
  ) => {
    const qs = new URLSearchParams()
    if (params?.status) qs.set('status', params.status)
    if (params?.family) qs.set('family', params.family)
    if (params?.flagged) qs.set('flagged', 'true')
    if (params?.search) qs.set('search', params.search)
    if (params?.limit) qs.set('limit', String(params.limit))
    if (params?.offset) qs.set('offset', String(params.offset))
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return fetchJson<any>(`/api/admin/cbt/attempts${suffix}`)
  },
  cbtAdminAttemptDetail: (id: string) =>
    fetchJson<any>(`/api/admin/cbt/attempts/${encodeURIComponent(id)}`),
  cbtAdminFlagAttempt: (id: string, reason: string) =>
    fetchJson<{ flagged: boolean }>(
      `/api/admin/cbt/attempts/${encodeURIComponent(id)}/flag`,
      { method: 'POST', body: JSON.stringify({ reason }) },
    ),
  cbtAdminUnflagAttempt: (id: string) =>
    fetchJson<{ unflagged: boolean }>(
      `/api/admin/cbt/attempts/${encodeURIComponent(id)}/flag`,
      { method: 'DELETE' },
    ),
  cbtAdminRecalculateAttempt: (id: string) =>
    fetchJson<{
      attemptId: string
      recalculated: boolean
      scoreBefore: number
      scoreAfter: number
      changed: boolean
      auditEventId: string | null
    }>(`/api/admin/cbt/attempts/${encodeURIComponent(id)}/recalculate`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  cbtAdminFlagDefectAttempts: (reportId: string, reason?: string, limit?: number) =>
    fetchJson<{ scanned: number; flagged: number }>(
      `/api/admin/cbt/defect-reports/${encodeURIComponent(reportId)}/flag-attempts`,
      { method: 'POST', body: JSON.stringify({ ...(reason ? { reason } : {}), ...(limit ? { limit } : {}) }) },
    ),
  cbtAdminDisableQuestion: (id: string, reason: string) =>
    fetchJson<{ disabled: boolean; previouslyDelivered: number }>(
      `/api/admin/cbt/questions/${encodeURIComponent(id)}/disable`,
      { method: 'POST', body: JSON.stringify({ reason }) },
    ),
  cbtAdminAudit: (feed: 'exam' | 'security', params?: { limit?: number; offset?: number }) => {
    const qs = new URLSearchParams({ feed })
    if (params?.limit) qs.set('limit', String(params.limit))
    if (params?.offset) qs.set('offset', String(params.offset))
    return fetchJson<any>(`/api/admin/cbt/audit?${qs.toString()}`)
  },
  cbtAdminSystem: () => fetchJson<any>('/api/admin/cbt/system'),
  cbtAdminProcessJobs: () =>
    fetchJson<any>('/api/admin/cbt/system', { method: 'POST', body: JSON.stringify({}) }),

  // Question-bank expansion pipeline (Prompt 13)
  expansionCatalog: () => fetchJson<any>('/api/admin/qbank/expansion/catalog'),
  expansionBatches: (limit = 40) => fetchJson<{ batches: any[] }>(`/api/admin/qbank/expansion/batches?limit=${limit}`),
  expansionCreateBatch: (body: any) =>
    fetchJson<any>('/api/admin/qbank/expansion/batches', { method: 'POST', body: JSON.stringify(body) }),
  expansionBatch: (id: string) => fetchJson<any>(`/api/admin/qbank/expansion/batches/${id}`),
  expansionProcessBatch: (id: string) =>
    fetchJson<any>(`/api/admin/qbank/expansion/batches/${id}/process`, { method: 'POST' }),
  expansionCancelBatch: (id: string) =>
    fetchJson<any>(`/api/admin/qbank/expansion/batches/${id}/cancel`, { method: 'POST' }),
  expansionRetryCandidate: (id: string) =>
    fetchJson<{ ok: boolean }>(`/api/admin/qbank/expansion/candidates/${id}/retry`, { method: 'POST' }),
  expansionApproveCandidate: (id: string, notes?: string) =>
    fetchJson<any>(`/api/admin/qbank/expansion/candidates/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    }),
  expansionRejectCandidate: (id: string, notes?: string) =>
    fetchJson<{ ok: boolean }>(`/api/admin/qbank/expansion/candidates/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    }),
  expansionReport: () => fetchJson<any>('/api/admin/qbank/expansion/report'),
  expansionAnchors: (bankCode: string) =>
    fetchJson<{ anchors: any[] }>(`/api/admin/qbank/expansion/anchors?bank=${encodeURIComponent(bankCode)}`),

  // Advanced examination builder (Prompt 14)
  adminExams: () => fetchJson<{ exams: any[] }>('/api/admin/exams'),
  adminExamCatalog: () =>
    fetchJson<any>('/api/admin/exams?catalog=1'),
  adminCreateExam: (body: any) =>
    fetchJson<{ exam: any }>('/api/admin/exams', { method: 'POST', body: JSON.stringify(body) }),
  adminExam: (id: string) => fetchJson<{ exam: any }>(`/api/admin/exams/${encodeURIComponent(id)}`),
  adminUpdateExam: (id: string, body: any) =>
    fetchJson<{ exam: any }>(`/api/admin/exams/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminPublishExam: (id: string) =>
    fetchJson<{ exam: any }>(`/api/admin/exams/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  adminUnpublishExam: (id: string) =>
    fetchJson<{ exam: any }>(`/api/admin/exams/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }),
  adminArchiveExam: (id: string) =>
    fetchJson<{ exam: any }>(`/api/admin/exams/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  adminReleaseExamResults: (id: string) =>
    fetchJson<{ exam: any }>(`/api/admin/exams/${encodeURIComponent(id)}/release-results`, { method: 'POST' }),
  adminPreviewExam: (id: string, seed?: number) =>
    fetchJson<{ preview: any }>(
      `/api/admin/exams/${encodeURIComponent(id)}/preview${seed !== undefined ? `?seed=${seed}` : ''}`,
    ),

  // Books & Reading Module
  bookLibrary: () => fetchJson<any>('/api/books/library'),
  bookProgress: (bookId?: string) => fetchJson<any>(`/api/books/progress${bookId ? `?bookId=${bookId}` : ''}`),
  updateBookProgress: (body: any) =>
    fetchJson<any>(`/api/books/progress`, { method: 'PUT', body: JSON.stringify(body) }),
  bookHighlights: (bookId?: string) => fetchJson<any>(`/api/books/highlights${bookId ? `?bookId=${bookId}` : ''}`),
  createHighlight: (body: any) =>
    fetchJson<any>(`/api/books/highlights`, { method: 'POST', body: JSON.stringify(body) }),
  updateHighlight: (id: string, body: any) =>
    fetchJson<any>(`/api/books/highlights/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteHighlight: (id: string) =>
    fetchJson<any>(`/api/books/highlights/${id}`, { method: 'DELETE' }),
  bookNotes: (bookId?: string) => fetchJson<any>(`/api/books/notes${bookId ? `?bookId=${bookId}` : ''}`),
  createBookNote: (body: any) =>
    fetchJson<any>(`/api/books/notes`, { method: 'POST', body: JSON.stringify(body) }),
  updateBookNote: (id: string, body: any) =>
    fetchJson<any>(`/api/books/notes/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteBookNote: (id: string) =>
    fetchJson<any>(`/api/books/notes/${id}`, { method: 'DELETE' }),
  bookBookmarks: (bookId?: string) => fetchJson<any>(`/api/books/bookmarks${bookId ? `?bookId=${bookId}` : ''}`),
  createBookmark: (body: any) =>
    fetchJson<any>(`/api/books/bookmarks`, { method: 'POST', body: JSON.stringify(body) }),
  deleteBookmark: (id: string) =>
    fetchJson<any>(`/api/books/bookmarks/${id}`, { method: 'DELETE' }),
  bookHistory: () => fetchJson<any>('/api/books/history'),
  bookPreferences: () => fetchJson<any>('/api/books/preferences'),
  updateBookPreferences: (body: any) =>
    fetchJson<any>(`/api/books/preferences`, { method: 'PUT', body: JSON.stringify(body) }),
}

export type NavigateFn = (view: ViewKey, params?: Record<string, any>) => void

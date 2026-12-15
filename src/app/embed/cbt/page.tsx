'use client'

/**
 * Embedded examination container (Prompt 18, embedding surface).
 *
 * URL: /embed/cbt?session=<sessionId>&token=<identity assertion>&origin=<host origin>&theme=<light|dark|contrast>
 *
 * This is the CBT UI package's embeddable interface: a compact, responsive
 * examination runner that speaks STRICTLY to the portable /api/cbt/v1
 * namespace with a signed identity assertion. It deliberately has no
 * dependency on NETPrep's site routes, navigation store or internal API —
 * it renders inside any host website via an iframe (or directly).
 *
 * Lifecycle events (postMessage to the configured host origin):
 *   cbt:ready, cbt:started, cbt:saved, cbt:submitted, cbt:result,
 *   cbt:error, cbt:exit — payload: { source: 'cbt-embed', type, ... }.
 *
 * Server authority is preserved end-to-end: the countdown is server
 * `remainingSec`, every save round-trips through the v1 response endpoint
 * (navigation-policy enforcement, optimistic concurrency), and submission
 * runs the standard evaluator.
 */

import * as React from 'react'
import { CbtCalculator } from '@/components/cbt/calculator'
import type {
  CbtAttemptState,
  CbtPaperNavigation,
  CbtResponse,
  CbtSanitizedPaper,
  CbtSanitizedQuestion,
} from '@/lib/cbt/types'

/* ------------------------------------------------------------------ */
/* v1 client (local — no site-wide api singleton)                     */
/* ------------------------------------------------------------------ */

class V1Client {
  constructor(private token: string) {}

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`/api/cbt/v1${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token}`,
        ...(init?.headers ?? {}),
      },
    })
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      throw new Error(
        typeof body.error === 'string' ? body.error : `Request failed (${res.status})`,
      )
    }
    return body as T
  }

  questions(sessionId: string) {
    return this.call<{ session: CbtAttemptState; paper: CbtSanitizedPaper }>(
      `/sessions/${encodeURIComponent(sessionId)}/questions`,
    )
  }

  saveResponse(
    sessionId: string,
    response: {
      questionId: string
      selectedOptionId?: string | null
      selectedOptionIds?: string[] | null
      numericValue?: string | number | null
      visited?: boolean
      timeSpentSec?: number
    },
  ) {
    return this.call<{ session: CbtAttemptState }>(
      `/sessions/${encodeURIComponent(sessionId)}/responses`,
      { method: 'POST', body: JSON.stringify(response) },
    )
  }

  flag(sessionId: string, questionId: string, markedForReview: boolean) {
    return this.call<{ session: CbtAttemptState }>(
      `/sessions/${encodeURIComponent(sessionId)}/flags`,
      { method: 'POST', body: JSON.stringify({ questionId, markedForReview }) },
    )
  }

  submit(sessionId: string, reason: 'manual' | 'timer_expired' = 'manual') {
    return this.call<{
      session: CbtAttemptState
      result: {
        totals: { finalScore: number; maxMarks: number; correct?: number; incorrect?: number; unanswered?: number }
        profile: { code: string; name: string }
      }
    }>(`/sessions/${encodeURIComponent(sessionId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

type EmbedEvent =
  | { type: 'cbt:ready'; session?: string }
  | { type: 'cbt:started'; session: string }
  | { type: 'cbt:saved'; session: string; questionId?: string; answeredCount: number }
  | { type: 'cbt:submitted'; session: string; score: number; maxMarks: number }
  | {
      type: 'cbt:result'
      session: string
      score: number
      maxMarks: number
      percent: number
      exam: { code: string; name: string }
    }
  | { type: 'cbt:error'; message: string }
  | { type: 'cbt:exit'; session: string }

function responseHasAnswer(response: CbtResponse | null | undefined): boolean {
  if (!response) return false
  return (
    (response.selectedOptionId ?? null) !== null ||
    (response.selectedOptionIds?.length ?? 0) > 0 ||
    (response.numericValue ?? null) !== null
  )
}

function formatClock(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(clamped / 3600)
  const m = Math.floor((clamped % 3600) / 60)
  const s = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const THEMES: Record<
  string,
  {
    shell: string
    line: string
    soft: string
    softLine: string
    muted: string
    btn: string
    btnPrimary: string
    preBlock: string
  }
> = {
  light: {
    shell: 'bg-slate-100 text-slate-900',
    line: 'border-slate-300',
    soft: 'bg-white',
    softLine: 'border-slate-200',
    muted: 'text-slate-500',
    btn: 'rounded border border-slate-300 bg-white px-3 py-1.5 disabled:opacity-40',
    btnPrimary: 'rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white',
    preBlock: 'rounded bg-slate-50 border border-slate-200 p-3 font-mono text-xs overflow-x-auto',
  },
  dark: {
    shell: 'bg-slate-950 text-slate-100',
    line: 'border-slate-700',
    soft: 'bg-slate-900',
    softLine: 'border-slate-700',
    muted: 'text-slate-400',
    btn: 'rounded border border-slate-600 bg-slate-900 px-3 py-1.5 disabled:opacity-40',
    btnPrimary: 'rounded bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950',
    preBlock: 'rounded bg-slate-900 border border-slate-700 p-3 font-mono text-xs overflow-x-auto',
  },
  contrast: {
    shell: 'bg-black text-yellow-200',
    line: 'border-yellow-500',
    soft: 'bg-black',
    softLine: 'border-yellow-500',
    muted: 'text-yellow-300',
    btn: 'rounded border-2 border-yellow-500 bg-black px-3 py-1.5 disabled:opacity-40',
    btnPrimary: 'rounded bg-yellow-400 px-3 py-1.5 font-bold text-black',
    preBlock: 'rounded bg-black border-2 border-yellow-500 p-3 font-mono text-xs overflow-x-auto',
  },
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function EmbedCbtPage() {
  const [token, setToken] = React.useState<string | null>(null)
  const [sessionId, setSessionId] = React.useState<string | null>(null)
  const [originParam, setOriginParam] = React.useState<string>('')
  const [themeName, setThemeName] = React.useState('light')

  const [phase, setPhase] = React.useState<'loading' | 'active' | 'submitted' | 'error'>('loading')
  const [error, setError] = React.useState<string | null>(null)

  const [paper, setPaper] = React.useState<CbtSanitizedPaper | null>(null)
  const [session, setSession] = React.useState<CbtAttemptState | null>(null)
  const [remainingSec, setRemainingSec] = React.useState(0)
  const [currentQuestionId, setCurrentQuestionId] = React.useState<string | null>(null)
  const [responses, setResponses] = React.useState<Record<string, CbtResponse>>({})
  const [connection, setConnection] = React.useState<'ok' | 'saving' | 'error'>('ok')
  const [calcOpen, setCalcOpen] = React.useState(false)
  const [summaryOpen, setSummaryOpen] = React.useState(false)
  const [score, setScore] = React.useState<{ score: number; maxMarks: number; percent: number; name: string } | null>(null)

  const emitRef = React.useRef<((event: EmbedEvent) => void) | null>(null)
  const navigation: CbtPaperNavigation | null = paper?.navigation ?? null

  /* -------- parameter parsing (once) -------- */
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setToken(params.get('token'))
    setSessionId(params.get('session'))
    setOriginParam(params.get('origin') ?? '')
    const themeParam = params.get('theme')
    setThemeName(themeParam === 'dark' || themeParam === 'contrast' ? themeParam : 'light')
  }, [])

  /* -------- event target resolution (allowed-origin configuration) -------- */
  React.useEffect(() => {
    if (!originParam) return
    let cancelled = false
    fetch('/api/cbt/v1/embed', { cache: 'no-store' })
      .then((res) => res.json())
      .then((config: { allowedOrigins?: string[]; restrictOrigins?: boolean }) => {
        if (cancelled) return
        const allowed = config.allowedOrigins ?? []
        const restrict = config.restrictOrigins === true
        if (restrict && !allowed.includes(originParam)) {
          emitRef.current = () => {
            // Origin not in the allowlist: never post events there.
          }
          return
        }
        emitRef.current = (event) => {
          window.parent.postMessage({ source: 'cbt-embed', ...event }, originParam)
        }
      })
      .catch(() => {
        if (!cancelled) emitRef.current = null
      })
    return () => {
      cancelled = true
    }
  }, [originParam])

  const emit = React.useCallback((event: EmbedEvent) => {
    emitRef.current?.(event)
  }, [])

  /* -------- load paper through the v1 namespace -------- */
  React.useEffect(() => {
    if (!token || !sessionId) {
      if (token !== null) {
        setPhase('error')
        setError('The embed URL must carry a session and a token.')
      }
      return
    }
    let cancelled = false
    const client = new V1Client(token)
    client
      .questions(sessionId)
      .then(({ session: loadedSession, paper: loadedPaper }) => {
        if (cancelled) return
        if (loadedSession.status === 'submitted') {
          setSession(loadedSession)
          setPaper(loadedPaper)
          setPhase('submitted')
          return
        }
        setSession(loadedSession)
        setPaper(loadedPaper)
        setRemainingSec(loadedSession.remainingSec)
        setResponses({ ...loadedSession.responses })
        setCurrentQuestionId(loadedPaper.questions[0]?.id ?? null)
        setPhase('active')
        emit({ type: 'cbt:ready', session: sessionId })
        emit({ type: 'cbt:started', session: sessionId })
      })
      .catch((loadError: unknown) => {
        if (cancelled) return
        setPhase('error')
        const message =
          loadError instanceof Error ? loadError.message : 'The examination could not be loaded.'
        setError(message)
        emit({ type: 'cbt:error', message })
      })
    return () => {
      cancelled = true
    }
  }, [emit, sessionId, token])

  /* -------- server-controlled countdown -------- */
  React.useEffect(() => {
    if (phase !== 'active') return
    const timer = window.setInterval(() => {
      setRemainingSec((value) => Math.max(0, value - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase])

  const finish = React.useCallback(
    async (reason: 'manual' | 'timer_expired') => {
      if (!token || !sessionId) return
      setConnection('saving')
      try {
        const client = new V1Client(token)
        const payload = await client.submit(sessionId, reason)
        setSession(payload.session)
        const percent =
          payload.result.totals.maxMarks > 0
            ? Math.round((payload.result.totals.finalScore / payload.result.totals.maxMarks) * 100)
            : 0
        setScore({
          score: payload.result.totals.finalScore,
          maxMarks: payload.result.totals.maxMarks,
          percent,
          name: payload.result.profile.name,
        })
        setPhase('submitted')
        setSummaryOpen(false)
        emit({
          type: 'cbt:submitted',
          session: sessionId,
          score: payload.result.totals.finalScore,
          maxMarks: payload.result.totals.maxMarks,
        })
        emit({
          type: 'cbt:result',
          session: sessionId,
          score: payload.result.totals.finalScore,
          maxMarks: payload.result.totals.maxMarks,
          percent,
          exam: payload.result.profile,
        })
      } catch (submitError) {
        setConnection('ok')
        const message =
          submitError instanceof Error ? submitError.message : 'Submission failed.'
        emit({ type: 'cbt:error', message })
      }
    },
    [emit, sessionId, token],
  )

  /* -------- automatic finalization at expiry -------- */
  React.useEffect(() => {
    if (phase === 'active' && remainingSec <= 0) {
      void finish('timer_expired')
    }
  }, [finish, phase, remainingSec])

  const questions = React.useMemo(() => paper?.questions ?? [], [paper])
  const currentQuestion = React.useMemo(
    () => questions.find((question) => question.id === currentQuestionId) ?? null,
    [currentQuestionId, questions],
  )
  const currentResponse = currentQuestionId ? responses[currentQuestionId] ?? null : null
  const questionIndex = React.useMemo(
    () => (currentQuestion ? questions.findIndex((q) => q.id === currentQuestion.id) : -1),
    [currentQuestion, questions],
  )
  const answeredCount = React.useMemo(
    () => questions.filter((question) => responseHasAnswer(responses[question.id])).length,
    [questions, responses],
  )
  const markedCount = React.useMemo(
    () => questions.filter((question) => responses[question.id]?.markedForReview === true).length,
    [questions, responses],
  )

  const save = React.useCallback(
    async (
      question: CbtSanitizedQuestion,
      response: {
        selectedOptionId?: string | null
        selectedOptionIds?: string[] | null
        numericValue?: string | number | null
        markedForReview?: boolean
      },
      advance?: 'next' | null,
    ) => {
      if (!token || !sessionId) return
      setConnection('saving')
      try {
        const client = new V1Client(token)
        const payload = await client.saveResponse(sessionId, {
          questionId: question.id,
          ...response,
          visited: true,
        })
        setSession(payload.session)
        setResponses({ ...payload.session.responses })
        setRemainingSec(payload.session.remainingSec)
        setConnection('ok')
        emit({
          type: 'cbt:saved',
          session: sessionId,
          questionId: question.id,
          answeredCount: payload.session.counts.answered,
        })
        if (advance === 'next') {
          const next = questions[questionIndex + 1]
          if (next) setCurrentQuestionId(next.id)
        }
      } catch (saveError) {
        setConnection('error')
        const message =
          saveError instanceof Error ? saveError.message : 'The response could not be saved.'
        emit({ type: 'cbt:error', message })
      }
    },
    [emit, questionIndex, questions, sessionId, token],
  )

  const toggleMark = React.useCallback(
    async (question: CbtSanitizedQuestion) => {
      if (!token || !sessionId) return
      const next = !(responses[question.id]?.markedForReview === true)
      setConnection('saving')
      try {
        const client = new V1Client(token)
        const payload = await client.flag(sessionId, question.id, next)
        setSession(payload.session)
        setResponses({ ...payload.session.responses })
        setRemainingSec(payload.session.remainingSec)
        setConnection('ok')
        const nextQuestion = questions[questionIndex + 1]
        if (nextQuestion) setCurrentQuestionId(nextQuestion.id)
      } catch {
        setConnection('error')
      }
    },
    [questionIndex, questions, responses, sessionId, token],
  )

  const clearResponse = React.useCallback(
    async (question: CbtSanitizedQuestion) => {
      await save(
        question,
        question.responseType === 'multiple'
          ? { selectedOptionIds: null }
          : question.responseType === 'numeric'
            ? { numericValue: null }
            : { selectedOptionId: null },
        null,
      )
    },
    [save],
  )

  const goto = React.useCallback(
    (question: CbtSanitizedQuestion) => {
      if (question.id !== currentQuestionId) {
        setCurrentQuestionId(question.id)
        if (token && sessionId) {
          const client = new V1Client(token)
          void client
            .saveResponse(sessionId, { questionId: question.id, visited: true })
            .then((payload) => {
              setResponses({ ...payload.session.responses })
            })
            .catch(() => undefined)
        }
      }
    },
    [currentQuestionId, sessionId, token],
  )

  /* -------- palette states -------- */
  function paletteClass(question: CbtSanitizedQuestion): string {
    const response = responses[question.id]
    if (response?.markedForReview === true) {
      return responseHasAnswer(response)
        ? 'bg-purple-600 text-white'
        : 'bg-purple-300 text-purple-950'
    }
    if (responseHasAnswer(response)) return 'bg-emerald-600 text-white'
    if (response?.visited === true) return 'bg-rose-500 text-white'
    return 'bg-slate-200 text-slate-700'
  }

  /* ---------------------------------------------------------------- */

  const theme = THEMES[themeName] ?? THEMES.light

  return (
    <div className={`relative flex h-screen w-full flex-col overflow-hidden ${theme.shell}`}>
      {/* Header: exam identity, server countdown, connection status */}
      <header
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 text-sm ${theme.line}`}
      >
        <div className="min-w-0">
          <p className="truncate font-semibold">{paper?.profileName ?? 'NETPrep CBT'}</p>
          <p className={`truncate text-xs ${theme.muted}`}>
            NETPrep CBT · embedded examination
          </p>
        </div>
        <div className="flex items-center gap-3">
          {navigation?.calculator === 'virtual' && (
            <button
              type="button"
              onClick={() => setCalcOpen(true)}
              className={theme.btn}
            >
              Calculator
            </button>
          )}
          <span
            className={`text-xs ${connection === 'ok' ? theme.muted : connection === 'saving' ? 'text-blue-500' : 'text-red-500'}`}
          >
            {connection === 'ok' ? 'Connected' : connection === 'saving' ? 'Saving…' : 'Save failed — retry'}
          </span>
          <span
            className={`font-mono text-base font-semibold tabular-nums ${remainingSec <= 300 ? 'text-red-600' : ''}`}
          >
            {formatClock(remainingSec)}
          </span>
        </div>
      </header>

      {phase === 'loading' && (
        <div className="flex flex-1 items-center justify-center text-sm opacity-70">
          Loading the examination…
        </div>
      )}

      {phase === 'error' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <p className="font-semibold">The examination could not be loaded</p>
          <p className="max-w-md text-sm opacity-70">{error}</p>
        </div>
      )}

      {phase === 'submitted' && score && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-lg font-semibold">{score.name} — submitted</p>
          <p className="text-3xl font-bold">
            {score.score} / {score.maxMarks}
          </p>
          <p className="text-sm opacity-70">{score.percent}% · evaluated by the standard NETPrep engine</p>
        </div>
      )}
      {phase === 'submitted' && !score && (
        <div className="flex flex-1 items-center justify-center text-sm opacity-70">
          This examination was already submitted.
        </div>
      )}

      {phase === 'active' && currentQuestion && (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Question area */}
          <main className="flex min-h-0 flex-1 flex-col">
            <div className={`flex items-center justify-between border-b ${theme.softLine} px-3 py-1.5 text-xs`}>
              <span className="font-semibold">
                Question {questionIndex + 1} of {questions.length}
              </span>
              <span className="opacity-70">
                {currentQuestion.sectionName} · {currentQuestion.marks} mark
                {currentQuestion.marks === 1 ? '' : 's'} ·{' '}
                {currentQuestion.responseType === 'single'
                  ? 'MCQ'
                  : currentQuestion.responseType === 'multiple'
                    ? 'MSQ (exact combination)'
                    : 'NAT'}
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {currentQuestion.passage && (
                <div className={`mb-4 border-l-4 ${theme.softLine} pl-3 text-sm opacity-80`}>
                  {currentQuestion.passage}
                </div>
              )}
              {currentQuestion.codeSnippet && (
                <pre className={`mb-4 overflow-x-auto rounded ${theme.soft} p-3 font-mono text-xs`}>
                  {currentQuestion.codeSnippet}
                </pre>
              )}
              {currentQuestion.tableMarkdown && (
                <pre className={`mb-4 overflow-x-auto rounded ${theme.soft} p-3 text-xs`}>
                  {currentQuestion.tableMarkdown}
                </pre>
              )}
              <p className="text-base leading-relaxed">{currentQuestion.questionText}</p>

              <div className="mt-4 space-y-2">
                {currentQuestion.responseType === 'numeric' ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    defaultValue={currentResponse?.numericValue ?? ''}
                    key={currentQuestion.id}
                    onBlur={(event) => {
                      const value = event.target.value.trim()
                      void save(currentQuestion, { numericValue: value === '' ? null : value })
                    }}
                    className={`w-48 rounded border ${theme.line} bg-transparent px-3 py-2 font-mono`}
                    placeholder="Numeric answer"
                  />
                ) : (
                  currentQuestion.options.map((option) => {
                    const selected =
                      currentQuestion.responseType === 'single'
                        ? currentResponse?.selectedOptionId === option.id
                        : currentResponse?.selectedOptionIds?.includes(option.id) === true
                    return (
                      <label
                        key={option.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded border ${theme.softLine} p-2.5 text-sm`}
                      >
                        <input
                          type={currentQuestion.responseType === 'single' ? 'radio' : 'checkbox'}
                          name={`question-${currentQuestion.id}`}
                          checked={selected}
                          onChange={() => {
                            if (currentQuestion.responseType === 'single') {
                              void save(currentQuestion, { selectedOptionId: option.id })
                            } else {
                              const current = new Set(currentResponse?.selectedOptionIds ?? [])
                              if (selected) current.delete(option.id)
                              else current.add(option.id)
                              void save(currentQuestion, {
                                selectedOptionIds: Array.from(current),
                              })
                            }
                          }}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="mr-1.5 font-semibold">{option.label}.</span>
                          {option.text}
                        </span>
                      </label>
                    )
                  })
                )}
              </div>
            </div>

            {/* Navigation controls */}
            <div className={`flex flex-wrap items-center gap-2 border-t ${theme.softLine} px-3 py-2 text-sm`}>
              <button
                type="button"
                disabled={questionIndex === 0 || navigation?.allowBackwardNavigation === false}
                onClick={() => setCurrentQuestionId(questions[questionIndex - 1]?.id ?? currentQuestion.id)}
                className={`rounded border ${theme.line} px-3 py-1.5 disabled:opacity-40`}
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => void clearResponse(currentQuestion)}
                disabled={navigation?.allowAnswerChange === false}
                className={`rounded border ${theme.line} px-3 py-1.5 disabled:opacity-40`}
              >
                Clear response
              </button>
              {navigation?.allowReviewMarking !== false && (
                <button
                  type="button"
                  onClick={() => void toggleMark(currentQuestion)}
                  className={`rounded border ${theme.line} px-3 py-1.5`}
                >
                  {currentResponse?.markedForReview === true ? 'Unmark & next' : 'Mark for review & next'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void save(currentQuestion, {}, 'next')}
                className={`rounded ${theme.soft} px-3 py-1.5 font-semibold`}
              >
                Save &amp; next
              </button>
              <button
                type="button"
                onClick={() => setSummaryOpen(true)}
                className="ml-auto rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white"
              >
                Submit
              </button>
            </div>
          </main>

          {/* Palette */}
          <aside
            className={`flex min-h-0 flex-col border-t {theme.softLine} lg:w-72 lg:border-l lg:border-t-0 ${summaryOpen ? 'hidden lg:flex' : 'flex'}`}
          >
            <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wide opacity-70">
              Question palette
            </div>
            <div className="grid grid-cols-6 gap-1.5 overflow-y-auto p-3 lg:grid-cols-5">
              {questions.map((question) => (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => goto(question)}
                  className={`h-9 rounded text-xs font-semibold ${paletteClass(question)} ${
                    question.id === currentQuestionId ? 'ring-2 ring-blue-500' : ''
                  }`}
                >
                  {question.number}
                </button>
              ))}
            </div>
            <div className="mt-auto space-y-1 px-3 py-2 text-[11px] opacity-70">
              <p>Answered: {answeredCount} · Marked: {markedCount}</p>
              <p>
                Not visited: {questions.filter((q) => responses[q.id]?.visited !== true).length}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Examination summary + submission confirmation */}
      {summaryOpen && phase === 'active' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
          <div className={`w-full max-w-md rounded border ${theme.softLine} bg-white p-5 text-slate-900 shadow-xl`}>
            <h2 className="text-base font-semibold">Examination summary</h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between"><dt>Total questions</dt><dd>{questions.length}</dd></div>
              <div className="flex justify-between"><dt>Answered</dt><dd>{answeredCount}</dd></div>
              <div className="flex justify-between"><dt>Unanswered</dt><dd>{questions.length - answeredCount}</dd></div>
              <div className="flex justify-between"><dt>Marked for review</dt><dd>{markedCount}</dd></div>
              <div className="flex justify-between"><dt>Time remaining</dt><dd className="font-mono">{formatClock(remainingSec)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">
              Submitting ends the examination. Unanswered questions score zero.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSummaryOpen(false)}
                className="rounded border border-slate-300 px-3 py-1.5 text-sm"
              >
                Continue examination
              </button>
              <button
                type="button"
                onClick={() => void finish('manual')}
                className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white"
              >
                Submit &amp; evaluate
              </button>
            </div>
          </div>
        </div>
      )}

      <CbtCalculator open={calcOpen} onClose={() => setCalcOpen(false)} />
    </div>
  )
}

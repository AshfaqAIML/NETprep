'use client'

import * as React from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid3X3,
  Info,
  Keyboard,
  Loader2,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { CbtLanguageToggle, useCbtLanguage } from '@/components/cbt/language-toggle'
import { CbtMultiTabBanner, useCbtMultiTabGuard } from '@/components/cbt/multi-tab-guard'
import { QuestionPalette } from '@/components/cbt/palette'
import {
  CbtAnswerOptions,
  CbtQuestionBody,
  responseTypeLabel,
  type AnswerPatch,
} from '@/components/cbt/question-content'
import {
  CbtDisplaySettingsControl,
  useCbtDisplaySettings,
} from '@/components/cbt/display-settings'
import { useAppStore } from '@/lib/store'
import dynamic from 'next/dynamic'
import { ApiError, api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  cbtOriginLabel,
  readCbtOrigin,
  storeCbtRoute,
  writeExamHash,
} from '@/lib/cbt/client'
import {
  CBT_AUTOSAVE_DEBOUNCE_MS,
  CBT_CRITICAL_TIME_SEC,
  CBT_HEARTBEAT_INTERVAL_MS,
  CBT_MIRROR_POLL_MS,
  CBT_TIME_WARNINGS_SEC,
} from '@/lib/cbt/ui-config'
import {
  computeAttemptCounts,
  formatClock,
  formatDuration,
  questionStatus,
  sectionTimeSpentSec,
  statusLabel,
} from '@/lib/cbt/status'
import {
  canNavigateToQuestion,
  navigationForPaper,
  responseHasAnswer,
} from '@/lib/cbt/navigation'
import {
  CBT_SHORTCUT_HELP,
  resolveCbtShortcut,
  type CbtShortcut,
  type CbtShortcutContext,
} from '@/lib/cbt/keyboard'
import { fontScaleFor } from '@/lib/cbt/display-settings'
import type {
  CbtAttemptPayload,
  CbtResponse,
  CbtResponses,
  CbtSanitizedQuestion,
} from '@/lib/cbt/types'

type LocalAnswerPatch = AnswerPatch & { markedForReview?: boolean }

// Prompt 20 (responsive UI on lower-end devices): the virtual calculator is
// a rarely-needed, non-critical chunk (engine + keypad + dialog primitives).
// Loading it lazily keeps it out of the runner's first JavaScript payload —
// the code path every navigation and re-render pays for — and it is fetched
// only when the profile permits a calculator AND the candidate opens it.
const CbtCalculator = dynamic(() =>
  import('@/components/cbt/calculator').then((mod) => mod.CbtCalculator),
)

function isStaleSaveError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'STALE_SAVE_SEQ'
}

interface ResponsePatch {
  questionId: string
  selectedOptionId?: string | null
  selectedOptionIds?: string[] | null
  numericValue?: string | null
  markedForReview?: boolean
  visited?: boolean
  timeSpentSec?: number
}

interface PositionPatch {
  currentSectionId: string
  currentQuestionId: string
}

interface SaveBody {
  response?: ResponsePatch
  position?: PositionPatch
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

const NAVIGATION_DENIAL_MESSAGES: Record<string, string> = {
  'backward-navigation-disabled':
    'This examination does not allow navigating back to earlier questions.',
  'section-switching-disabled':
    'This examination does not allow switching between sections.',
  'section-locked':
    'This examination does not allow returning to an earlier section.',
}

function responsePatchFor(
  question: CbtSanitizedQuestion,
  response: CbtResponse | null,
  timeSpentSec = 0,
): ResponsePatch {
  const patch: ResponsePatch = {
    questionId: question.id,
    visited: true,
    ...(timeSpentSec > 0 ? { timeSpentSec } : {}),
  }

  if (response) {
    patch.markedForReview = response.markedForReview === true
  }

  if (question.responseType === 'single') {
    patch.selectedOptionId = response?.selectedOptionId ?? null
    return patch
  }
  if (question.responseType === 'multiple') {
    patch.selectedOptionIds = response?.selectedOptionIds ?? []
    return patch
  }

  const raw = response?.numericValue
  if (raw === null || raw === undefined) {
    patch.numericValue = null
    return patch
  }
  const text = typeof raw === 'number' ? String(raw) : raw.trim()
  if (text === '') {
    patch.numericValue = null
    return patch
  }
  if (!Number.isFinite(Number(text))) {
    // Keep the previous persisted answer while the candidate is mid-entry.
    return patch
  }
  patch.numericValue = text
  return patch
}

function responsesForSubmit(
  questions: CbtSanitizedQuestion[],
  responses: CbtResponses,
): CbtResponses {
  const byId = new Map(questions.map((question) => [question.id, question]))
  const output: CbtResponses = {}
  for (const [questionId, response] of Object.entries(responses)) {
    const question = byId.get(questionId)
    if (!question) continue
    if (question.responseType !== 'numeric') {
      output[questionId] = response
      continue
    }
    const raw = response.numericValue
    if (raw === null || raw === undefined) {
      output[questionId] = { ...response, numericValue: null }
      continue
    }
    const text = typeof raw === 'number' ? String(raw) : raw.trim()
    output[questionId] = {
      ...response,
      numericValue:
        text !== '' && Number.isFinite(Number(text)) ? text : null,
    }
  }
  return output
}

function savedTimeLabel(iso: string | null, seq: number): string {
  if (!iso) return seq > 0 ? `Autosave on · #${seq}` : 'Autosave on'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Autosave on'
  return `Saved ${date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })} · #${seq}`
}

export function ExamRunnerView() {
  const navigate = useAppStore((s) => s.navigate)
  const viewParams = useAppStore((s) => s.viewParams)
  const attemptId =
    typeof viewParams.attemptId === 'string' ? viewParams.attemptId : ''

  const [payload, setPayload] = React.useState<CbtAttemptPayload | null>(null)
  const [language, setLanguage] = useCbtLanguage(payload?.paper.language)
  const [responses, setResponses] = React.useState<CbtResponses>({})
  const [currentQuestionId, setCurrentQuestionId] = React.useState<string | null>(
    null,
  )
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  const [deadline, setDeadline] = React.useState<number | null>(null)
  const [remaining, setRemaining] = React.useState(0)
  const [expired, setExpired] = React.useState(false)
  const [expiredOpen, setExpiredOpen] = React.useState(false)
  const [expiredError, setExpiredError] = React.useState<string | null>(null)

  const [saveState, setSaveState] = React.useState<SaveState>('idle')
  const [lastSavedAt, setLastSavedAt] = React.useState<string | null>(null)
  const [lastAckSeq, setLastAckSeq] = React.useState(0)
  const [pendingSaves, setPendingSaves] = React.useState(0)
  const [submitting, setSubmitting] = React.useState(false)
  const [submitOpen, setSubmitOpen] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [calculatorOpen, setCalculatorOpen] = React.useState(false)
  const [instructionsOpen, setInstructionsOpen] = React.useState(false)
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false)
  /** Polite screen-reader announcements (question moves, option picks). */
  const [announcement, setAnnouncement] = React.useState('')

  const display = useCbtDisplaySettings(
    payload?.paper.profileFamily ?? undefined,
  )

  const submittedRef = React.useRef(false)
  const finalizingRef = React.useRef(false)
  const responsesRef = React.useRef<CbtResponses>({})
  const currentIdRef = React.useRef<string | null>(null)
  const dirtyResponsesRef = React.useRef<Map<string, ResponsePatch>>(new Map())
  const dirtyPositionRef = React.useRef<PositionPatch | null>(null)
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const flushPromiseRef = React.useRef<Promise<void>>(Promise.resolve())
  const heartbeatInFlightRef = React.useRef(false)
  const questionStartedAtRef = React.useRef(Date.now())
  const timeSpentRef = React.useRef<Record<string, number>>({})
  const previousRemainingRef = React.useRef<number | null>(null)
  const saveErrorToastRef = React.useRef(false)
  const lastAckSeqRef = React.useRef(0)
  const lastSavedAtRef = React.useRef<string | null>(null)
  const mirrorNoticeRef = React.useRef(false)

  const openResult = React.useCallback(
    (id: string) => {
      const route = { kind: 'result' as const, id }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-result', { attemptId: id })
    },
    [navigate],
  )

  /**
   * Prompt 7 — cross-tab session guard. The first tab that opens this
   * attempt owns the session; further tabs mirror it read-only and take
   * over only if the owner closes or crashes. Only the owner writes.
   */
  const guard = useCbtMultiTabGuard({
    attemptId,
    active: payload !== null && payload.attempt.status === 'in_progress',
    onTakeover: () => setReloadKey((value) => value + 1),
    onFinalized: () => {
      if (attemptId && !submittedRef.current) {
        submittedRef.current = true
        openResult(attemptId)
      }
    },
  })
  const isMirror = guard.isMirror
  const noteOwnerState = guard.noteOwnerState

  const applySavedAt = React.useCallback((iso: string | null) => {
    lastSavedAtRef.current = iso
    setLastSavedAt(iso)
  }, [])

  const applyAckSeq = React.useCallback((seq: number) => {
    lastAckSeqRef.current = seq
    setLastAckSeq(seq)
  }, [])

  const syncPending = React.useCallback(() => {
    setPendingSaves(
      dirtyResponsesRef.current.size + (dirtyPositionRef.current ? 1 : 0),
    )
  }, [])

  const flushSave = React.useCallback((): Promise<void> => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
      debounceRef.current = null
    }

    const run = flushPromiseRef.current
      .catch(() => {})
      .then(async () => {
        if (submittedRef.current || isMirror) return
        if (
          dirtyResponsesRef.current.size === 0 &&
          dirtyPositionRef.current === null
        ) {
          // Nothing is pending, so any previous "saving" state is complete.
          setSaveState('saved')
          return
        }

        setSaveState('saving')
        syncPending()
        let currentBody: SaveBody | null = null

        try {
          let guardCounter = 0
          while (!submittedRef.current && guardCounter < 500) {
            guardCounter += 1
            const nextResponse = dirtyResponsesRef.current.entries().next()
            if (!nextResponse.done) {
              const [questionId, response] = nextResponse.value
              dirtyResponsesRef.current.delete(questionId)
              currentBody = { response }
            } else if (dirtyPositionRef.current) {
              currentBody = { position: dirtyPositionRef.current }
              dirtyPositionRef.current = null
            } else {
              break
            }

            const saved = await api.saveExamResponse(attemptId, {
              ...currentBody,
              baseSaveSeq: lastAckSeqRef.current,
            })
            currentBody = null
            if (submittedRef.current) return
            if (saved.attempt.status !== 'in_progress') {
              submittedRef.current = true
              openResult(saved.attempt.id)
              return
            }
            // Prompt 7: surface the server's save acknowledgement.
            applySavedAt(saved.attempt.lastSavedAt)
            applyAckSeq(saved.attempt.saveSeq)
            syncPending()
            noteOwnerState({
              remainingSec: saved.attempt.remainingSec,
              currentQuestionId: currentIdRef.current,
              saveSeq: saved.attempt.saveSeq,
              lastSavedAt: saved.attempt.lastSavedAt,
            })
          }

          saveErrorToastRef.current = false
          setSaveState('saved')
          syncPending()
        } catch (error) {
          if (isStaleSaveError(error)) {
            // Another tab saved newer answers: drop our stale queue and
            // reload the authoritative state instead of overwriting it.
            dirtyResponsesRef.current.clear()
            dirtyPositionRef.current = null
            syncPending()
            setSaveState('saved')
            setReloadKey((value) => value + 1)
            toast.info(
              'This session was updated elsewhere. The latest answers were reloaded.',
            )
            return
          }
          if (currentBody?.response) {
            const questionId = currentBody.response.questionId
            if (!dirtyResponsesRef.current.has(questionId)) {
              dirtyResponsesRef.current.set(questionId, currentBody.response)
            }
          } else if (currentBody?.position && !dirtyPositionRef.current) {
            dirtyPositionRef.current = currentBody.position
          }
          setSaveState('error')
          syncPending()
          if (!saveErrorToastRef.current) {
            saveErrorToastRef.current = true
            toast.error(
              error instanceof Error
                ? `Autosave failed: ${error.message}`
                : 'Autosave failed. Select Retry save.',
            )
          }
        }
      })

    flushPromiseRef.current = run
    return run
  }, [attemptId, applyAckSeq, applySavedAt, isMirror, noteOwnerState, openResult, syncPending])

  const scheduleFlush = React.useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setSaveState('saving')
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null
      void flushSave()
    }, CBT_AUTOSAVE_DEBOUNCE_MS)
  }, [flushSave])

  const questions = payload?.paper.questions ?? []
  const sections = payload?.paper.sections ?? []

  /**
   * Prompt 6: the interface configuration frozen with the paper drives every
   * conditional in this runner — no exam-family branch exists here. Papers
   * stored before Prompt 6 resolve to permissive defaults.
   */
  const navigation = React.useMemo(
    () => navigationForPaper(payload?.paper ?? {}),
    [payload],
  )
  const questionMap = React.useMemo(
    () => new Map(questions.map((question) => [question.id, question])),
    [questions],
  )
  const questionIndex = React.useMemo(
    () => new Map(questions.map((question, index) => [question.id, index])),
    [questions],
  )

  const captureElapsed = React.useCallback(() => {
    const id = currentIdRef.current
    if (!id) return
    const elapsed = Math.max(
      0,
      Math.round((Date.now() - questionStartedAtRef.current) / 1000),
    )
    if (elapsed > 0) {
      timeSpentRef.current[id] = (timeSpentRef.current[id] ?? 0) + elapsed
    }
    questionStartedAtRef.current = Date.now()
  }, [])

  const queueCurrentTime = React.useCallback(() => {
    const id = currentIdRef.current
    if (!id) return
    const question = questionMap.get(id)
    if (!question) return
    const live =
      (timeSpentRef.current[id] ?? 0) +
      Math.max(
        0,
        Math.round((Date.now() - questionStartedAtRef.current) / 1000),
      )
    dirtyResponsesRef.current.set(
      id,
      responsePatchFor(question, responsesRef.current[id] ?? null, live),
    )
  }, [questionMap])

  const mirrorNotice = React.useCallback(() => {
    if (!mirrorNoticeRef.current) {
      mirrorNoticeRef.current = true
      toast.info(
        'This examination is open in another tab. This tab is view-only until that tab closes.',
      )
    }
  }, [])

  const applyPatch = React.useCallback(
    (question: CbtSanitizedQuestion, patch: LocalAnswerPatch) => {
      if (isMirror) {
        mirrorNotice()
        return
      }
      if (submitting || finalizingRef.current || submittedRef.current) return
      const existing = responsesRef.current[question.id] ?? {
        questionId: question.id,
      }
      const next: CbtResponse = {
        ...existing,
        ...patch,
        questionId: question.id,
        visited: true,
      }
      const nextResponses = { ...responsesRef.current, [question.id]: next }
      responsesRef.current = nextResponses
      setResponses(nextResponses)

      const live =
        (timeSpentRef.current[question.id] ?? 0) +
        Math.max(
          0,
          Math.round((Date.now() - questionStartedAtRef.current) / 1000),
        )
      dirtyResponsesRef.current.set(
        question.id,
        responsePatchFor(question, next, live),
      )
      syncPending()
      scheduleFlush()
    },
    [isMirror, mirrorNotice, scheduleFlush, submitting, syncPending],
  )

  const finalize = React.useCallback(
    async (reason: 'manual' | 'timer_expired') => {
      if (!attemptId || submittedRef.current || finalizingRef.current) return
      if (isMirror) return
      finalizingRef.current = true
      setSubmitting(true)
      setSubmitError(null)
      setExpiredError(null)
      try {
        queueCurrentTime()
        await flushSave()
        if (submittedRef.current) return
        await api.submitExam(attemptId, {
          reason,
          responses: responsesForSubmit(questions, responsesRef.current),
        })
        submittedRef.current = true
        // Tell any mirroring tab the attempt is over before leaving.
        noteOwnerState({
          remainingSec: 0,
          currentQuestionId: currentIdRef.current,
          saveSeq: lastAckSeqRef.current,
          lastSavedAt: lastSavedAtRef.current,
          status: 'submitted',
        })
        openResult(attemptId)
      } catch (error) {
        finalizingRef.current = false
        setSubmitting(false)
        setSaveState('error')
        const message =
          error instanceof Error
            ? error.message
            : 'The examination could not be submitted.'
        if (reason === 'timer_expired') {
          setExpiredOpen(true)
          setExpiredError(message)
        } else {
          setSubmitError(message)
          toast.error(message)
        }
      }
    },
    [attemptId, flushSave, isMirror, noteOwnerState, openResult, queueCurrentTime, questions],
  )

  /**
   * The client countdown is only an anchor. Before treating local zero as
   * authoritative, flush pending work and ask the server. A heartbeat also
   * finalizes an actually expired attempt, so this covers the auto-submit path.
   */
  const confirmExpiry = React.useCallback(async () => {
    if (!attemptId || submittedRef.current || finalizingRef.current) return
    if (isMirror) return
    setExpiredOpen(true)
    setExpiredError(null)
    try {
      queueCurrentTime()
      await flushSave()
      if (submittedRef.current) return

      const heartbeat = await api.examHeartbeat(attemptId)
      if (heartbeat.status !== 'in_progress') {
        submittedRef.current = true
        openResult(attemptId)
        return
      }
      if (heartbeat.remainingSec > 0) {
        setExpired(false)
        setExpiredOpen(false)
        setDeadline(Date.now() + heartbeat.remainingSec * 1000)
        setRemaining(heartbeat.remainingSec)
        toast.info('The server clock was resynchronised. The examination continues.')
        return
      }
      void finalize('timer_expired')
    } catch (error) {
      setExpiredOpen(true)
      setExpiredError(
        error instanceof Error
          ? error.message
          : 'The examination could not be submitted automatically.',
      )
    }
  }, [attemptId, finalize, flushSave, isMirror, openResult, queueCurrentTime])

  const goToQuestion = React.useCallback(
    (questionId: string) => {
      if (isMirror) {
        mirrorNotice()
        setPaletteOpen(false)
        return
      }
      if (submitting || finalizingRef.current || submittedRef.current) return
      const question = questionMap.get(questionId)
      if (!question) return
      if (currentIdRef.current === questionId) {
        setPaletteOpen(false)
        return
      }

      // Navigation gating per the frozen interface configuration. The same
      // decision is enforced server-side in saveAttempt (409
      // NAVIGATION_RESTRICTED); the client gate keeps the interface honest.
      const fromQuestion = currentIdRef.current
        ? questionMap.get(currentIdRef.current) ?? null
        : null
      if (fromQuestion) {
        const decision = canNavigateToQuestion(
          navigation,
          sections,
          fromQuestion,
          question,
        )
        if (!decision.allowed) {
          toast.info(NAVIGATION_DENIAL_MESSAGES[decision.denial ?? ''])
          setPaletteOpen(false)
          return
        }
      }

      const previousId = currentIdRef.current
      captureElapsed()
      if (previousId && previousId !== questionId) {
        const previous = questionMap.get(previousId)
        const previousTime = timeSpentRef.current[previousId] ?? 0
        if (previous && previousTime > 0) {
          // Persist time spent on the question being left. Without this, only
          // answers saved while on the question would carry a time value.
          dirtyResponsesRef.current.set(
            previousId,
            responsePatchFor(
              previous,
              responsesRef.current[previousId] ?? null,
              previousTime,
            ),
          )
        }
      }
      currentIdRef.current = questionId
      setCurrentQuestionId(questionId)
      questionStartedAtRef.current = Date.now()

      const existing = responsesRef.current[questionId]
      if (existing?.visited !== true) {
        const next: CbtResponse = {
          ...(existing ?? { questionId }),
          questionId,
          visited: true,
        }
        const nextResponses = { ...responsesRef.current, [questionId]: next }
        responsesRef.current = nextResponses
        setResponses(nextResponses)
        dirtyResponsesRef.current.set(
          questionId,
          responsePatchFor(question, next, timeSpentRef.current[questionId] ?? 0),
        )
      }

      dirtyPositionRef.current = {
        currentSectionId: question.sectionId,
        currentQuestionId: questionId,
      }
      syncPending()
      void flushSave()
      setPaletteOpen(false)
      // Prompt 22: announce the new position to screen-reader users.
      setAnnouncement(
        `Question ${question.number} of ${questions.length}. ${statusLabel(
          questionStatus(question, responsesRef.current[question.id] ?? null),
        )}.`,
      )
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' })
      }
    },
    [
      captureElapsed,
      flushSave,
      isMirror,
      mirrorNotice,
      navigation,
      questionMap,
      questions,
      sections,
      submitting,
      syncPending,
    ],
  )

  // --- Prompt 22: keyboard navigation ---------------------------------------
  // The window listener is attached once; a context ref refreshed after every
  // render feeds it the live interface state (the countdown re-renders twice a
  // second, and re-attaching the listener on each tick would be wasteful).
  const shortcutCtxRef = React.useRef<CbtShortcutContext | null>(null)
  const shortcutDispatchRef = React.useRef<
    ((shortcut: CbtShortcut) => void) | null
  >(null)

  React.useEffect(() => {
    const question = currentQuestionId
      ? questionMap.get(currentQuestionId) ?? null
      : null
    const index = currentQuestionId
      ? questionIndex.get(currentQuestionId) ?? 0
      : 0
    const response = question ? responses[question.id] ?? null : null
    const answerLocked =
      question !== null &&
      !navigation.allowAnswerChange &&
      responseHasAnswer(response)

    shortcutCtxRef.current = {
      optionCount: question?.options.length ?? 0,
      responseType: question?.responseType ?? 'single',
      canPrevious:
        question !== null &&
        navigation.allowBackwardNavigation &&
        index > 0 &&
        !submitting &&
        !isMirror,
      canNext:
        question !== null &&
        index < questions.length - 1 &&
        !submitting &&
        !isMirror,
      allowReviewMarking: navigation.allowReviewMarking,
      canAnswer:
        question !== null &&
        payload?.attempt.status === 'in_progress' &&
        !submitting &&
        !answerLocked &&
        !isMirror,
      modalOpen:
        paletteOpen ||
        calculatorOpen ||
        instructionsOpen ||
        submitOpen ||
        expiredOpen ||
        shortcutsOpen,
    }

    shortcutDispatchRef.current = (shortcut) => {
      if (shortcut.action === 'shortcuts-help') {
        setShortcutsOpen(true)
        return
      }
      if (!question) return
      switch (shortcut.action) {
        case 'previous': {
          const previous = questions[index - 1]
          if (previous) goToQuestion(previous.id)
          return
        }
        case 'next': {
          const next = questions[index + 1]
          if (next) goToQuestion(next.id)
          return
        }
        case 'save-next': {
          if (submitting || isMirror) return
          queueCurrentTime()
          void flushSave()
          const next = questions[index + 1]
          if (next) goToQuestion(next.id)
          else setAnnouncement('Answer saved. You are on the last question.')
          return
        }
        case 'mark-toggle': {
          applyPatch(question, {
            markedForReview: !(response?.markedForReview === true),
          })
          setAnnouncement(
            response?.markedForReview === true
              ? 'Removed the review mark.'
              : 'Marked for review.',
          )
          return
        }
        case 'clear-response': {
          applyPatch(question, {
            selectedOptionId: null,
            selectedOptionIds: null,
            numericValue: null,
          })
          setAnnouncement('Response cleared.')
          return
        }
        case 'select-option': {
          const option = question.options[shortcut.optionIndex ?? -1]
          if (!option) return
          if (question.responseType === 'multiple') {
            const set = new Set(response?.selectedOptionIds ?? [])
            if (set.has(option.id)) set.delete(option.id)
            else set.add(option.id)
            applyPatch(question, {
              selectedOptionIds: Array.from(set).sort(),
            })
            setAnnouncement(
              `Option ${option.label} ${
                set.has(option.id) ? 'selected' : 'deselected'
              }.`,
            )
          } else {
            applyPatch(question, { selectedOptionId: option.id })
            setAnnouncement(`Option ${option.label} selected.`)
          }
          return
        }
      }
    }
  })

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const context = shortcutCtxRef.current
      if (!context) return
      const shortcut = resolveCbtShortcut(event, context)
      if (!shortcut) return
      event.preventDefault()
      shortcutDispatchRef.current?.(shortcut)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Initial attempt load and resume.
  React.useEffect(() => {
    if (!attemptId) {
      setLoadError('No examination attempt was selected.')
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setLoadError(null)

    api
      .examAttempt(attemptId)
      .then((loaded) => {
        if (cancelled) return
        if (loaded.attempt.status !== 'in_progress') {
          submittedRef.current = true
          openResult(loaded.attempt.id)
          return
        }

        setPayload(loaded)
        const initialResponses = loaded.attempt.responses ?? {}
        responsesRef.current = initialResponses
        setResponses(initialResponses)
        for (const [questionId, response] of Object.entries(initialResponses)) {
          if (response.timeSpentSec && response.timeSpentSec > 0) {
            timeSpentRef.current[questionId] = response.timeSpentSec
          }
        }

        const savedId = loaded.attempt.currentQuestionId
        const firstId =
          savedId && loaded.paper.questions.some((question) => question.id === savedId)
            ? savedId
            : loaded.paper.questions[0]?.id ?? null
        currentIdRef.current = firstId
        setCurrentQuestionId(firstId)
        questionStartedAtRef.current = Date.now()
        previousRemainingRef.current = null
        setDeadline(Date.now() + loaded.attempt.remainingSec * 1000)
        setRemaining(loaded.attempt.remainingSec)
        applySavedAt(loaded.attempt.lastSavedAt)
        applyAckSeq(loaded.attempt.saveSeq)
        setPendingSaves(0)
        setSaveState('saved')
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoadError(
          error instanceof Error
            ? error.message
            : 'The examination session could not be loaded.',
        )
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [attemptId, openResult, reloadKey])

  // Keep the route in the hash and local storage so refresh resumes this attempt.
  React.useEffect(() => {
    if (!payload) return
    const route = {
      kind: 'runner' as const,
      id: payload.attempt.id,
      profileCode: payload.attempt.profileCode,
    }
    writeExamHash(route)
    storeCbtRoute(route)
  }, [payload])

  // Local countdown display, anchored to the server-provided remaining time.
  React.useEffect(() => {
    if (deadline === null) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(left)
      if (left <= 0) setExpired(true)
    }
    tick()
    const interval = setInterval(tick, 500)
    return () => clearInterval(interval)
  }, [deadline])

  // A mirroring tab follows the owner's clock, position and save
  // acknowledgements instead of its own session logic (Prompt 7).
  React.useEffect(() => {
    if (!isMirror) return
    const mirrored = guard.mirror
    if (!mirrored) return
    if (mirrored.submitted) {
      if (!submittedRef.current) {
        submittedRef.current = true
        openResult(attemptId)
      }
      return
    }
    setDeadline(mirrored.deadlineAt)
    setRemaining(Math.max(0, Math.ceil((mirrored.deadlineAt - Date.now()) / 1000)))
    applySavedAt(mirrored.lastSavedAt ?? null)
    applyAckSeq(mirrored.saveSeq)
    const mirroredId = mirrored.currentQuestionId
    if (
      mirroredId &&
      questionMap.has(mirroredId) &&
      currentIdRef.current !== mirroredId
    ) {
      currentIdRef.current = mirroredId
      setCurrentQuestionId(mirroredId)
      questionStartedAtRef.current = Date.now()
    }
  }, [isMirror, guard.mirror, attemptId, applyAckSeq, applySavedAt, openResult, questionMap])

  // Mirrors poll the server read-only so responses and counts stay honest
  // even if broadcasts are missed (e.g. no BroadcastChannel support).
  React.useEffect(() => {
    if (!isMirror || loading || !attemptId) return
    let cancelled = false
    const refresh = () => {
      api
        .examAttempt(attemptId)
        .then((loaded) => {
          if (cancelled || submittedRef.current) return
          if (loaded.attempt.status !== 'in_progress') {
            submittedRef.current = true
            openResult(loaded.attempt.id)
            return
          }
          setPayload(loaded)
          responsesRef.current = loaded.attempt.responses ?? {}
          setResponses(loaded.attempt.responses ?? {})
          applySavedAt(loaded.attempt.lastSavedAt)
          applyAckSeq(loaded.attempt.saveSeq)
        })
        .catch(() => {
          // The lease broadcasts keep the display alive; the next poll retries.
        })
    }
    refresh()
    const interval = setInterval(refresh, CBT_MIRROR_POLL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [isMirror, loading, attemptId, applyAckSeq, applySavedAt, openResult])

  // Threshold warnings based on crossing a configured boundary.
  React.useEffect(() => {
    const previous = previousRemainingRef.current
    previousRemainingRef.current = remaining
    if (previous === null || expired) return

    const crossed = CBT_TIME_WARNINGS_SEC.filter(
      (threshold) => previous > threshold && remaining <= threshold,
    )
    if (crossed.length === 0) return
    if (remaining <= 60) toast.warning('1 minute remaining.')
    else if (remaining <= 300) toast.warning('5 minutes remaining.')
    else toast.warning('15 minutes remaining.')
  }, [remaining, expired])

  const sendHeartbeat = React.useCallback(async () => {
    if (
      !attemptId ||
      isMirror ||
      submittedRef.current ||
      finalizingRef.current ||
      heartbeatInFlightRef.current
    ) {
      return
    }
    heartbeatInFlightRef.current = true
    try {
      const heartbeat = await api.examHeartbeat(attemptId)
      if (submittedRef.current) return
      if (heartbeat.status !== 'in_progress') {
        submittedRef.current = true
        openResult(attemptId)
        return
      }
      setDeadline(Date.now() + heartbeat.remainingSec * 1000)
      setRemaining(heartbeat.remainingSec)
      if (heartbeat.remainingSec <= 0) setExpired(true)
      // Refresh the session lease so a mirroring tab knows we are alive.
      noteOwnerState({
        remainingSec: heartbeat.remainingSec,
        currentQuestionId: currentIdRef.current,
        saveSeq: lastAckSeqRef.current,
        lastSavedAt: lastSavedAtRef.current,
      })
    } catch {
      // The local countdown remains valid; the next heartbeat resynchronises it.
    } finally {
      heartbeatInFlightRef.current = false
    }
  }, [attemptId, isMirror, noteOwnerState, openResult])

  React.useEffect(() => {
    if (!payload || loading || isMirror) return
    const interval = setInterval(() => {
      void sendHeartbeat()
    }, CBT_HEARTBEAT_INTERVAL_MS)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void sendHeartbeat()
      } else {
        queueCurrentTime()
        void flushSave()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [payload, loading, sendHeartbeat, flushSave, queueCurrentTime])

  // Automatic submission at expiry, confirmed against the server clock.
  // A mirroring tab never finalizes: the owner (or the server sweep) does.
  React.useEffect(() => {
    if (!expired || !payload || submittedRef.current || isMirror) return
    void confirmExpiry()
  }, [expired, payload, isMirror, confirmExpiry])

  // Warn before closing or refreshing during a live attempt (owner tab only).
  React.useEffect(() => {
    if (!payload || isMirror) return
    const handler = (event: BeforeUnloadEvent) => {
      if (submittedRef.current) return
      event.preventDefault()
      event.returnValue =
        'The examination is still in progress. Are you sure you want to leave?'
      return event.returnValue
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [payload, isMirror])

  const counts = React.useMemo(
    () => computeAttemptCounts(questions, responses),
    [questions, responses],
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-[480px] w-full" />
        </div>
      </div>
    )
  }

  if (loadError || !payload) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-2xl border border-slate-300 bg-white p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Examination session unavailable
              </h1>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {loadError ?? 'The examination session could not be loaded.'}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => setReloadKey((value) => value + 1)}
              className="gap-1.5 rounded-none bg-slate-900 text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(readCbtOrigin())}
              className="gap-1.5 rounded-none"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {cbtOriginLabel(readCbtOrigin())}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const currentQuestion = currentQuestionId
    ? questionMap.get(currentQuestionId) ?? null
    : null

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-2xl border border-slate-300 bg-white p-6">
          <h1 className="text-lg font-semibold text-slate-900">
            No questions in this examination
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            The delivered paper does not contain any questions.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(readCbtOrigin())}
            className="mt-4 rounded-none"
          >
            Back to {cbtOriginLabel(readCbtOrigin())}
          </Button>
        </div>
      </div>
    )
  }

  const currentIndex = questionIndex.get(currentQuestion.id) ?? 0
  const sectionQuestions = questions.filter(
    (question) => question.sectionId === currentQuestion.sectionId,
  )
  const currentSectionIndex =
    sectionQuestions.findIndex((question) => question.id === currentQuestion.id) + 1
  const currentSection = sections.find(
    (section) => section.id === currentQuestion.sectionId,
  )
  const currentStatus = questionStatus(
    currentQuestion,
    responses[currentQuestion.id],
  )
  const isMarked = responses[currentQuestion.id]?.markedForReview === true
  const totalAnswered = counts.answered + counts.answeredMarked
  const unansweredTotal = counts.total - totalAnswered
  const critical = remaining > 0 && remaining <= CBT_CRITICAL_TIME_SEC

  // --- Configuration-driven interface state (Prompt 6) ---------------------
  // Answered questions cannot be edited when the configuration locks
  // answers (the server rejects genuine changes with 409 too).
  const answerLocked =
    !navigation.allowAnswerChange && responseHasAnswer(responses[currentQuestion.id])

  // Palette restriction: without backward navigation, earlier questions are
  // shown but cannot be re-entered — the official forward-only behaviour.
  // (Plain computation: this render block sits after early returns, so no
  // hooks are allowed here.)
  let disabledQuestionIds: ReadonlySet<string> | undefined
  if (!navigation.allowBackwardNavigation) {
    disabledQuestionIds = new Set(
      questions
        .filter((question) => question.number < currentQuestion.number)
        .map((question) => question.id),
    )
  }

  // Sequential section locking: sections already left cannot be re-entered.
  let lockedSectionIds: ReadonlySet<string> | undefined
  if (navigation.sectionLocking === 'sequential') {
    const currentOrder =
      sections.find((section) => section.id === currentQuestion.sectionId)?.order ?? 0
    lockedSectionIds = new Set(
      sections
        .filter((section) => section.order < currentOrder)
        .map((section) => section.id),
    )
  }

  // Without section switching, the palette only lists the current section.
  const paletteSections = navigation.allowSectionSwitching
    ? sections
    : sections.filter((section) => section.id === currentQuestion.sectionId)
  const paletteQuestions = navigation.allowSectionSwitching
    ? questions
    : questions.filter((question) => question.sectionId === currentQuestion.sectionId)
  const paletteCounts = navigation.allowSectionSwitching
    ? counts
    : computeAttemptCounts(paletteQuestions, responses)

  const fontScale = fontScaleFor(display.settings)
  const accommodationSec = payload.attempt.accommodation?.compensatorySec ?? 0

  // Prompt 7: per-section time chip, rendered only when the frozen
  // configuration enables it (both shipped profiles currently set false).
  const sectionTimeSec = navigation.showSectionTimer
    ? sectionTimeSpentSec(
        sectionQuestions.map((question) => question.id),
        timeSpentRef.current,
        currentQuestion.id,
        Math.max(0, Math.round((Date.now() - questionStartedAtRef.current) / 1000)),
      )
    : 0

  const goPrevious = () => {
    const previous = questions[currentIndex - 1]
    if (previous) goToQuestion(previous.id)
  }
  const goNext = () => {
    const next = questions[currentIndex + 1]
    if (next) goToQuestion(next.id)
  }
  const saveAndNext = () => {
    if (submitting || isMirror) return
    queueCurrentTime()
    void flushSave()
    const next = questions[currentIndex + 1]
    if (next) goToQuestion(next.id)
    else toast.info('You are on the last question.')
  }
  const markAndNext = () => {
    if (submitting || isMirror) return
    applyPatch(currentQuestion, { markedForReview: true })
    void flushSave()
    const next = questions[currentIndex + 1]
    if (next) goToQuestion(next.id)
    else toast.info('Question marked for review. You are on the last question.')
  }
  const clearResponse = () => {
    if (submitting || isMirror) return
    applyPatch(currentQuestion, {
      selectedOptionId: null,
      selectedOptionIds: null,
      numericValue: null,
    })
    void flushSave()
  }
  const toggleMark = () => {
    if (submitting || isMirror) return
    applyPatch(currentQuestion, { markedForReview: !isMarked })
  }
  const jumpToSection = (sectionId: string) => {
    const first = questions.find((question) => question.sectionId === sectionId)
    if (first) goToQuestion(first.id)
  }

  return (
    <div
      className={cn(
        'min-h-screen text-slate-900',
        display.settings.highContrast ? 'bg-black cbt-high-contrast' : 'bg-slate-100',
      )}
    >
      {/* WCAG 2.4.1: bypass the long header button row straight to the
          question. Visually hidden until it receives keyboard focus. */}
      <a
        href="#cbt-question-area"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:bg-slate-900 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to question
      </a>
      {/* Polite announcements for screen-reader users (question moves,
          option picks, keyboard actions). */}
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {isMirror && (
        <CbtMultiTabBanner
          savedLabel={savedTimeLabel(
            guard.mirror?.lastSavedAt ?? null,
            guard.mirror?.saveSeq ?? 0,
          )}
        />
      )}
      <header className="cbt-header sticky top-0 z-40 border-b border-slate-300 bg-white">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-slate-900 text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold leading-tight text-slate-900">
                  {payload.paper.profileName}
                </div>
                <div className="truncate text-[11px] text-slate-600">
                  {payload.paper.subjectName ?? 'Computer-based examination'}
                </div>
              </div>
              <div className="hidden border-l border-slate-300 pl-3 md:block">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Candidate
                </div>
                <div className="text-[11px] font-medium text-slate-800">
                  {payload.attempt.candidate.name}
                  <span className="ml-2 font-mono text-slate-500">
                    {payload.attempt.candidate.id}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className={cn(
                  'hidden items-center gap-1.5 text-[11px] md:flex',
                  saveState === 'error' ? 'text-red-700' : 'text-slate-600',
                )}
                aria-live="polite"
              >
                {saveState === 'saving' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : saveState === 'error' ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                )}
                <span>
                  {saveState === 'saving'
                    ? `Saving…${pendingSaves > 1 ? ` · ${pendingSaves} in queue` : ''}`
                    : saveState === 'error'
                      ? 'Save failed'
                      : savedTimeLabel(
                          lastSavedAt,
                          isMirror
                            ? guard.mirror?.saveSeq ?? lastAckSeq
                            : lastAckSeq,
                        )}
                </span>
                {saveState === 'error' && (
                  <button
                    type="button"
                    onClick={() => void flushSave()}
                    className="font-semibold text-red-800 underline underline-offset-2"
                  >
                    Retry
                  </button>
                )}
              </div>

              <div
                className={cn(
                  'flex items-center gap-2 border px-2.5 py-1.5',
                  critical
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'border-slate-300 bg-slate-50 text-slate-900',
                )}
                role="timer"
                aria-label={`Time remaining ${formatClock(remaining)}`}
              >
                <Clock
                  className={cn(
                    'h-4 w-4',
                    critical ? 'text-red-700' : 'text-slate-600',
                  )}
                />
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                    Time left
                  </div>
                  <div className="font-mono text-base font-bold leading-none tabular-nums">
                    {formatClock(remaining)}
                  </div>
                </div>
              </div>

              {/* Prompt 22: official compensatory-time entitlement. This is
                  an authorized examination entitlement granted by an
                  administrator under the profile's accessibility policy —
                  distinct from the platform's cosmetic display settings, and
                  already included in the clock above. */}
              {accommodationSec > 0 && (
                <div
                  className="flex items-center gap-1.5 border border-emerald-700 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900"
                  title="Authorized compensatory time granted by an examination administrator under this exam's accessibility policy. It is an official examination entitlement — not a platform display setting — and is already included in the time remaining."
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    +{formatDuration(accommodationSec)} compensatory time
                  </span>
                  <span className="sm:hidden">+{formatClock(accommodationSec)}</span>
                </div>
              )}

              <CbtLanguageToggle
                language={language}
                onChange={setLanguage}
                available={payload.paper.language?.available ?? ['en']}
              />

              {(navigation.display.fontScaling || navigation.display.highContrast) && (
                <CbtDisplaySettingsControl
                  settings={display.settings}
                  onChange={display.update}
                  fontScaling={navigation.display.fontScaling}
                  highContrast={navigation.display.highContrast}
                />
              )}

              {(payload.paper.instructions?.length ?? 0) > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setInstructionsOpen(true)}
                  className="gap-1.5 rounded-none"
                  aria-label="View examination instructions"
                >
                  <Info className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Instructions</span>
                </Button>
              )}

              {navigation.calculator === 'virtual' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCalculatorOpen((open) => !open)}
                  aria-pressed={calculatorOpen}
                  className="gap-1.5 rounded-none"
                  title="Virtual scientific calculator"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Calculator</span>
                </Button>
              )}

              {navigation.showQuestionPalette && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPaletteOpen(true)}
                  className="gap-1.5 rounded-none lg:hidden"
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  Palette
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShortcutsOpen(true)}
                className="gap-1.5 rounded-none"
                aria-label="View keyboard shortcuts"
                title="Keyboard shortcuts (?)"
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Shortcuts</span>
              </Button>

              <Button
                size="sm"
                onClick={() => {
                  setSubmitError(null)
                  setSubmitOpen(true)
                }}
                disabled={submitting || isMirror}
                title={
                  isMirror
                    ? 'This examination is open in another tab — submit there'
                    : undefined
                }
                className="gap-1.5 rounded-none bg-slate-900 text-white hover:bg-slate-800"
              >
                <Send className="h-3.5 w-3.5" />
                Submit
              </Button>
            </div>
          </div>

          {navigation.allowSectionSwitching && (
            <div className="flex gap-0 overflow-x-auto border-t border-slate-200">
              {sections
                .filter((section) =>
                  questions.some((question) => question.sectionId === section.id),
                )
                .map((section) => {
                  const sectionCount = questions.filter(
                    (question) => question.sectionId === section.id,
                  ).length
                  const active = section.id === currentQuestion.sectionId
                  const locked =
                    navigation.sectionLocking === 'sequential' &&
                    section.order <
                      (currentSection?.order ?? section.order)
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => jumpToSection(section.id)}
                      disabled={locked}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'shrink-0 border-b-2 px-3 py-2 text-left text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1',
                        active
                          ? 'border-slate-900 text-slate-900'
                          : 'border-transparent text-slate-600 hover:border-slate-400 hover:text-slate-900',
                        locked && 'cursor-not-allowed opacity-40 hover:border-transparent',
                      )}
                    >
                      <span className="font-semibold">{section.code}</span>
                      <span className="ml-1 hidden sm:inline">{section.name}</span>
                      <span className="ml-1.5 tabular-nums text-slate-500">
                        ({sectionCount})
                      </span>
                    </button>
                  )
                })}
            </div>
          )}
        </div>
      </header>

      {critical && (
        <div
          className="border-b border-red-300 bg-red-50 px-4 py-1.5 text-center text-[11px] font-semibold text-red-800"
          role="status"
        >
          Less than {Math.max(1, Math.ceil(remaining / 60))} minute
          {Math.max(1, Math.ceil(remaining / 60)) === 1 ? '' : 's'} remaining. The
          examination will submit automatically at 00:00.
        </div>
      )}

      <div className="mx-auto grid max-w-[1600px] gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div
            id="cbt-question-area"
            tabIndex={-1}
            className="cbt-surface border border-slate-300 bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <h1 className="text-sm font-bold text-slate-900">
                  Question {currentQuestion.number}
                </h1>
                <Badge
                  variant="outline"
                  className="rounded-none border-slate-400 text-[10px] text-slate-700"
                >
                  +{currentQuestion.marks} mark
                  {currentQuestion.marks === 1 ? '' : 's'}
                </Badge>
                <Badge
                  variant="outline"
                  className="rounded-none border-slate-400 text-[10px] text-slate-700"
                >
                  {responseTypeLabel(currentQuestion.responseType)}
                </Badge>
                {currentQuestion.negativeMarking.mode === 'fraction' && (
                  <span className="text-[11px] font-medium text-red-700">
                    Incorrect: {currentQuestion.negativeMarking.label}
                  </span>
                )}
                <span className="truncate text-[11px] text-slate-500">
                  {currentSection?.name ?? currentQuestion.sectionName} · Q
                  {currentSectionIndex} of {sectionQuestions.length}
                </span>
                {navigation.showSectionTimer && (
                  <span
                    className="inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-700"
                    role="timer"
                    aria-label={`Time spent on this section ${formatClock(sectionTimeSec)}`}
                  >
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatClock(sectionTimeSec)}
                  </span>
                )}
              </div>
              {navigation.allowReviewMarking && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleMark}
                  disabled={submitting || isMirror}
                  className={cn(
                    'gap-1.5 rounded-none',
                    isMarked
                      ? 'border-violet-500 bg-violet-50 text-violet-800 hover:bg-violet-100'
                      : 'border-slate-400 text-slate-700',
                  )}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {isMarked ? 'Marked for Review' : 'Mark for Review'}
                </Button>
              )}
            </div>

            <div
              className="cbt-question-prose px-4 py-4 sm:px-5"
              style={
                fontScale !== 1
                  ? ({ zoom: fontScale } as React.CSSProperties)
                  : undefined
              }
            >
              <CbtQuestionBody question={currentQuestion} language={language} />
              <CbtAnswerOptions
                question={currentQuestion}
                value={responses[currentQuestion.id] ?? null}
                onChange={(patch) => applyPatch(currentQuestion, patch)}
                disabled={submitting || answerLocked || isMirror}
                language={language}
              />
              {answerLocked && (
                <p className="mt-3 border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                  The saved answer for this question is locked by the examination
                  configuration and cannot be changed.
                </p>
              )}
            </div>

            <div className="cbt-muted sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 bg-slate-50 px-4 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearResponse}
                  disabled={submitting || answerLocked || isMirror}
                  title={
                    isMirror
                      ? 'This examination is open in another tab'
                      : answerLocked
                        ? 'The saved answer is locked by the examination configuration'
                        : undefined
                  }
                  className="cbt-outline rounded-none border-slate-400"
                >
                  Clear Response
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {navigation.allowBackwardNavigation && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goPrevious}
                    disabled={submitting || isMirror || currentIndex === 0}
                    className="gap-1 rounded-none border-slate-400"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goNext}
                  disabled={submitting || isMirror || currentIndex >= questions.length - 1}
                  className="gap-1 rounded-none border-slate-400"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
                {navigation.allowReviewMarking && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={markAndNext}
                    disabled={submitting || isMirror}
                    className="gap-1.5 rounded-none border-violet-400 text-violet-800 hover:bg-violet-50"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Mark for Review &amp; Next
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={saveAndNext}
                  disabled={submitting || isMirror}
                  className="gap-1.5 rounded-none bg-slate-900 text-white hover:bg-slate-800"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save &amp; Next
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Question {currentIndex + 1} of {questions.length} ·{' '}
              {formatDuration(payload.attempt.durationSec)} total duration
            </span>
            <span>
              Status:{' '}
              <span className="font-medium text-slate-700">
                {statusLabel(currentStatus)}
              </span>
            </span>
          </div>
        </div>

        {navigation.showQuestionPalette ? (
          <aside className="hidden lg:block">
            <div className="cbt-surface sticky top-[118px] max-h-[calc(100vh-130px)] overflow-y-auto border border-slate-300 bg-white p-4 scrollbar-thin">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Question Palette
                </h2>
                <span className="text-[10px] tabular-nums text-slate-500">
                  {totalAnswered}/{counts.total} answered
                </span>
              </div>
              <QuestionPalette
                sections={paletteSections}
                questions={paletteQuestions}
                responses={responses}
                counts={paletteCounts}
                currentQuestionId={currentQuestion.id}
                onSelect={goToQuestion}
                disabledQuestionIds={disabledQuestionIds}
                lockedSectionIds={lockedSectionIds}
              />
            </div>
          </aside>
        ) : (
          <aside className="hidden lg:block">
            <div className="cbt-surface sticky top-[118px] max-h-[calc(100vh-130px)] overflow-y-auto border border-slate-300 bg-white p-4 scrollbar-thin">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Progress
              </h2>
              <div className="mt-3 space-y-2 text-[12px] text-slate-700">
                <p>
                  Question {currentIndex + 1} of {questions.length}
                </p>
                <p>{totalAnswered} answered · {unansweredTotal} without a saved answer</p>
                {counts.marked + counts.answeredMarked > 0 && (
                  <p>{counts.marked + counts.answeredMarked} marked for review</p>
                )}
              </div>
              <p className="mt-4 border-t border-slate-200 pt-3 text-[11px] leading-5 text-slate-500">
                This examination does not provide a question palette. Move
                through the paper with Next, Save &amp; Next
                {navigation.allowReviewMarking ? ' and Mark for Review & Next' : ''}.
              </p>
            </div>
          </aside>
        )}
      </div>

      {navigation.calculator === 'virtual' && (
        <CbtCalculator open={calculatorOpen} onClose={() => setCalculatorOpen(false)} />
      )}

      <Sheet open={instructionsOpen} onOpenChange={setInstructionsOpen}>
        <SheetContent
          side="right"
          animated={false}
          className="w-[92vw] overflow-y-auto bg-white p-0 text-slate-900 sm:max-w-md"
        >
          <SheetHeader className="border-b border-slate-300 p-4">
            <SheetTitle className="text-sm uppercase tracking-wider text-slate-700">
              Examination Instructions
            </SheetTitle>
          </SheetHeader>
          <div className="p-4">
            <ul className="space-y-2.5">
              {(payload.paper.instructions ?? []).map((instruction, index) => (
                <li
                  key={index}
                  className="flex gap-2 text-[13px] leading-6 text-slate-800"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-slate-400" aria-hidden="true" />
                  <span>{instruction}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-slate-200 pt-3 text-[11px] leading-5 text-slate-500">
              These are the instructions of this examination profile. The
              server-set clock remains authoritative at all times. Every
              action is also available from the keyboard — press{' '}
              <kbd className="border border-slate-300 bg-slate-50 px-1 font-mono text-[10px] font-bold">?</kbd>{' '}
              for the shortcut reference.
            </p>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={paletteOpen} onOpenChange={setPaletteOpen}>
        <SheetContent
          side="right"
          animated={false}
          className="w-[92vw] overflow-y-auto bg-white p-0 text-slate-900 sm:max-w-md"
        >
          <SheetHeader className="border-b border-slate-300 p-4">
            <SheetTitle className="text-sm uppercase tracking-wider text-slate-700">
              Question Palette
            </SheetTitle>
          </SheetHeader>
          <div className="p-4">
            <QuestionPalette
              sections={paletteSections}
              questions={paletteQuestions}
              responses={responses}
              counts={paletteCounts}
              currentQuestionId={currentQuestion.id}
              onSelect={goToQuestion}
              disabledQuestionIds={disabledQuestionIds}
              lockedSectionIds={lockedSectionIds}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Prompt 22: keyboard shortcut reference (?). */}
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent
          animated={false}
          className="max-w-md rounded-none border-slate-300 bg-white text-slate-900"
        >
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription className="text-slate-600">
              Every action also has a button — the keys are only an
              accelerator. Shortcuts pause while a dialog, the palette or the
              calculator is open, and keys typed into the numerical answer box
              are never intercepted.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-[50vh] space-y-2.5 overflow-y-auto">
            {CBT_SHORTCUT_HELP.map((entry) => (
              <li
                key={entry.action}
                className="flex items-start gap-3 text-[13px] leading-6"
              >
                <span className="flex shrink-0 gap-1">
                  {entry.keys.map((keycap) => (
                    <kbd
                      key={keycap}
                      className="min-w-6 border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-slate-800"
                    >
                      {keycap}
                    </kbd>
                  ))}
                </span>
                <span className="min-w-0">
                  <span className="font-semibold">{entry.action}.</span>{' '}
                  <span className="text-slate-600">{entry.description}</span>
                </span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog
        open={submitOpen}
        onOpenChange={(open) => {
          if (!submitting) setSubmitOpen(open)
        }}
      >
        <DialogContent
          animated={false}
          className="max-w-lg rounded-none border-slate-300 bg-white text-slate-900"
        >
          <DialogHeader>
            <DialogTitle>Submit examination?</DialogTitle>
            <DialogDescription className="text-slate-600">
              Review the attempt summary before final submission. Answers cannot
              be changed after submission.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <SummaryCell label="Total questions" value={counts.total} />
            <SummaryCell label="Answered" value={totalAnswered} />
            <SummaryCell label="Unanswered" value={unansweredTotal} />
            <SummaryCell label="Marked for review" value={counts.marked} />
            <SummaryCell
              label="Answered & marked"
              value={counts.answeredMarked}
            />
            <SummaryCell label="Not visited" value={counts.notVisited} />
          </div>

          <div className="border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
            {unansweredTotal > 0
              ? unansweredTotal === 1
                ? '1 question has no saved answer. It will be treated as unanswered. '
                : `${unansweredTotal} questions have no saved answer. They will be treated as unanswered. `
              : 'Every question has a saved answer. '}
            Once submitted, this attempt is final.
          </div>

          {submitError && (
            <div
              role="alert"
              className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              {submitError}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSubmitOpen(false)}
              disabled={submitting}
              className="rounded-none"
            >
              Return to examination
            </Button>
            <Button
              onClick={() => void finalize('manual')}
              disabled={submitting}
              className="gap-1.5 rounded-none bg-slate-900 text-white hover:bg-slate-800"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Submitting…
                </>
              ) : (
                'Confirm submission'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={expiredOpen} onOpenChange={() => {}}>
        <DialogContent
          showCloseButton={false}
          animated={false}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          className="max-w-md rounded-none border-slate-300 bg-white text-slate-900"
        >
          <DialogHeader>
            <DialogTitle>Time expired</DialogTitle>
            <DialogDescription className="text-slate-600">
              {navigation.autoSubmitOnExpiry
                ? 'The examination timer has reached zero. Your saved responses are being submitted now.'
                : 'The examination timer has reached zero. Answers can no longer be changed — confirm the final submission of your saved responses.'}
            </DialogDescription>
          </DialogHeader>
          {expiredError ? (
            <div className="space-y-3">
              <div
                role="alert"
                className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                {expiredError}
              </div>
              <Button
                onClick={() => void finalize('timer_expired')}
                disabled={submitting}
                className="w-full rounded-none bg-slate-900 text-white hover:bg-slate-800"
              >
                Retry submission
              </Button>
            </div>
          ) : navigation.autoSubmitOnExpiry ? (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting your responses…
            </div>
          ) : (
            <Button
              onClick={() => void finalize('timer_expired')}
              disabled={submitting}
              className="w-full rounded-none bg-slate-900 text-white hover:bg-slate-800"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Submitting…
                </>
              ) : (
                'Submit final responses'
              )}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SummaryCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-slate-300 bg-slate-50 px-2.5 py-2">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
        {value}
      </div>
    </div>
  )
}

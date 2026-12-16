'use client'

/**
 * Adaptive practice view (Prompt 25 — AI-assisted intelligent practice).
 *
 * Two modes in one screen:
 *   - insights: weak topics, diagnosed conceptual gaps, spaced-revision
 *     schedule, practice trend, topic proficiency and the engine's
 *     recommended next session;
 *   - runner: a block-adaptive question walk with immediate formative
 *     feedback, difficulty re-targeting between blocks, optional
 *     clearly-labelled AI-assisted explanations (flaggable for human
 *     review) and a closing summary that updates the spaced schedule.
 *
 * Practice never touches official examination scoring or results — the
 * safeguards line is displayed on screen, not just buried in docs.
 */

import * as React from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Brain,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flag,
  Gauge,
  Lightbulb,
  ListChecks,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type {
  AdaptiveAiExplanation,
  AdaptiveAnswerFeedback,
  AdaptiveInsightsResponse,
  AdaptivePracticeItem,
  AdaptivePracticeSessionState,
  AdaptiveSessionFocus,
  AdaptiveSessionSummary,
} from '@/lib/cbt/types'

type Busy = null | 'start' | 'answer' | 'next' | 'finish'

function difficultyBadgeClass(difficulty: string): string {
  if (difficulty === 'easy') return 'border-emerald-300 bg-emerald-50 text-emerald-800'
  if (difficulty === 'hard') return 'border-rose-300 bg-rose-50 text-rose-800'
  return 'border-amber-300 bg-amber-50 text-amber-800'
}

function levelBadgeClass(level: string | null): string {
  if (level === 'strong') return 'border-emerald-300 bg-emerald-50 text-emerald-800'
  if (level === 'proficient') return 'border-teal-300 bg-teal-50 text-teal-800'
  if (level === 'developing') return 'border-amber-300 bg-amber-50 text-amber-800'
  return 'border-rose-300 bg-rose-50 text-rose-800'
}

function gapLabel(kind: string): string {
  switch (kind) {
    case 'low-accuracy':
      return 'Concept gap'
    case 'slow-unstable':
      return 'Slow recall'
    case 'misconception':
      return 'Misconception'
    case 'unattempted':
      return 'Left unanswered'
    case 'stale':
      return 'Revision overdue'
    default:
      return kind
  }
}

function formatMinutes(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`
  return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`
}

export function AdaptivePracticeView() {
  const navigate = useAppStore((state) => state.navigate)
  const [insights, setInsights] = React.useState<AdaptiveInsightsResponse | null>(null)
  const [loadState, setLoadState] = React.useState<'loading' | 'ready' | 'failed'>('loading')
  const [session, setSession] = React.useState<AdaptivePracticeSessionState | null>(null)
  const [activeItem, setActiveItem] = React.useState<AdaptivePracticeItem | null>(null)
  const [feedback, setFeedback] = React.useState<AdaptiveAnswerFeedback | null>(null)
  const [summary, setSummary] = React.useState<AdaptiveSessionSummary | null>(null)
  const [busy, setBusy] = React.useState<Busy>(null)
  const [selectedOption, setSelectedOption] = React.useState<string | null>(null)
  const [selectedOptions, setSelectedOptions] = React.useState<string[]>([])
  const [numericValue, setNumericValue] = React.useState('')
  const [questionStart, setQuestionStart] = React.useState<number>(Date.now())
  const [aiExplanation, setAiExplanation] = React.useState<AdaptiveAiExplanation | null>(null)
  const [aiLoading, setAiLoading] = React.useState(false)
  const [aiNotice, setAiNotice] = React.useState<string | null>(null)

  const loadInsights = React.useCallback(() => {
    // Promise chaining (not async/await) so setState is never reached synchronously
    // from the mount effect — satisfies react-hooks/set-state-in-effect.
    api
      .adaptiveInsights()
      .then((data) => {
        setInsights(data)
        setLoadState('ready')
      })
      .catch(() => {
        setLoadState('failed')
      })
  }, [])

  React.useEffect(() => {
    void loadInsights()
  }, [loadInsights])

  const resetDraft = React.useCallback(() => {
    setSelectedOption(null)
    setSelectedOptions([])
    setNumericValue('')
    setFeedback(null)
    setAiExplanation(null)
    setAiNotice(null)
    setQuestionStart(Date.now())
  }, [])

  const startSession = React.useCallback(
    async (focus: AdaptiveSessionFocus) => {
      setBusy('start')
      try {
        const result = await api.startAdaptivePractice({ focus, size: 10 })
        setSession(result.session)
        setSummary(null)
        setActiveItem(result.session.items[0] ?? null)
        resetDraft()
      } catch (error) {
        toast.error((error as { message?: string }).message ?? 'Could not start the session')
      } finally {
        setBusy(null)
      }
    },
    [resetDraft],
  )

  const draftIsEmpty =
    activeItem == null
      ? true
      : activeItem.responseType === 'single'
        ? selectedOption == null
        : activeItem.responseType === 'multiple'
          ? selectedOptions.length === 0
          : numericValue.trim() === ''

  const submitAnswer = React.useCallback(async () => {
    if (!session || !activeItem || draftIsEmpty) return
    setBusy('answer')
    try {
      const response =
        activeItem.responseType === 'single'
          ? { selectedOptionId: selectedOption ?? undefined }
          : activeItem.responseType === 'multiple'
            ? { selectedOptionIds: selectedOptions }
            : { numericValue: numericValue.trim() }
      const result = await api.answerAdaptivePractice(session.sessionId, {
        questionId: activeItem.questionId,
        response,
        timeSpentSec: Math.max(1, Math.round((Date.now() - questionStart) / 1000)),
      })
      setSession(result.session)
      setFeedback(result.feedback)
    } catch (error) {
      toast.error((error as { message?: string }).message ?? 'Could not save the answer')
    } finally {
      setBusy(null)
    }
  }, [session, activeItem, draftIsEmpty, selectedOption, selectedOptions, numericValue, questionStart])

  const nextQuestion = React.useCallback(() => {
    if (!session) return
    const next = session.items[0] ?? null
    setActiveItem(next)
    resetDraft()
  }, [session, resetDraft])

  const serveNext = React.useCallback(async () => {
    if (!session) return
    setBusy('next')
    try {
      const result = await api.nextAdaptiveBlock(session.sessionId)
      setSession(result.session)
      setActiveItem(result.session.items[0] ?? null)
      resetDraft()
    } catch (error) {
      toast.error((error as { message?: string }).message ?? 'Could not serve the next block')
    } finally {
      setBusy(null)
    }
  }, [session, resetDraft])

  const finishSession = React.useCallback(
    async (abandon: boolean) => {
      if (!session) return
      setBusy('finish')
      try {
        const result = await api.finishAdaptivePractice(session.sessionId, abandon)
        setSession(result.session)
        setSummary(result.summary)
        setActiveItem(null)
        setFeedback(null)
        void loadInsights()
      } catch (error) {
        toast.error((error as { message?: string }).message ?? 'Could not finish the session')
      } finally {
        setBusy(null)
      }
    },
    [session, loadInsights],
  )

  const loadAiExplanation = React.useCallback(async () => {
    if (!activeItem) return
    setAiLoading(true)
    setAiNotice(null)
    try {
      const result = await api.aiExplanation(activeItem.questionId)
      setAiExplanation(result.explanation)
    } catch (error) {
      setAiExplanation(null)
      setAiNotice((error as { message?: string }).message ?? 'Explanation unavailable')
    } finally {
      setAiLoading(false)
    }
  }, [activeItem])

  const flagCurrentExplanation = React.useCallback(async () => {
    if (!activeItem) return
    setAiLoading(true)
    try {
      await api.flagAiExplanation(activeItem.questionId, 'Flagged from the practice runner')
      setAiExplanation(null)
      setAiNotice('Flagged for human review — this explanation is withheld until an editor verifies it.')
      toast.success('Flagged for human review')
    } catch (error) {
      toast.error((error as { message?: string }).message ?? 'Could not flag the explanation')
    } finally {
      setAiLoading(false)
    }
  }, [activeItem])

  const backToInsights = React.useCallback(() => {
    setSession(null)
    setActiveItem(null)
    setFeedback(null)
    setSummary(null)
    resetDraft()
    void loadInsights()
  }, [loadInsights, resetDraft])

  // ----- Runner mode ---------------------------------------------------------

  if (session && session.status === 'active') {
    const currentBlock = session.currentBlock
    const answeredAllServed = session.items.length === 0 && activeItem == null
    const hasUnservedBlocks = session.blocks.some((block) => !block.served)
    const showItem = activeItem != null && feedback == null

    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" size="sm" onClick={backToInsights} disabled={busy != null}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Exit
          </Button>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Brain className="h-4 w-4 text-primary" />
            Smart practice
            {currentBlock && (
              <>
                <span>·</span>
                <Badge
                  variant="outline"
                  className={cn('font-normal', difficultyBadgeClass(currentBlock.difficulty))}
                >
                  Block {currentBlock.index + 1} · {currentBlock.difficulty}
                </Badge>
              </>
            )}
          </div>
          <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
            <span>
              {session.answeredCount}/{session.itemCount} answered
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-muted-foreground"
              onClick={() => finishSession(true)}
              disabled={busy != null}
            >
              Abandon
            </Button>
          </div>
        </div>

        <Progress
          value={session.itemCount > 0 ? (session.answeredCount / session.itemCount) * 100 : 0}
          className="h-1.5"
        />

        {showItem && activeItem ? (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={cn('font-normal', difficultyBadgeClass(activeItem.difficulty))}>
                  {activeItem.difficulty}
                </Badge>
                <Badge variant="secondary" className="font-normal">
                  {activeItem.responseType === 'multiple'
                    ? 'Multiple correct (MSQ)'
                    : activeItem.responseType === 'numeric'
                      ? 'Numeric answer (NAT)'
                      : 'Single correct (MCQ)'}
                </Badge>
                <Badge variant="outline" className="font-normal">
                  {activeItem.marks} marks
                </Badge>
                {activeItem.retry && (
                  <Badge variant="outline" className="border-violet-300 bg-violet-50 font-normal text-violet-800">
                    <RotateCcw className="mr-1 h-3 w-3" />
                    Previously missed
                  </Badge>
                )}
                {activeItem.isPYQ && activeItem.pyqLabel && (
                  <Badge variant="outline" className="border-blue-300 bg-blue-50 font-normal text-blue-800">
                    {activeItem.pyqLabel}
                  </Badge>
                )}
                <span className="ml-auto text-xs text-muted-foreground">
                  {activeItem.topicName}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeItem.passage && (
                <p className="rounded-md border border-border bg-muted/60 p-3 text-sm leading-relaxed">
                  {activeItem.passage}
                </p>
              )}
              {activeItem.codeSnippet && (
                <pre className="overflow-x-auto rounded-md border border-border bg-muted/60 p-3 text-xs leading-relaxed">
                  {activeItem.codeSnippet}
                </pre>
              )}
              {activeItem.tableMarkdown && (
                <pre className="overflow-x-auto rounded-md border border-border bg-muted/60 p-3 text-xs">
                  {activeItem.tableMarkdown}
                </pre>
              )}
              <p className="text-base font-medium leading-relaxed">{activeItem.questionText}</p>

              {activeItem.responseType === 'single' && (
                <RadioGroup
                  value={selectedOption ?? ''}
                  onValueChange={(value) => setSelectedOption(value)}
                  className="space-y-2"
                >
                  {activeItem.options.map((option) => (
                    <div
                      key={option.id}
                      className="flex items-center gap-3 rounded-md border border-border px-3 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <RadioGroupItem value={option.id} id={`opt-${option.id}`} />
                      <Label htmlFor={`opt-${option.id}`} className="flex-1 cursor-pointer font-normal">
                        <span className="mr-2 font-semibold">{option.id}.</span>
                        {option.text}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              )}

              {activeItem.responseType === 'multiple' && (
                <div className="space-y-2">
                  {activeItem.options.map((option) => {
                    const checked = selectedOptions.includes(option.id)
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() =>
                          setSelectedOptions((previous) =>
                            checked
                              ? previous.filter((id) => id !== option.id)
                              : [...previous, option.id],
                          )
                        }
                        className={cn(
                          'flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors',
                          checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-4 w-4 items-center justify-center rounded border',
                            checked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40',
                          )}
                        >
                          {checked ? <CheckCircle2 className="h-3 w-3" /> : null}
                        </span>
                        <span className="flex-1 text-sm">
                          <span className="mr-2 font-semibold">{option.id}.</span>
                          {option.text}
                        </span>
                      </button>
                    )
                  })}
                  <p className="text-xs text-muted-foreground">
                    Multiple options are correct — partial credit in practice.
                  </p>
                </div>
              )}

              {activeItem.responseType === 'numeric' && (
                <div className="space-y-1">
                  <Label htmlFor="nat-value" className="text-sm">
                    Your numeric answer
                  </Label>
                  <input
                    id="nat-value"
                    inputMode="decimal"
                    value={numericValue}
                    onChange={(event) => setNumericValue(event.target.value)}
                    className="flex h-10 w-full max-w-xs rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder="e.g. 6.25"
                    autoComplete="off"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  onClick={submitAnswer}
                  disabled={busy != null || draftIsEmpty}
                >
                  {busy === 'answer' ? 'Checking…' : 'Check answer'}
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : activeItem && feedback ? (
          <Card>
            <CardHeader className="pb-3">
              <div
                className={cn(
                  'flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium',
                  feedback.outcome === 'correct'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : feedback.outcome === 'partial'
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-rose-300 bg-rose-50 text-rose-800',
                )}
              >
                {feedback.outcome === 'correct' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : feedback.outcome === 'partial' ? (
                  <Gauge className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {feedback.outcome === 'correct'
                  ? 'Correct'
                  : feedback.outcome === 'partial'
                    ? 'Partially correct'
                    : 'Incorrect'}
                <span className="ml-auto text-xs font-normal">
                  +{feedback.marksAwarded} practice marks · {activeItem.topicName}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md border border-border p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Verified answer</p>
                <p className="mt-1 text-sm font-medium">{feedback.correctAnswerDisplay}</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Editorial explanation (verified)
                </p>
                <p className="mt-1 text-sm leading-relaxed">{feedback.editorialExplanation}</p>
              </div>

              {!aiExplanation && !aiNotice && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadAiExplanation}
                  disabled={aiLoading || busy != null}
                >
                  <Lightbulb className="mr-1.5 h-4 w-4" />
                  {aiLoading ? 'Generating…' : 'Show AI-assisted explanation'}
                </Button>
              )}
              {aiNotice && (
                <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  {aiNotice}
                </p>
              )}
              {aiExplanation && (
                <div className="rounded-md border border-violet-300 bg-violet-50/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className="border-violet-300 bg-white font-normal text-violet-800"
                    >
                      <Sparkles className="mr-1 h-3 w-3" />
                      AI-assisted explanation
                    </Badge>
                    <Badge variant="outline" className="bg-white font-normal text-muted-foreground">
                      generated by {aiExplanation.origin === 'llm' ? 'LLM provider' : 'NETPrep template engine'}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="ml-auto bg-white font-normal capitalize text-muted-foreground"
                    >
                      {aiExplanation.reviewStatus}
                    </Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                    {aiExplanation.explanationText}
                  </p>
                  <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                    {aiExplanation.disclaimer}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 h-7 text-muted-foreground"
                    onClick={flagCurrentExplanation}
                    disabled={aiLoading || busy != null}
                  >
                    <Flag className="mr-1 h-3.5 w-3.5" />
                    Flag for human review
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {session.items.length > 0 ? (
                  <Button onClick={nextQuestion} disabled={busy != null}>
                    Next question
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                ) : hasUnservedBlocks ? (
                  <Button onClick={serveNext} disabled={busy != null}>
                    {busy === 'next' ? 'Adapting…' : 'Serve next block'}
                    <Sparkles className="ml-1 h-4 w-4" />
                  </Button>
                ) : (
                  <Button onClick={() => finishSession(false)} disabled={busy != null}>
                    {busy === 'finish' ? 'Finishing…' : 'Finish session'}
                    <CheckCircle2 className="ml-1 h-4 w-4" />
                  </Button>
                )}
              </div>
              <p className="text-right text-[11px] text-muted-foreground">{feedback.note}</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="space-y-4 py-6 text-center">
              <p className="text-sm text-muted-foreground">
                {answeredAllServed
                  ? 'Every served question is answered.'
                  : 'Block complete — the next block adapts to your accuracy.'}
              </p>
              <div className="flex justify-center gap-2">
                {hasUnservedBlocks ? (
                  <Button onClick={serveNext} disabled={busy != null}>
                    {busy === 'next' ? 'Adapting…' : 'Serve next block'}
                    <Sparkles className="ml-1 h-4 w-4" />
                  </Button>
                ) : (
                  <Button onClick={() => finishSession(false)} disabled={busy != null}>
                    {busy === 'finish' ? 'Finishing…' : 'Finish session'}
                    <CheckCircle2 className="ml-1 h-4 w-4" />
                  </Button>
                )}
                <Button variant="outline" onClick={backToInsights} disabled={busy != null}>
                  Exit
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // ----- Summary mode -------------------------------------------------------

  if (summary) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={backToInsights}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to insights
          </Button>
        </div>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-4 w-4 text-primary" />
              Session complete — {Math.round(summary.accuracy)}% accuracy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Correct', value: String(summary.correctCount), icon: CheckCircle2 },
                { label: 'Partial', value: String(summary.partialCount), icon: Gauge },
                { label: 'Incorrect', value: String(summary.incorrectCount), icon: XCircle },
                { label: 'Time', value: formatMinutes(summary.durationSec), icon: Clock },
              ].map((stat) => (
                <div key={stat.label} className="rounded-md border border-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <stat.icon className="h-3.5 w-3.5" />
                    {stat.label}
                  </div>
                  <p className="mt-1 text-lg font-semibold">{stat.value}</p>
                </div>
              ))}
            </div>

            {summary.difficultyWalk.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">Difficulty walk:</span>
                {summary.difficultyWalk.map((step) => (
                  <Badge
                    key={step.blockIndex}
                    variant="outline"
                    className={cn('font-normal', difficultyBadgeClass(step.difficulty))}
                  >
                    Block {step.blockIndex + 1}: {step.difficulty} · {Math.round(step.accuracy)}%
                  </Badge>
                ))}
              </div>
            )}

            {summary.perTopic.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Topic</th>
                      <th className="py-2 pr-4 font-medium">Accuracy</th>
                      <th className="py-2 pr-4 font-medium">Review quality</th>
                      <th className="py-2 font-medium">Next revision due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.perTopic.map((topic) => (
                      <tr key={topic.topicKey} className="border-b last:border-0">
                        <td className="py-2 pr-4">{topic.topicName}</td>
                        <td className="py-2 pr-4">
                          {topic.correct}/{topic.answered} · {Math.round(topic.accuracy)}%
                        </td>
                        <td className="py-2 pr-4">{topic.reviewQuality}/5</td>
                        <td className="py-2">
                          {new Date(topic.nextDueAt).toLocaleDateString([], {
                            day: '2-digit',
                            month: 'short',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
              Spaced revision updated — each topic above is scheduled for its next review. Practice
              marks never affect official examination scoring.
            </p>

            <div className="flex flex-wrap gap-2">
              <Button onClick={() => startSession('recommended')} disabled={busy != null}>
                <PlayCircle className="mr-1.5 h-4 w-4" />
                Start the next recommended session
              </Button>
              <Button variant="outline" onClick={backToInsights} disabled={busy != null}>
                Back to insights
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // ----- Insights mode -------------------------------------------------------

  if (loadState === 'loading') {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
        </div>
      </div>
    )
  }

  if (loadState === 'failed' || !insights) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Adaptive practice insights are unavailable right now.
            </p>
            <Button variant="outline" size="sm" onClick={() => void loadInsights()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const recommendation = insights.recommendation
  const focusButtons: Array<{ focus: AdaptiveSessionFocus; label: string; count: number | null }> = [
    { focus: 'weak_topics', label: 'Weak topics', count: insights.weakTopics.length },
    { focus: 'gaps', label: 'Diagnosed gaps', count: insights.gaps.length },
    { focus: 'overdue_revision', label: 'Overdue revisions', count: insights.summary.revisionsDue },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Brain className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-xl font-semibold">Smart practice</h1>
            <p className="text-sm text-muted-foreground">
              Adaptive, AI-assisted practice that learns from your history — formative only.
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="ml-auto font-normal">
          <Sparkles className="mr-1 h-3 w-3" />
          AI-assisted · clearly labelled
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-primary" />
              Recommended next session
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{recommendation.rationale}</p>
            {recommendation.topics.length > 0 ? (
              <div className="space-y-2">
                {recommendation.topics.map((topic) => (
                  <div
                    key={topic.topicKey}
                    className="flex items-start gap-2 rounded-md border border-border px-3 py-2"
                  >
                    <Badge
                      variant="outline"
                      className={cn('shrink-0 font-normal', difficultyBadgeClass(recommendation.targetDifficulty))}
                    >
                      {recommendation.targetDifficulty}
                    </Badge>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{topic.topicName}</p>
                      <p className="text-xs text-muted-foreground">{topic.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No topic profile yet — the first session samples across your syllabus and builds one.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => startSession('recommended')} disabled={busy != null}>
                <PlayCircle className="mr-1.5 h-4 w-4" />
                {busy === 'start' ? 'Preparing…' : 'Start recommended session'}
              </Button>
              {focusButtons.map((button) => (
                <Button
                  key={button.focus}
                  variant="outline"
                  size="sm"
                  onClick={() => startSession(button.focus)}
                  disabled={busy != null || button.count === 0}
                >
                  {button.label}
                  {button.count != null && button.count > 0 && (
                    <Badge variant="secondary" className="ml-1.5 font-normal">
                      {button.count}
                    </Badge>
                  )}
                </Button>
              ))}
            </div>
            <p className="text-[11px] leading-snug text-muted-foreground">
              {insights.safeguards.practiceNote} {insights.safeguards.explanationNote}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-primary" />
              Spaced revision schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {insights.schedule.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing scheduled yet — finish a practice session and your topics enter the
                spaced-repetition plan.
              </p>
            ) : (
              insights.schedule.slice(0, 6).map((entry) => (
                <div
                  key={entry.topicKey}
                  className="flex items-center gap-2 rounded-md border border-border px-3 py-2"
                >
                  <Badge
                    variant="outline"
                    className={cn(
                      'shrink-0 font-normal',
                      entry.status === 'overdue'
                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                        : entry.status === 'due'
                          ? 'border-amber-300 bg-amber-50 text-amber-800'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-800',
                    )}
                  >
                    {entry.status}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{entry.topicName}</p>
                    <p className="text-xs text-muted-foreground">
                      every {entry.intervalDays}d ·{' '}
                      {new Date(entry.dueAt).toLocaleDateString([], { day: '2-digit', month: 'short' })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="h-4 w-4 text-primary" />
              Diagnosed gaps
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {insights.gaps.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No conceptual gaps diagnosed yet. Keep practising — the engine profiles every
                topic you touch.
              </p>
            ) : (
              insights.gaps.slice(0, 5).map((gap) => (
                <div key={`${gap.kind}:${gap.topicKey}`} className="rounded-md border border-border px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        'shrink-0 font-normal',
                        gap.severity >= 3
                          ? 'border-rose-300 bg-rose-50 text-rose-800'
                          : 'border-amber-300 bg-amber-50 text-amber-800',
                      )}
                    >
                      {gapLabel(gap.kind)}
                    </Badge>
                    <p className="truncate text-sm">{gap.topicName}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{gap.detail}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" />
              Recent practice sessions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {insights.trend.length === 0 ? (
              <p className="text-sm text-muted-foreground">No completed sessions yet.</p>
            ) : (
              insights.trend
                .slice()
                .reverse()
                .map((point) => (
                  <div key={point.sessionId} className="flex items-center gap-2">
                    <span className="w-14 shrink-0 text-xs text-muted-foreground">
                      {new Date(point.completedAt).toLocaleDateString([], { day: '2-digit', month: 'short' })}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          point.accuracy >= 70
                            ? 'bg-emerald-500'
                            : point.accuracy >= 50
                              ? 'bg-amber-500'
                              : 'bg-rose-500',
                        )}
                        style={{ width: `${Math.max(4, Math.min(100, point.accuracy))}%` }}
                      />
                    </div>
                    <span className="w-10 shrink-0 text-right text-xs font-medium">
                      {Math.round(point.accuracy)}%
                    </span>
                  </div>
                ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="h-4 w-4 text-primary" />
              Topic proficiency
            </CardTitle>
          </CardHeader>
          <CardContent>
            {insights.proficiency.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No practice history yet — start a session to build your profile.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-background">
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Topic</th>
                      <th className="py-2 pr-3 font-medium">Level</th>
                      <th className="py-2 pr-3 font-medium">Accuracy</th>
                      <th className="py-2 pr-3 font-medium">Avg time</th>
                      <th className="py-2 font-medium">Questions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {insights.proficiency.slice(0, 20).map((topic) => (
                      <tr key={topic.topicKey} className="border-b last:border-0">
                        <td className="max-w-[16rem] truncate py-2 pr-3">{topic.topicName}</td>
                        <td className="py-2 pr-3">
                          {topic.level ? (
                            <Badge variant="outline" className={cn('font-normal', levelBadgeClass(topic.level))}>
                              {topic.level}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">unprofiled</span>
                          )}
                        </td>
                        <td className="py-2 pr-3">
                          {topic.accuracy != null ? `${Math.round(topic.accuracy)}%` : '—'}
                        </td>
                        <td className="py-2 pr-3">
                          {topic.avgTimeSec != null ? `${topic.avgTimeSec}s` : '—'}
                        </td>
                        <td className="py-2">{topic.questions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

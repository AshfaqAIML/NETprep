'use client'

import * as React from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  GraduationCap,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Markdown } from '@/components/shared/markdown'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CbtLanguageToggle, useCbtLanguage } from '@/components/cbt/language-toggle'
import {
  CbtAnswerOptions,
  CbtQuestionBody,
  correctAnswerText,
  responseAnswerText,
  responseTypeLabel,
} from '@/components/cbt/question-content'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  clearCbtRoute,
  clearExamHash,
  readCbtOrigin,
} from '@/lib/cbt/client'
import {
  formatClock,
  formatDuration,
  formatScore,
  signedScore,
} from '@/lib/cbt/status'
import type {
  CbtPaperPerformance,
  CbtResult,
  CbtResultAnalytics,
  CbtReviewQuestion,
  CbtUnitPerformance,
} from '@/lib/cbt/types'
import type { ExamLanguage, QuestionOutcome } from '@/lib/exam/types'
import { toast } from 'sonner'

type ReviewFilter = 'all' | 'correct' | 'incorrect' | 'unanswered' | 'marked'

const OUTCOME_LABEL: Record<QuestionOutcome, string> = {
  correct: 'Correct',
  incorrect: 'Incorrect',
  partial: 'Partial',
  unanswered: 'Unanswered',
  'dropped-bonus': 'Dropped — bonus',
  dropped: 'Dropped',
}

const DEFECT_CATEGORIES = [
  { value: 'wrong_answer', label: 'Wrong answer key' },
  { value: 'typo', label: 'Typo / wording' },
  { value: 'ambiguous', label: 'Ambiguous options' },
  { value: 'outdated', label: 'Outdated content' },
  { value: 'broken_image', label: 'Broken image' },
  { value: 'broken_code', label: 'Broken code snippet' },
  { value: 'other', label: 'Other' },
] as const

function sourceLabel(question: CbtReviewQuestion): string {
  if (question.isPYQ == null) return 'NETPrep bank'
  if (question.isPYQ) {
    return question.pyqYear ? `PYQ ${question.pyqYear}` : 'Previous year question'
  }
  return 'NETPrep original'
}

function difficultyTone(difficulty?: string | null): string {
  switch (difficulty) {
    case 'easy':
      return 'border-emerald-300 bg-emerald-50 text-emerald-800'
    case 'hard':
      return 'border-red-300 bg-red-50 text-red-800'
    default:
      return 'border-amber-300 bg-amber-50 text-amber-800'
  }
}

function outcomeTone(outcome: QuestionOutcome): string {
  switch (outcome) {
    case 'correct':
      return 'border-emerald-300 bg-emerald-50 text-emerald-800'
    case 'incorrect':
      return 'border-red-300 bg-red-50 text-red-800'
    case 'partial':
      return 'border-amber-300 bg-amber-50 text-amber-900'
    case 'dropped-bonus':
      return 'border-blue-300 bg-blue-50 text-blue-800'
    case 'dropped':
      return 'border-slate-300 bg-slate-100 text-slate-700'
    default:
      return 'border-slate-300 bg-slate-100 text-slate-700'
  }
}

function scoreTone(value: number): string {
  if (value > 0) return 'text-emerald-800'
  if (value < 0) return 'text-red-800'
  return 'text-slate-600'
}

function dateTimeLabel(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function matchesFilter(question: CbtReviewQuestion, filter: ReviewFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'marked') return question.markedForReview
  if (filter === 'unanswered') return question.outcome === 'unanswered'
  if (filter === 'incorrect') {
    return question.outcome === 'incorrect' || question.outcome === 'partial'
  }
  return question.outcome === 'correct' || question.outcome === 'dropped-bonus'
}

export function ExamResultView() {
  const navigate = useAppStore((s) => s.navigate)
  const viewParams = useAppStore((s) => s.viewParams)
  const attemptId =
    typeof viewParams.attemptId === 'string' ? viewParams.attemptId : ''

  const [result, setResult] = React.useState<CbtResult | null>(null)
  const [language, setLanguage] = useCbtLanguage(result?.language)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [filter, setFilter] = React.useState<ReviewFilter>('all')
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set())
  // --- Prompt 16: analysis + revision workflow state ---
  const [analysis, setAnalysis] = React.useState<CbtResultAnalytics | null>(null)
  const [bookmarkedIds, setBookmarkedIds] = React.useState<Set<string>>(new Set())
  const [revisionIds, setRevisionIds] = React.useState<Set<string>>(new Set())
  const [reportedIds, setReportedIds] = React.useState<Set<string>>(new Set())
  const [reportQuestionId, setReportQuestionId] = React.useState<string | null>(null)
  const [reportCategory, setReportCategory] = React.useState<string>('wrong_answer')
  const [reportDetail, setReportDetail] = React.useState('')
  const [reportSubmitting, setReportSubmitting] = React.useState(false)

  // Question bookmarks + revision lists, so the review rows can toggle them.
  React.useEffect(() => {
    let cancelled = false
    api
      .bookmarks()
      .then((response) => {
        if (cancelled) return
        const questions = (response.bookmarks as Array<{
          itemType: string
          itemId: string
          folder: string
        }>).filter((row) => row.itemType === 'question')
        setBookmarkedIds(new Set(questions.map((row) => row.itemId)))
        setRevisionIds(
          new Set(
            questions
              .filter((row) => row.folder === 'Revise Later')
              .map((row) => row.itemId),
          ),
        )
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    if (!attemptId) {
      setError('No examination attempt was selected.')
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    setAnalysis(null)
    api
      .examResult(attemptId)
      .then((response) => {
        if (cancelled) return
        setResult(response.result)
        setLoading(false)
        // The analysis bundle rides along once the result is releasable;
        // a withheld release (423) simply leaves it hidden.
        api
          .examAttemptAnalysis(attemptId)
          .then((analysisResponse) => {
            if (!cancelled) setAnalysis(analysisResponse.analytics)
          })
          .catch(() => {
            if (!cancelled) setAnalysis(null)
          })
      })
      .catch((loadError: unknown) => {
        if (cancelled) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'The examination result could not be loaded.',
        )
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [attemptId, reloadKey])

  const goBack = React.useCallback(() => {
    clearCbtRoute()
    clearExamHash()
    navigate(readCbtOrigin())
  }, [navigate])

  const reattempt = React.useCallback(() => {
    if (!result) return
    clearCbtRoute()
    navigate('exam-instructions', { profileCode: result.profile.code })
  }, [navigate, result])

  const toggleExpanded = React.useCallback((questionId: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(questionId)) next.delete(questionId)
      else next.add(questionId)
      return next
    })
  }, [])

  // --- Prompt 16 revision workflow actions ---

  const toggleQuestionBookmark = React.useCallback(async (questionId: string) => {
    try {
      const response = await api.toggleBookmark({
        itemType: 'question',
        itemId: questionId,
      })
      setBookmarkedIds((current) => {
        const next = new Set(current)
        if (response.bookmarked) next.add(questionId)
        else next.delete(questionId)
        return next
      })
      toast[response.bookmarked ? 'success' : 'message'](
        response.bookmarked ? 'Question bookmarked' : 'Bookmark removed',
      )
    } catch {
      toast.error('The bookmark could not be saved')
    }
  }, [])

  const addToRevisionList = React.useCallback(async (questionId: string) => {
    if (revisionIds.has(questionId)) {
      toast.message('Already on your revision list')
      return
    }
    try {
      const response = await api.toggleBookmark({
        itemType: 'question',
        itemId: questionId,
        folder: 'Revise Later',
        note: 'Added from exam review',
      })
      if (response.bookmarked) {
        setRevisionIds((current) => new Set(current).add(questionId))
        setBookmarkedIds((current) => new Set(current).add(questionId))
        toast.success('Added to your revision list')
      } else {
        // A bookmark existed in another folder and was toggled off.
        setBookmarkedIds((current) => {
          const next = new Set(current)
          next.delete(questionId)
          return next
        })
        toast.message('Removed the existing bookmark')
      }
    } catch {
      toast.error('The revision list could not be updated')
    }
  }, [revisionIds])

  const practiceSimilar = React.useCallback(
    (topicId: string | null, topicName: string) => {
      if (topicId) {
        navigate('practice', { topicId })
      } else {
        toast.message(`Practice for "${topicName}" is not mapped yet`)
      }
    },
    [navigate],
  )

  const submitDefectReport = React.useCallback(async () => {
    if (!result || !reportQuestionId) return
    setReportSubmitting(true)
    try {
      await api.reportExamQuestion(result.attemptId, {
        questionId: reportQuestionId,
        category: reportCategory,
        detail: reportDetail,
      })
      setReportedIds((current) => new Set(current).add(reportQuestionId))
      toast.success('Report filed — our question team will review it')
      setReportQuestionId(null)
      setReportDetail('')
      setReportCategory('wrong_answer')
    } catch (reportError) {
      toast.error(
        reportError instanceof Error ? reportError.message : 'The report could not be filed',
      )
    } finally {
      setReportSubmitting(false)
    }
  }, [result, reportQuestionId, reportCategory, reportDetail])

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    )
  }

  if (error || !result) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-2xl border border-slate-300 bg-white p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Result unavailable
              </h1>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {error ?? 'The examination result could not be loaded.'}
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
              onClick={goBack}
              className="gap-1.5 rounded-none"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {readCbtOrigin() === 'practice-tests' ? 'Practice Tests' : readCbtOrigin() === 'exam-dashboard' ? 'Exam Dashboard' : 'Mock Tests'}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const totals = result.totals
  const answeredTotal = totals.answered
  const filters: Array<{ key: ReviewFilter; label: string; count: number }> = [
    { key: 'all', label: 'All questions', count: result.review.length },
    {
      key: 'correct',
      label: 'Correct',
      count: result.review.filter((question) => matchesFilter(question, 'correct')).length,
    },
    {
      key: 'incorrect',
      label: 'Incorrect',
      count: result.review.filter((question) => matchesFilter(question, 'incorrect'))
        .length,
    },
    {
      key: 'unanswered',
      label: 'Unanswered',
      count: result.review.filter((question) => matchesFilter(question, 'unanswered'))
        .length,
    },
    {
      key: 'marked',
      label: 'Marked for review',
      count: result.review.filter((question) => question.markedForReview).length,
    },
  ]
  const visible = result.review.filter((question) => matchesFilter(question, filter))

  // A parent group and its children can both appear in the score breakdown.
  // Show the leaf sections only so the table does not double-count a group.
  const parentSectionIds = new Set(
    result.sections.flatMap((section) => section.parentSectionIds),
  )
  const sectionRows = result.sections.filter(
    (section) => !parentSectionIds.has(section.sectionId),
  )
  const paperRows = result.papers ?? []
  const unitRows = result.units ?? []
  const responseTypeRows = (result.responseTypes ?? []).filter(
    (row) => row.questionCount > 0,
  )
  const languageOptions: ExamLanguage[] =
    result.language?.available ??
    (result.review.some((question) => question.hindi) ? ['en', 'hi'] : ['en'])

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center bg-slate-900 text-white">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">NETPrep Examination Centre</div>
              <div className="text-[11px] text-slate-600">
                Computer-based test · Result
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CbtLanguageToggle
              language={language}
              onChange={setLanguage}
              available={languageOptions}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={goBack}
              className="gap-1.5 rounded-none"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {readCbtOrigin() === 'practice-tests' ? 'Practice Tests' : readCbtOrigin() === 'exam-dashboard' ? 'Exam Dashboard' : 'Mock Tests'}
            </Button>
            <Button
              size="sm"
              onClick={reattempt}
              className="gap-1.5 rounded-none bg-slate-900 text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Take again
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <section className="border border-slate-300 bg-white">
          <div className="border-b border-slate-700 bg-slate-900 px-5 py-5 text-white">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-white/30 bg-white/10 text-white">
                {result.profile.family.replace(/_/g, ' ')}
              </Badge>
              <Badge className="border-white/30 bg-white/10 text-white">
                {result.submittedReason === 'timer_expired'
                  ? 'Auto-submitted at expiry'
                  : 'Submitted by candidate'}
              </Badge>
            </div>
            <h1 className="mt-3 text-xl font-semibold leading-snug sm:text-2xl">
              {result.profile.name}
            </h1>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
              <span>
                Candidate: <span className="text-white">{result.candidate.name}</span>
              </span>
              <span className="font-mono">{result.candidate.id}</span>
              <span>Submitted: {dateTimeLabel(result.submittedAt)}</span>
              {result.strategy && (
                <span className="text-slate-400">
                  Official marking: {result.strategy.name} (v{result.strategy.version})
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-slate-300 bg-slate-50 p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <Award className="h-3.5 w-3.5" />
                Final score
              </div>
              <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
                {formatScore(totals.finalScore)}
                <span className="ml-1 text-sm font-medium text-slate-500">
                  / {formatScore(totals.maxMarks)}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-600">
                {formatScore(totals.percentage, 1)}% of maximum marks
              </div>
            </div>

            <div className="border border-slate-300 bg-white p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <Target className="h-3.5 w-3.5" />
                Accuracy
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {formatScore(totals.accuracy, 1)}%
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Based on attempted questions
              </div>
            </div>

            <div className="border border-slate-300 bg-white p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <BarChart3 className="h-3.5 w-3.5" />
                Correct / incorrect
              </div>
              <div className="mt-1 flex items-baseline gap-2 text-2xl font-bold tabular-nums">
                <span className="text-emerald-800">{totals.correct}</span>
                <span className="text-slate-400">/</span>
                <span className="text-red-800">{totals.incorrect}</span>
              </div>
              <div className="mt-1 text-xs text-slate-600">
                {totals.unanswered} unanswered · {totals.partial} partial
              </div>
            </div>

            <div className="border border-slate-300 bg-white p-4">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                Time used
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {formatDuration(result.timeSpentSec)}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                of {formatDuration(result.durationSec)} allowed
              </div>
            </div>
          </div>

          <div className="grid gap-0 border-t border-slate-300 sm:grid-cols-3">
            <ResultStat
              icon={CheckCircle2}
              label="Questions answered"
              value={`${answeredTotal} / ${totals.questionCount}`}
            />
            <ResultStat
              icon={XCircle}
              label="Negative marking"
              value={
                totals.penalty > 0
                  ? `−${formatScore(totals.penalty)} marks`
                  : 'None'
              }
            />
            <ResultStat
              icon={Award}
              label="Marks awarded"
              value={formatScore(totals.marksAwarded)}
            />
          </div>
        </section>

        {sectionRows.length > 0 && paperRows.length === 0 && (
          <section className="border border-slate-300 bg-white">
            <div className="border-b border-slate-300 px-4 py-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
                Section performance
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="bg-slate-100 text-[10px] uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Section
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Questions
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Correct
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Incorrect
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Unanswered
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Penalty
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Score
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sectionRows.map((section) => (
                    <tr key={section.sectionId}>
                      <td className="border-b border-slate-200 px-3 py-2.5 font-medium text-slate-900">
                        {section.sectionName}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                        {section.questionCount}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-emerald-800">
                        {section.correct}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-red-800">
                        {section.incorrect}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                        {section.unanswered}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                        {section.penalty > 0
                          ? `−${formatScore(section.penalty)}`
                          : '0'}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 font-semibold tabular-nums text-slate-900">
                        {formatScore(section.finalScore)}
                        <span className="ml-1 text-[10px] font-normal text-slate-500">
                          / {formatScore(section.maxMarks)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {responseTypeRows.length > 1 && (
          <section className="border border-slate-300 bg-white">
            <div className="border-b border-slate-300 px-4 py-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
                Question-type performance
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Official outcomes grouped by response format. The marking rules
                differ by type in some examinations.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead className="bg-slate-100 text-[10px] uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Question type
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Questions
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Correct
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Incorrect
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Unanswered
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Penalty
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Accuracy
                    </th>
                    <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                      Net marks
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {responseTypeRows.map((row) => (
                    <tr key={row.responseType}>
                      <td className="border-b border-slate-200 px-3 py-2.5 font-medium text-slate-900">
                        {responseTypeLabel(row.responseType)}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                        {row.questionCount}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-emerald-800">
                        {row.correct}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-red-800">
                        {row.incorrect}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                        {row.unanswered}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                        {row.penalty > 0 ? `−${formatScore(row.penalty)}` : '0'}
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                        {formatScore(row.accuracy, 1)}%
                      </td>
                      <td className="border-b border-slate-200 px-3 py-2.5 font-semibold tabular-nums text-slate-900">
                        {signedScore(row.netMarks)}
                        <span className="ml-1 text-[10px] font-normal text-slate-500">
                          / {formatScore(row.marksAvailable)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {paperRows.length > 0 && (
          <section className="border border-slate-300 bg-white">
            <div className="border-b border-slate-300 px-4 py-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
                Paper performance
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Paper I and Paper II are scored separately. The combined score is
                shown above.
              </p>
            </div>
            <PerformanceTable rows={paperRows} label="Paper" />
          </section>
        )}

        {unitRows.length > 0 && (
          <section className="border border-slate-300 bg-white">
            <div className="border-b border-slate-300 px-4 py-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
                Unit-wise performance
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Based on the official UGC NET syllabus units delivered in this
                attempt.
              </p>
            </div>
            <PerformanceTable rows={unitRows} label="Official unit" showPaper />
          </section>
        )}

        {analysis && (
          <ResultAnalyticsPanel
            analytics={analysis}
            onPracticeTopic={practiceSimilar}
          />
        )}

        <section className="border border-slate-300 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
                Question review
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Answer keys and explanations are shown after the applicable
                release policy permits the result.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {filters.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => setFilter(entry.key)}
                  className={cn(
                    'border px-2.5 py-1 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-slate-900',
                    filter === entry.key
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500',
                  )}
                >
                  {entry.label}
                  <span className="ml-1.5 tabular-nums opacity-70">
                    {entry.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-slate-500">
              No questions match this filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {visible.map((question) => {
                const isOpen = expanded.has(question.id)
                const localizedQuestionText =
                  language === 'hi'
                    ? question.hindi?.questionText ?? question.questionText
                    : question.questionText
                const localizedExplanation =
                  language === 'hi'
                    ? question.hindi?.explanation ?? question.explanation
                    : question.explanation
                return (
                  <article key={question.id}>
                    <button
                      type="button"
                      onClick={() => toggleExpanded(question.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            Q{question.number}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              'rounded-none text-[10px]',
                              outcomeTone(question.outcome),
                            )}
                          >
                            {OUTCOME_LABEL[question.outcome]}
                          </Badge>
                          {question.difficulty && (
                            <Badge
                              variant="outline"
                              className={cn(
                                'rounded-none text-[10px] capitalize',
                                difficultyTone(question.difficulty),
                              )}
                            >
                              {question.difficulty}
                            </Badge>
                          )}
                          {question.isPYQ != null && (
                            <Badge
                              variant="outline"
                              className="rounded-none border-slate-400 text-[10px] text-slate-600"
                            >
                              {sourceLabel(question)}
                            </Badge>
                          )}
                          {reportedIds.has(question.id) && (
                            <Badge
                              variant="outline"
                              className="rounded-none border-blue-300 bg-blue-50 text-[10px] text-blue-800"
                            >
                              Reported
                            </Badge>
                          )}
                          <span className="text-[11px] text-slate-500">
                            {question.sectionName} ·{' '}
                            {responseTypeLabel(question.responseType)} ·{' '}
                            {question.marks} mark
                            {question.marks === 1 ? '' : 's'}
                          </span>
                          {question.markedForReview && (
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-violet-700">
                              Marked
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-700">
                          {localizedQuestionText}
                        </p>
                        <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">
                          Your answer:{' '}
                          {responseAnswerText(
                            question,
                            question.response,
                            language,
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={cn(
                            'font-mono text-sm font-bold tabular-nums',
                            scoreTone(question.netMarks),
                          )}
                        >
                          {signedScore(question.netMarks)}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 text-slate-500" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-500" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-200 bg-slate-50/50 px-4 py-4">
                        <CbtQuestionBody
                          question={question}
                          language={language}
                        />
                        <CbtAnswerOptions
                          question={question}
                          value={question.response}
                          disabled
                          language={language}
                          review={{
                            correctOptionId: question.correctOptionId,
                            correctOptionIds: question.correctOptionIds,
                            numericAnswer: question.numericAnswer,
                            numericPrecision: question.numericPrecision,
                          }}
                        />

                        <div className="mt-4 grid gap-2 border border-slate-300 bg-white p-3 text-xs sm:grid-cols-3">
                          <div>
                            <div className="font-semibold uppercase tracking-wider text-slate-500">
                              Your answer
                            </div>
                            <div className="mt-1 text-slate-800">
                              {responseAnswerText(
                                question,
                                question.response,
                                language,
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="font-semibold uppercase tracking-wider text-slate-500">
                              Correct answer
                            </div>
                            <div className="mt-1 text-slate-800">
                              {correctAnswerText(
                                question,
                                {
                                  correctOptionId: question.correctOptionId,
                                  correctOptionIds: question.correctOptionIds,
                                  numericAnswer: question.numericAnswer,
                                },
                                language,
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="font-semibold uppercase tracking-wider text-slate-500">
                              Marks
                            </div>
                            <div className="mt-1 text-slate-800">
                              {formatScore(question.marksAwarded)} awarded
                              {question.penalty > 0
                                ? ` − ${formatScore(question.penalty)} penalty`
                                : ''}{' '}
                              = {signedScore(question.netMarks)}
                            </div>
                          </div>
                          <div>
                            <div className="font-semibold uppercase tracking-wider text-slate-500">
                              Time on question
                            </div>
                            <div className="mt-1 text-slate-800">
                              {formatClock(question.timeSpentSec)}
                            </div>
                          </div>
                          <div>
                            <div className="font-semibold uppercase tracking-wider text-slate-500">
                              Topic
                            </div>
                            <div className="mt-1 text-slate-800">
                              {question.topicName ??
                                question.unitName ??
                                question.syllabusUnitName ??
                                '—'}
                            </div>
                          </div>
                          <div>
                            <div className="font-semibold uppercase tracking-wider text-slate-500">
                              Source · difficulty
                            </div>
                            <div className="mt-1 text-slate-800">
                              {sourceLabel(question)} ·{' '}
                              <span className="capitalize">
                                {question.difficulty ?? 'unlabelled'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {localizedExplanation && (
                          <div className="mt-3 border-l-4 border-slate-400 bg-white px-4 py-3">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Explanation
                            </div>
                            <div className="mt-1 text-sm text-slate-800">
                              <Markdown content={localizedExplanation} />
                            </div>
                          </div>
                        )}

                        {/* Prompt 16 revision workflow */}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1.5 rounded-none px-2 text-[11px]"
                            onClick={() => toggleQuestionBookmark(question.id)}
                          >
                            {bookmarkedIds.has(question.id) ? (
                              <>
                                <BookmarkCheck className="h-3 w-3 text-emerald-700" />
                                Bookmarked
                              </>
                            ) : (
                              <>
                                <Bookmark className="h-3 w-3" />
                                Bookmark
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1.5 rounded-none px-2 text-[11px]"
                            onClick={() => addToRevisionList(question.id)}
                          >
                            <ListChecks className="h-3 w-3" />
                            {revisionIds.has(question.id)
                              ? 'On revision list'
                              : 'Add to revision list'}
                          </Button>
                          {question.topicId && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1.5 rounded-none px-2 text-[11px]"
                              onClick={() =>
                                practiceSimilar(
                                  question.topicId ?? null,
                                  question.topicName ?? 'this topic',
                                )
                              }
                            >
                              <GraduationCap className="h-3 w-3" />
                              Practice similar
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1.5 rounded-none px-2 text-[11px] text-red-800 hover:text-red-900"
                            disabled={reportedIds.has(question.id)}
                            onClick={() => setReportQuestionId(question.id)}
                          >
                            <Flag className="h-3 w-3" />
                            {reportedIds.has(question.id)
                              ? 'Reported'
                              : 'Report defective'}
                          </Button>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 text-[11px] text-slate-500">
          <span>
            {result.profile.name} · profile version {result.profile.version}
          </span>
          <span>Submitted {dateTimeLabel(result.submittedAt)}</span>
        </div>
      </main>

      {/* Prompt 16: report-defective-question dialog */}
      <Dialog
        open={reportQuestionId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setReportQuestionId(null)
            setReportDetail('')
            setReportCategory('wrong_answer')
          }
        }}
      >
        <DialogContent className="max-w-lg rounded-none border border-slate-300 bg-white text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Flag className="h-4 w-4 text-red-700" />
              Report a defective question
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              Your report goes to the NETPrep question team. The examination,
              its result and your score are never modified — the report only
              flags the bank question for editorial review.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {DEFECT_CATEGORIES.map((category) => (
                <button
                  key={category.value}
                  type="button"
                  onClick={() => setReportCategory(category.value)}
                  className={cn(
                    'border px-2.5 py-1.5 text-left text-[11px] font-medium outline-none transition-colors',
                    reportCategory === category.value
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500',
                  )}
                >
                  {category.label}
                </button>
              ))}
            </div>
            <textarea
              value={reportDetail}
              onChange={(event) => setReportDetail(event.target.value)}
              placeholder="Optional detail — what exactly looks wrong?"
              rows={3}
              className="w-full border border-slate-300 px-3 py-2 text-xs text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              className="rounded-none"
              onClick={() => setReportQuestionId(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="gap-1.5 rounded-none bg-slate-900 text-white hover:bg-slate-800"
              disabled={reportSubmitting}
              onClick={submitDefectReport}
            >
              <Flag className="h-3.5 w-3.5" />
              {reportSubmitting ? 'Filing…' : 'File report'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ResultStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: string
}) {
  return (
    <div className="border-b border-slate-300 px-4 py-3 sm:border-b-0 sm:border-r last:border-r-0">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{value}</div>
    </div>
  )
}

type PerformanceRow = CbtPaperPerformance &
  Partial<
    Pick<CbtUnitPerformance, 'paper' | 'unitCode' | 'unitName' | 'unitOrder'>
  >

function PerformanceTable({
  rows,
  label,
  showPaper = false,
}: {
  rows: PerformanceRow[]
  label: string
  showPaper?: boolean
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] border-collapse text-left text-sm">
        <thead className="bg-slate-100 text-[10px] uppercase tracking-wider text-slate-600">
          <tr>
            {showPaper && (
              <th className="border-b border-slate-300 px-3 py-2 font-semibold">
                Paper
              </th>
            )}
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              {label}
            </th>
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              Questions
            </th>
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              Correct
            </th>
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              Incorrect
            </th>
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              Unanswered
            </th>
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              Accuracy
            </th>
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              Time
            </th>
            <th className="border-b border-slate-300 px-3 py-2 font-semibold">
              Score
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {showPaper && (
                <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                  {row.paper ? `Paper ${row.paper}` : '—'}
                </td>
              )}
              <td className="border-b border-slate-200 px-3 py-2.5">
                <div className="font-medium text-slate-900">{row.name}</div>
                {row.unitCode && (
                  <div className="font-mono text-[10px] text-slate-500">
                    {row.unitCode}
                  </div>
                )}
              </td>
              <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                {row.questionCount}
              </td>
              <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-emerald-800">
                {row.correct}
              </td>
              <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-red-800">
                {row.incorrect}
              </td>
              <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                {row.unanswered}
              </td>
              <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                {formatScore(row.accuracy * 100, 1)}%
              </td>
              <td className="border-b border-slate-200 px-3 py-2.5 tabular-nums text-slate-700">
                {formatDuration(row.timeSpentSec)}
              </td>
              <td className="border-b border-slate-200 px-3 py-2.5 font-semibold tabular-nums text-slate-900">
                {formatScore(row.finalScore)}
                <span className="ml-1 text-[10px] font-normal text-slate-500">
                  / {formatScore(row.maxMarks)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Prompt 16: advanced analytics panel
// ---------------------------------------------------------------------------

const ANALYSIS_COLORS = {
  correct: '#047857',
  partial: '#b45309',
  incorrect: '#b91c1c',
  unanswered: '#94a3b8',
}

function AnalysisChartFrame({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="border border-slate-300 bg-white p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
        {title}
      </h3>
      <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{description}</p>
      <div className="mt-3 h-52 w-full">{children}</div>
    </div>
  )
}

function ResultAnalyticsPanel({
  analytics,
  onPracticeTopic,
}: {
  analytics: CbtResultAnalytics
  onPracticeTopic: (topicId: string | null, topicName: string) => void
}) {
  const progressData = analytics.historicalProgress.map((point, index) => ({
    name: `#${index + 1}`,
    label: point.examName,
    percent: Math.round(point.percent),
    accuracy: Math.round(point.accuracy),
  }))

  const difficultyData = analytics.difficulties.map((row) => ({
    name: row.difficulty.charAt(0).toUpperCase() + row.difficulty.slice(1),
    accuracy: Math.round(row.accuracy),
    'attempt rate': Math.round(row.attemptRate),
  }))

  const sectionData = analytics.sections.map((section) => ({
    name: section.sectionName,
    correct: section.correct,
    attempted: section.attempted - section.correct,
    skipped: section.questions - section.attempted,
  }))

  const timeData = analytics.timeAllocation.bySection.map((section) => ({
    name: section.sectionName,
    minutes: Math.round(section.totalSec / 60),
    avgSec: section.avgSec,
  }))

  const topicData = analytics.topics
    .slice(0, 10)
    .map((topic) => ({
      name:
        topic.topicName.length > 26
          ? `${topic.topicName.slice(0, 25)}…`
          : topic.topicName,
      accuracy: Math.round(topic.accuracy),
      questions: topic.questions,
    }))

  const weakest = analytics.topics.find(
    (topic) => topic.classification === 'weakness' && topic.topicId,
  )
  const vsPrevious = analytics.comparison.vsPrevious
  const percentDelta = vsPrevious.percentDelta

  return (
    <section className="border border-slate-300 bg-white">
      <div className="border-b border-slate-300 px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
          Advanced analysis
        </h2>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {analytics.comparison.privacyNote}
        </p>
      </div>

      {/* Strength / weakness classification + self comparison */}
      <div className="grid gap-3 border-b border-slate-200 p-4 lg:grid-cols-2">
        <div className="border border-slate-200 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Strengths
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {analytics.classification.strengths.length > 0 ? (
              analytics.classification.strengths.map((name) => (
                <Badge
                  key={name}
                  variant="outline"
                  className="rounded-none border-emerald-300 bg-emerald-50 text-[10px] text-emerald-800"
                >
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                  {name}
                </Badge>
              ))
            ) : (
              <span className="text-[11px] text-slate-400">
                None classified yet
              </span>
            )}
          </div>
          <div className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Weaknesses
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {analytics.classification.weaknesses.length > 0 ? (
              analytics.classification.weaknesses.map((name) => (
                <Badge
                  key={name}
                  variant="outline"
                  className="rounded-none border-red-300 bg-red-50 text-[10px] text-red-800"
                >
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  {name}
                </Badge>
              ))
            ) : (
              <span className="text-[11px] text-slate-400">
                None classified yet
              </span>
            )}
          </div>
          <p className="mt-3 text-[10px] leading-4 text-slate-500">
            {analytics.classification.note}
          </p>
          {weakest && (
            <Button
              size="sm"
              variant="outline"
              className="mt-3 gap-1.5 rounded-none text-[11px]"
              onClick={() => onPracticeTopic(weakest.topicId, weakest.topicName)}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Practice “{weakest.topicName}”
            </Button>
          )}
        </div>

        <div className="border border-slate-200 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Versus your previous attempts
          </div>
          <p className="mt-1.5 text-[11px] leading-5 text-slate-600">
            {vsPrevious.note}
          </p>
          {percentDelta != null && (
            <div className="mt-2 flex items-center gap-2">
              <Badge
                variant="outline"
                className={cn(
                  'gap-1 rounded-none',
                  percentDelta >= 0
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-red-300 bg-red-50 text-red-700',
                )}
              >
                {percentDelta >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {percentDelta >= 0 ? '+' : ''}
                {Math.round(percentDelta)} points vs previous
              </Badge>
            </div>
          )}
          {analytics.previousAttempts.length > 0 && (
            <table className="mt-3 w-full text-left text-[11px]">
              <thead className="text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-1 font-semibold">Attempt</th>
                  <th className="py-1 font-semibold">Score %</th>
                  <th className="py-1 font-semibold">Accuracy</th>
                  <th className="py-1 font-semibold">Delta</th>
                </tr>
              </thead>
              <tbody>
                {analytics.previousAttempts.slice(-4).map((previous) => (
                  <tr key={previous.attemptId} className="border-t border-slate-100">
                    <td className="py-1 text-slate-600">
                      {new Date(previous.submittedAt).toLocaleDateString()}
                    </td>
                    <td className="py-1 tabular-nums text-slate-800">
                      {Math.round(previous.percent)}%
                    </td>
                    <td className="py-1 tabular-nums text-slate-800">
                      {previous.accuracy != null ? `${Math.round(previous.accuracy)}%` : '—'}
                    </td>
                    <td
                      className={cn(
                        'py-1 tabular-nums font-semibold',
                        previous.percentDelta >= 0 ? 'text-emerald-700' : 'text-red-700',
                      )}
                    >
                      {previous.percentDelta >= 0 ? '+' : ''}
                      {Math.round(previous.percentDelta)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-3 p-4 lg:grid-cols-2">
        <AnalysisChartFrame
          title="Performance over time"
          description="Your released attempts across all examinations (self-comparison)."
        >
          {progressData.length >= 2 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={progressData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" unit="%" />
                <Tooltip
                  contentStyle={{ borderRadius: 0, fontSize: 11, border: '1px solid #cbd5e1' }}
                  labelFormatter={(_label, payload) =>
                    payload && payload.length > 0 ? `${payload[0].payload.label}` : ''
                  }
                />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Line type="monotone" dataKey="percent" name="Score %" stroke="#0f766e" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#b45309" strokeWidth={2} strokeDasharray="5 3" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-center text-[11px] text-slate-400">
              Submit a second examination to see your progress line.
            </div>
          )}
        </AnalysisChartFrame>

        <AnalysisChartFrame
          title="Difficulty-wise performance"
          description="Accuracy and attempt rate per difficulty band."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={difficultyData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" unit="%" />
              <Tooltip contentStyle={{ borderRadius: 0, fontSize: 11, border: '1px solid #cbd5e1' }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="accuracy" name="Accuracy %" fill="#0f766e" radius={[0, 0, 0, 0]} />
              <Bar dataKey="attempt rate" name="Attempt rate %" fill="#b45309" radius={[0, 0, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </AnalysisChartFrame>

        <AnalysisChartFrame
          title="Question attempt distribution"
          description="Correct vs wrong vs skipped per section."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sectionData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" />
              <Tooltip contentStyle={{ borderRadius: 0, fontSize: 11, border: '1px solid #cbd5e1' }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="correct" name="Correct" stackId="dist" fill={ANALYSIS_COLORS.correct} />
              <Bar dataKey="attempted" name="Wrong / partial" stackId="dist" fill={ANALYSIS_COLORS.incorrect} />
              <Bar dataKey="skipped" name="Skipped" stackId="dist" fill={ANALYSIS_COLORS.unanswered} />
            </BarChart>
          </ResponsiveContainer>
        </AnalysisChartFrame>

        <AnalysisChartFrame
          title="Time allocation"
          description="Minutes spent per section (total, all questions)."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={timeData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" />
              <Tooltip contentStyle={{ borderRadius: 0, fontSize: 11, border: '1px solid #cbd5e1' }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="minutes" name="Minutes spent" fill="#334155" radius={[0, 0, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </AnalysisChartFrame>

        <AnalysisChartFrame
          title="Topic proficiency"
          description="Accuracy per topic in this attempt, weakest first (partial counts half)."
        >
          {topicData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topicData} layout="vertical" margin={{ top: 4, right: 16, left: 30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" unit="%" />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 9, fill: '#475569' }} stroke="#cbd5e1" />
                <Tooltip contentStyle={{ borderRadius: 0, fontSize: 11, border: '1px solid #cbd5e1' }} />
                <Bar dataKey="accuracy" name="Accuracy %" radius={[0, 0, 0, 0]}>
                  {topicData.map((topic, index) => (
                    <Cell
                      key={`${topic.name}-${index}`}
                      fill={topic.accuracy >= 70 ? '#047857' : topic.accuracy >= 50 ? '#b45309' : '#b91c1c'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-center text-[11px] text-slate-400">
              No topic labels were delivered with this paper.
            </div>
          )}
        </AnalysisChartFrame>

        <AnalysisChartFrame
          title="Attempt versus accuracy"
          description="Did you chase questions you could not convert?"
        >
          <table className="w-full text-left text-[11px]">
            <thead className="text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-1 font-semibold">Section</th>
                <th className="py-1 font-semibold">Attempted</th>
                <th className="py-1 font-semibold">Attempt rate</th>
                <th className="py-1 font-semibold">Accuracy</th>
                <th className="py-1 font-semibold">Avg time</th>
              </tr>
            </thead>
            <tbody>
              {analytics.sections.map((section) => (
                <tr key={section.sectionId} className="border-t border-slate-100">
                  <td className="py-1.5 text-slate-700">{section.sectionName}</td>
                  <td className="py-1.5 tabular-nums text-slate-700">
                    {section.attempted}/{section.questions}
                  </td>
                  <td className="py-1.5 tabular-nums text-slate-700">
                    {Math.round(section.attemptRate)}%
                  </td>
                  <td
                    className={cn(
                      'py-1.5 tabular-nums font-semibold',
                      section.accuracy >= 70
                        ? 'text-emerald-700'
                        : section.accuracy >= 40
                          ? 'text-amber-700'
                          : 'text-red-700',
                    )}
                  >
                    {Math.round(section.accuracy)}%
                  </td>
                  <td className="py-1.5 tabular-nums text-slate-700">
                    {section.avgTimeSec}s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AnalysisChartFrame>
      </div>
    </section>
  )
}

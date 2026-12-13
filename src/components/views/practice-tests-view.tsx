'use client'

/**
 * Practice Tests — unit-wise sectional CBT practice wired to the same
 * server-timed engine as the full mock papers (Prompt 5-7 machinery).
 *
 * The view shows every published unit-practice profile from the CBT
 * catalogue, grouped by paper and ordered by official syllabus unit.
 * Starting a test follows the standard candidate flow:
 * instructions -> runner -> result.
 */

import * as React from 'react'
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  GraduationCap,
  Library,
  RotateCcw,
  ShieldCheck,
  Target,
  Timer,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Breadcrumbs } from '@/components/shared/states'
import { storeCbtOrigin, storeCbtRoute, writeExamHash } from '@/lib/cbt/client'
import { formatClock, formatDuration } from '@/lib/cbt/status'
import type {
  CbtAvailability,
  CbtCatalogueEntry,
  CbtCatalogueResponse,
  CbtProfileSummary,
} from '@/lib/cbt/types'

function isUnitPracticeEntry(entry: CbtCatalogueEntry): boolean {
  return entry.profile.metadata?.unitPractice === true
}

function isUpcomingPractice(entry: {
  profile: CbtProfileSummary
  availability: CbtAvailability
}): boolean {
  return entry.profile.metadata?.unitPractice === true
}

function practicePaperOf(
  profile: CbtProfileSummary,
): 'I' | 'II' | null {
  const paper = profile.metadata?.practicePaper
  return paper === 'I' || paper === 'II' ? paper : null
}

function unitOrderOf(profile: CbtProfileSummary): number {
  const order = profile.metadata?.practiceUnitOrder
  return typeof order === 'number' ? order : 99
}

function RequirementBar({ requirement }: { requirement: CbtAvailability['requirements'][number] }) {
  const percent =
    requirement.required > 0
      ? Math.min(100, (requirement.available / requirement.required) * 100)
      : 0
  const complete = requirement.available >= requirement.required
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[11px]">
        <span className="text-slate-700">{requirement.label}</span>
        <span
          className={cn(
            'shrink-0 font-semibold tabular-nums',
            complete ? 'text-emerald-700' : 'text-slate-600',
          )}
        >
          {requirement.available}/{requirement.required}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full bg-slate-200">
        <div
          className={cn('h-full', complete ? 'bg-emerald-700' : 'bg-slate-600')}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

function PracticeUnitCard({
  entry,
  onStart,
  onResume,
}: {
  entry: CbtCatalogueEntry
  onStart: (profileCode: string) => void
  onResume: (attemptId: string) => void
}) {
  const { profile, activeAttempt } = entry
  const unitCode =
    typeof profile.metadata?.practiceUnit === 'string'
      ? profile.metadata.practiceUnit
      : profile.code
  const unitName =
    typeof profile.metadata?.practiceUnitName === 'string'
      ? profile.metadata.practiceUnitName
      : profile.name

  return (
    <article className="flex flex-col border border-slate-300 bg-white">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] font-semibold tracking-wide text-slate-500">
              {unitCode}
            </span>
            <Badge
              variant="outline"
              className="rounded-none border-teal-300 bg-teal-50 text-[10px] text-teal-800"
            >
              Sectional practice
            </Badge>
          </div>
          <h4 className="mt-1 text-sm font-semibold leading-tight text-slate-900">
            {unitName}
          </h4>
          <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
            Server-timed CBT session · No negative marking
          </p>
        </div>
        <div className="shrink-0 text-right text-[11px] leading-5 text-slate-600">
          <div className="font-semibold text-slate-900">
            {profile.totalQuestions} Q · {profile.totalMarks} marks
          </div>
          <div>{formatDuration(profile.durationMinutes * 60)}</div>
        </div>
      </div>
      <div className="mt-auto border-t border-slate-200 px-4 py-2.5">
        {activeAttempt ? (
          <Button
            size="sm"
            onClick={() => onResume(activeAttempt.id)}
            className="w-full gap-1.5 rounded-none bg-amber-600 text-white hover:bg-amber-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Resume · {formatClock(activeAttempt.remainingSec)} left
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() => onStart(profile.code)}
            className="w-full gap-1.5 rounded-none bg-slate-900 text-white hover:bg-slate-800"
          >
            Start practice test
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </article>
  )
}

function InPreparationCard({
  profile,
  availability,
}: {
  profile: CbtProfileSummary
  availability: CbtAvailability
}) {
  const unitCode =
    typeof profile.metadata?.practiceUnit === 'string'
      ? profile.metadata.practiceUnit
      : profile.code
  const unitName =
    typeof profile.metadata?.practiceUnitName === 'string'
      ? profile.metadata.practiceUnitName
      : profile.name
  return (
    <article className="flex flex-col border border-dashed border-slate-300 bg-slate-50">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] font-semibold tracking-wide text-slate-500">
            {unitCode}
          </span>
          <Badge
            variant="outline"
            className="rounded-none border-amber-300 bg-amber-50 text-[10px] text-amber-900"
          >
            Content in preparation
          </Badge>
        </div>
        <h4 className="mt-1 text-sm font-semibold leading-tight text-slate-900">
          {unitName}
        </h4>
      </div>
      <div className="flex-1 space-y-2.5 px-4 py-3">
        {availability.requirements.map((requirement) => (
          <RequirementBar key={requirement.label} requirement={requirement} />
        ))}
        {availability.note && (
          <p className="border-t border-slate-200 pt-2 text-[11px] leading-5 text-slate-600">
            {availability.note}
          </p>
        )}
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <AlertTriangle className="h-3.5 w-3.5" />
          The start control appears once the paper can be assembled.
        </div>
      </div>
    </article>
  )
}

function PaperGroup({
  title,
  icon: Icon,
  description,
  children,
}: {
  title: string
  icon: React.ElementType
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="mt-8" aria-label={title}>
      <div className="mb-3 flex items-baseline gap-2">
        <Icon className="h-4 w-4 text-slate-600" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
          {title}
        </h2>
        <span className="text-[11px] text-slate-500">{description}</span>
      </div>
      {children}
    </section>
  )
}

export function PracticeTestsView() {
  const navigate = useAppStore((s) => s.navigate)
  const [catalogue, setCatalogue] = React.useState<CbtCatalogueResponse | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .exams()
      .then((response) => {
        if (!cancelled) setCatalogue(response)
      })
      .catch((loadError: unknown) => {
        if (cancelled) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'The practice test catalogue could not be loaded.',
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const openInstructions = React.useCallback(
    (profileCode: string) => {
      storeCbtOrigin('practice-tests')
      const route = {
        kind: 'instructions' as const,
        id: profileCode,
        profileCode,
      }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-instructions', { profileCode, origin: 'practice-tests' })
    },
    [navigate],
  )

  const resumeAttempt = React.useCallback(
    (attemptId: string) => {
      storeCbtOrigin('practice-tests')
      const route = { kind: 'runner' as const, id: attemptId }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-runner', { attemptId, origin: 'practice-tests' })
    },
    [navigate],
  )

  const entries = catalogue?.entries ?? []
  const upcoming = catalogue?.upcoming ?? []
  const practiceEntries = entries.filter(isUnitPracticeEntry)
  const upcomingPractice = upcoming.filter(isUpcomingPractice)

  const paperOne = practiceEntries
    .filter((entry) => practicePaperOf(entry.profile) === 'I')
    .sort((left, right) => unitOrderOf(left.profile) - unitOrderOf(right.profile))
  const paperTwo = practiceEntries
    .filter((entry) => practicePaperOf(entry.profile) === 'II')
    .sort((left, right) => unitOrderOf(left.profile) - unitOrderOf(right.profile))

  const upcomingPaperOne = upcomingPractice
    .filter((entry) => practicePaperOf(entry.profile) === 'I')
    .sort((left, right) => unitOrderOf(left.profile) - unitOrderOf(right.profile))
  const upcomingPaperTwo = upcomingPractice
    .filter((entry) => practicePaperOf(entry.profile) === 'II')
    .sort((left, right) => unitOrderOf(left.profile) - unitOrderOf(right.profile))

  const totalPractice = practiceEntries.length
  const activeCount = practiceEntries.filter(
    (entry) => entry.activeAttempt !== null,
  ).length

  return (
    <div className="mx-auto max-w-[1800px] px-4 py-8 sm:px-6">
      <Breadcrumbs
        items={[
          { label: 'Home', onClick: () => navigate('home') },
          { label: 'Practice Tests' },
        ]}
      />
      <div className="mb-6">
        <div className="mb-1 flex items-center gap-2">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
            <ClipboardCheck className="h-4 w-4" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Practice Tests</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Unit-wise sectional practice on the real computer-based testing
          interface — server-timed sessions, question palettes and instant
          scoring. Focus one official syllabus unit at a time.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-40 w-full rounded-none" />
          ))}
        </div>
      ) : error ? (
        <div className="border border-red-200 bg-red-50 px-4 py-6 text-center">
          <AlertTriangle className="mx-auto h-6 w-6 text-red-600" />
          <p className="mt-2 text-sm font-medium text-red-900">
            Practice test catalogue unavailable
          </p>
          <p className="mx-auto mt-1 max-w-xl text-xs text-red-800">{error}</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-3 rounded-none"
            onClick={() => setReloadKey((value) => value + 1)}
          >
            Try again
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-slate-500" />
                <strong className="font-semibold text-slate-900 tabular-nums">
                  {totalPractice}
                </strong>{' '}
                practice tests ready
              </span>
              {activeCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                  <strong className="font-semibold text-amber-700 tabular-nums">
                    {activeCount}
                  </strong>{' '}
                  in progress
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                Same engine as the full mock papers
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="rounded-none"
              onClick={() => navigate('mock-tests')}
            >
              <Timer className="h-3.5 w-3.5" />
              Full-length mock tests
            </Button>
          </div>

          {totalPractice === 0 && upcomingPractice.length === 0 ? (
            <div className="mt-6 border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center">
              <ClipboardCheck className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-800">
                No sectional practice tests published yet
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                Unit-wise practice profiles are being prepared. Meanwhile, you
                can practise individual questions in{' '}
                <button
                  className="font-medium text-slate-900 underline"
                  onClick={() => navigate('practice')}
                >
                  question bank practice
                </button>{' '}
                or attempt a{' '}
                <button
                  className="font-medium text-slate-900 underline"
                  onClick={() => navigate('mock-tests')}
                >
                  full-length mock test
                </button>
                .
              </p>
            </div>
          ) : (
            <>
              <PaperGroup
                title="Paper I — Teaching & Research Aptitude"
                icon={GraduationCap}
                description="Official units U01–U10 · 2 marks per question"
              >
                {paperOne.length > 0 || upcomingPaperOne.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {paperOne.map((entry) => (
                      <PracticeUnitCard
                        key={entry.profile.code}
                        entry={entry}
                        onStart={openInstructions}
                        onResume={resumeAttempt}
                      />
                    ))}
                    {upcomingPaperOne.map((entry) => (
                      <InPreparationCard
                        key={entry.profile.code}
                        profile={entry.profile}
                        availability={entry.availability}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Paper I practice profiles are not published yet.
                  </p>
                )}
              </PaperGroup>

              <PaperGroup
                title="Paper II — Computer Science & Applications"
                icon={Library}
                description="Official units U01–U10 · 2 marks per question"
              >
                {paperTwo.length > 0 || upcomingPaperTwo.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {paperTwo.map((entry) => (
                      <PracticeUnitCard
                        key={entry.profile.code}
                        entry={entry}
                        onStart={openInstructions}
                        onResume={resumeAttempt}
                      />
                    ))}
                    {upcomingPaperTwo.map((entry) => (
                      <InPreparationCard
                        key={entry.profile.code}
                        profile={entry.profile}
                        availability={entry.availability}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Paper II practice profiles are not published yet.
                  </p>
                )}
              </PaperGroup>
            </>
          )}

          <div className="mt-10 border border-slate-200 bg-white px-4 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Other ways to practise
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                onClick={() => navigate('practice')}
                className="group flex items-start gap-3 border border-slate-200 px-4 py-3 text-left hover:border-slate-400"
              >
                <Target className="mt-0.5 h-4 w-4 text-slate-600" />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Question bank practice
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-600">
                    Topic-wise questions with instant feedback after every
                    answer.
                  </span>
                </span>
                <ArrowRight className="ml-auto mt-1 h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                onClick={() => navigate('mock-tests')}
                className="group flex items-start gap-3 border border-slate-200 px-4 py-3 text-left hover:border-slate-400"
              >
                <Timer className="mt-0.5 h-4 w-4 text-slate-600" />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Full-length mock tests
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-600">
                    Complete official-pattern papers with the full 180-minute
                    clock.
                  </span>
                </span>
                <ArrowRight className="ml-auto mt-1 h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

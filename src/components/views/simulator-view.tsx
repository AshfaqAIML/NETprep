'use client'

/**
 * CBT Simulator (Prompt 17) — the exam-centre-style full-length simulation
 * mode.
 *
 * This view owns everything that happens BEFORE a simulation starts:
 *
 *   1. the candidate welcome screen (NETPrep branding, greeting, disclaimer);
 *   2. the examination instructions;
 *   3. the exam pattern;
 *   4. the time and marks details;
 *   5. the system compatibility check;
 *   6. the explicit confirmation before starting.
 *
 * Once the candidate confirms, the very same production engine takes over:
 * the profile code is posted to /api/exams/attempts (the single start
 * endpoint every mock test uses), and the regular exam runner — server-
 * controlled countdown, question palette, navigation controls, answer
 * saving, clear response, mark for review, section switching, on-screen
 * calculator, connection status, examination summary — runs the paper with
 * the standard evaluator and result pipeline. The simulator deliberately
 * has no separate in-exam implementation.
 */

import * as React from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Info,
  LayoutList,
  Loader2,
  MonitorCheck,
  MonitorPlay,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { storeCbtOrigin, storeCbtRoute, writeExamHash } from '@/lib/cbt/client'
import {
  evaluateSystemChecks,
  probeSystemChecks,
} from '@/lib/cbt/system-check'
import type {
  CbtSimulatorCatalogueResponse,
  CbtSimulatorProfileCard,
  CbtSimulatorProfileDetail,
  CbtSystemCheckFacts,
  CbtSystemCheckReport,
} from '@/lib/cbt/types'

/** The pre-exam steps every simulation walks through, in order. */
type GateStep = 1 | 2 | 3 | 4 | 5

const STEP_LABELS: Record<GateStep, string> = {
  1: 'Instructions',
  2: 'Exam pattern',
  3: 'Time & marks',
  4: 'System check',
  5: 'Confirmation',
}

const STEP_ICONS: Record<GateStep, React.ComponentType<{ className?: string }>> = {
  1: ClipboardList,
  2: LayoutList,
  3: Clock,
  4: MonitorCheck,
  5: CheckCircle2,
}

const RESPONSE_LABELS: Record<string, string> = {
  single: 'MCQ',
  multiple: 'MSQ',
  numeric: 'NAT',
}

function formatMarks(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

/* ------------------------------------------------------------------ */
/* Landing pieces                                                      */
/* ------------------------------------------------------------------ */

function DisclaimerPanel({ lines }: { lines: string[] }) {
  return (
    <div className="border border-amber-300 bg-amber-50 p-4">
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="space-y-1">
          {lines.map((line) => (
            <p key={line} className="text-sm leading-relaxed text-amber-900">
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}

function RequirementRow({
  label,
  required,
  available,
}: {
  label: string
  required: number
  available: number
}) {
  const percent =
    required > 0 ? Math.min(100, (available / required) * 100) : 0
  const complete = available >= required
  return (
    <div className="text-xs">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-slate-600">{label}</span>
        <span
          className={cn(
            'shrink-0 font-semibold tabular-nums',
            complete ? 'text-emerald-700' : 'text-amber-700',
          )}
        >
          {available}/{required}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full bg-slate-200">
        <div
          className={cn('h-full', complete ? 'bg-emerald-600' : 'bg-amber-500')}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

function SimulatorProfileCard({
  card,
  onOpen,
  onResume,
}: {
  card: CbtSimulatorProfileCard
  onOpen: (code: string) => void
  onResume: (attemptId: string) => void
}) {
  const blocked = !card.availability.available && card.activeAttempt === null
  return (
    <div className="flex h-full flex-col border border-slate-300 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {card.shortTitle}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">{card.title}</p>
        </div>
        <Badge variant="outline" className="shrink-0 border-slate-300 text-slate-600">
          {card.family === 'UGC_NET' ? 'NTA pattern' : 'GATE pattern'}
        </Badge>
      </div>

      <p className="mt-3 text-sm text-slate-600">{card.tagline}</p>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="border border-slate-200 bg-slate-50 p-2">
          <dt className="text-slate-500">Questions</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900">
            {card.totalQuestions}
          </dd>
        </div>
        <div className="border border-slate-200 bg-slate-50 p-2">
          <dt className="text-slate-500">Minutes</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900">
            {card.durationMinutes}
          </dd>
        </div>
        <div className="border border-slate-200 bg-slate-50 p-2">
          <dt className="text-slate-500">Marks</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900">
            {card.totalMarks}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <Badge variant="secondary" className="font-normal">
          {card.questionTypes.map((type) => RESPONSE_LABELS[type] ?? type).join(' · ')}
        </Badge>
        <Badge
          variant="secondary"
          className={cn(
            'font-normal',
            card.negativeMarking ? 'text-amber-800' : 'text-emerald-800',
          )}
        >
          {card.negativeMarking ? 'Negative marking' : 'No negative marking'}
        </Badge>
      </div>

      {blocked && card.availability.requirements.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium text-amber-800">
            Content shortfall — the full paper cannot be assembled yet:
          </p>
          {card.availability.requirements.map((requirement) => (
            <RequirementRow
              key={requirement.label}
              label={requirement.label}
              required={requirement.required}
              available={requirement.available}
            />
          ))}
        </div>
      )}
      {blocked && card.availability.requirements.length === 0 && (
        <p className="mt-4 text-xs text-amber-800">
          {card.availability.note ?? 'This simulation is currently unavailable.'}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
        <Button
          size="sm"
          onClick={() => onOpen(card.code)}
          className="gap-1.5 rounded-none"
        >
          View simulation
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        {card.activeAttempt !== null && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onResume(card.activeAttempt!.id)}
            className="gap-1.5 rounded-none"
          >
            <Play className="h-3.5 w-3.5" />
            Resume in progress
          </Button>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* System check step                                                   */
/* ------------------------------------------------------------------ */

const STATUS_STYLES: Record<string, { icon: React.ComponentType<{ className?: string }>; className: string }> = {
  pass: { icon: CheckCircle2, className: 'text-emerald-700' },
  warn: { icon: AlertTriangle, className: 'text-amber-600' },
  fail: { icon: AlertTriangle, className: 'text-red-700' },
}

function SystemCheckList({ report }: { report: CbtSystemCheckReport }) {
  return (
    <ul className="divide-y divide-slate-200 border border-slate-300 bg-white">
      {report.checks.map((check) => {
        const style = STATUS_STYLES[check.status] ?? STATUS_STYLES.warn
        const Icon = style.icon
        return (
          <li key={check.id} className="flex items-start gap-3 p-3">
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.className)} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-slate-900">
                  {check.label}
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    'h-4 rounded-none px-1 text-[10px] uppercase',
                    check.status === 'pass' && 'border-emerald-300 text-emerald-700',
                    check.status === 'warn' && 'border-amber-300 text-amber-700',
                    check.status === 'fail' && 'border-red-300 text-red-700',
                  )}
                >
                  {check.status === 'pass' ? 'OK' : check.status === 'warn' ? 'Warning' : 'Failed'}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {check.detail}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/* ------------------------------------------------------------------ */
/* Fact tables for the pattern / time-and-marks steps                  */
/* ------------------------------------------------------------------ */

function FactTable({
  facts,
}: {
  facts: Array<{ label: string; value: string }>
}) {
  return (
    <dl className="divide-y divide-slate-200 border border-slate-300 bg-white text-sm">
      {facts.map((fact) => (
        <div key={fact.label} className="grid grid-cols-[220px_1fr]">
          <dt className="border-r border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700">
            {fact.label}
          </dt>
          <dd className="px-3 py-2 text-slate-800">{fact.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function SectionTable({
  sections,
}: {
  sections: Array<{
    id: string
    code: string
    name: string
    questionCount: number | null
    marks: number
    questionTypes: string[]
  }>
}) {
  return (
    <div className="overflow-x-auto border border-slate-300 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-300 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="px-3 py-2 font-medium">Section</th>
            <th className="px-3 py-2 font-medium">Name</th>
            <th className="px-3 py-2 text-right font-medium">Questions</th>
            <th className="px-3 py-2 text-right font-medium">Marks</th>
            <th className="px-3 py-2 font-medium">Formats</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-slate-800">
          {sections.map((section) => (
            <tr key={section.id}>
              <td className="px-3 py-2 font-medium">{section.code}</td>
              <td className="px-3 py-2">{section.name}</td>
              <td className="px-3 py-2 text-right tabular-nums">
                {section.questionCount ?? '—'}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatMarks(section.marks)}
              </td>
              <td className="px-3 py-2">
                {section.questionTypes
                  .map((type) => RESPONSE_LABELS[type] ?? type)
                  .join(', ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

function Stepper({
  step,
  onJump,
}: {
  step: GateStep
  onJump: (step: GateStep) => void
}) {
  const steps: GateStep[] = [1, 2, 3, 4, 5]
  return (
    <ol className="flex flex-wrap items-center gap-1">
      {steps.map((candidate, index) => {
        const Icon = STEP_ICONS[candidate]
        const state =
          candidate === step
            ? 'current'
            : candidate < step
              ? 'done'
              : 'upcoming'
        return (
          <li key={candidate} className="flex items-center">
            <button
              type="button"
              onClick={() => onJump(candidate)}
              className={cn(
                'flex items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors',
                state === 'current' && 'border-blue-800 bg-blue-50 text-blue-900',
                state === 'done' &&
                  'border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                state === 'upcoming' &&
                  'border-slate-200 bg-slate-50 text-slate-400',
              )}
            >
              {state === 'done' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Icon className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{STEP_LABELS[candidate]}</span>
              <span className="sm:hidden">{candidate}</span>
            </button>
            {index < steps.length - 1 && (
              <ChevronRight className="mx-0.5 h-3.5 w-3.5 text-slate-400" />
            )}
          </li>
        )
      })}
    </ol>
  )
}

/* ------------------------------------------------------------------ */
/* View                                                               */
/* ------------------------------------------------------------------ */

export function CbtSimulatorView() {
  const navigate = useAppStore((state) => state.navigate)
  const viewParams = useAppStore((state) => state.viewParams)

  const [catalogue, setCatalogue] = React.useState<CbtSimulatorCatalogueResponse | null>(null)
  const [catalogueLoading, setCatalogueLoading] = React.useState(true)
  const [catalogueError, setCatalogueError] = React.useState<string | null>(null)
  /** Deep-link profile code (?code=…) held until the catalogue loads. */
  const [pendingDeepLink, setPendingDeepLink] = React.useState<string | null>(
    typeof viewParams?.code === 'string' ? viewParams.code : null,
  )

  const [gateData, setGateData] = React.useState<CbtSimulatorProfileDetail | null>(null)
  const [gateLoading, setGateLoading] = React.useState(false)
  const [gateError, setGateError] = React.useState<string | null>(null)

  const [step, setStep] = React.useState<GateStep>(1)
  const [facts, setFacts] = React.useState<CbtSystemCheckFacts | null>(null)
  const [probing, setProbing] = React.useState(false)
  const [acknowledged, setAcknowledged] = React.useState(false)
  const [starting, setStarting] = React.useState(false)
  const [startError, setStartError] = React.useState<string | null>(null)

  const report = React.useMemo(
    () => (facts ? evaluateSystemChecks(facts) : null),
    [facts],
  )

  const loadCatalogue = React.useCallback(() => {
    setCatalogueLoading(true)
    setCatalogueError(null)
    api
      .simulatorCatalogue()
      .then((response) => setCatalogue(response))
      .catch((error: unknown) => {
        setCatalogueError(
          error instanceof Error
            ? error.message
            : 'The simulator could not be loaded.',
        )
      })
      .finally(() => setCatalogueLoading(false))
  }, [])

  React.useEffect(() => {
    loadCatalogue()
  }, [loadCatalogue])

  const runChecks = React.useCallback(async () => {
    setProbing(true)
    try {
      const probed = await probeSystemChecks()
      setFacts(probed)
    } finally {
      setProbing(false)
    }
  }, [])

  const openGate = React.useCallback(
    (code: string) => {
      setGateLoading(true)
      setGateError(null)
      setGateData(null)
      setStep(1)
      setAcknowledged(false)
      setFacts(null)
      setStartError(null)
      api
        .simulatorProfile(code)
        .then((response) => setGateData(response))
        .catch((error: unknown) => {
          setGateError(
            error instanceof Error
              ? error.message
              : 'This simulation could not be loaded.',
          )
        })
        .finally(() => setGateLoading(false))
    },
    [],
  )

  // Deep link: ?code= opens the gate for that profile directly once the
  // catalogue has confirmed the simulator is reachable.
  React.useEffect(() => {
    if (pendingDeepLink && catalogue) {
      openGate(pendingDeepLink)
      setPendingDeepLink(null)
    }
  }, [catalogue, pendingDeepLink, openGate])

  const backToLanding = React.useCallback(() => {
    setGateData(null)
    setGateError(null)
    setStep(1)
    setAcknowledged(false)
    setStartError(null)
  }, [])

  /** Enter the regular exam runner — the same engine mock tests use. */
  const enterRunner = React.useCallback(
    (attemptId: string, profileCode: string) => {
      const route = { kind: 'runner' as const, id: attemptId, profileCode }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-runner', { attemptId })
    },
    [navigate],
  )

  const start = React.useCallback(async () => {
    if (!gateData || starting) return
    setStarting(true)
    setStartError(null)
    try {
      storeCbtOrigin('cbt-simulator')
      const payload = await api.startExam(gateData.code)
      enterRunner(payload.attempt.id, gateData.code)
    } catch (error) {
      setStartError(
        error instanceof Error
          ? error.message
          : 'The simulation could not be started.',
      )
      setStarting(false)
    }
  }, [enterRunner, gateData, starting])

  const resume = React.useCallback(
    (attemptId: string) => {
      storeCbtOrigin('cbt-simulator')
      const profileCode = gateData?.code ?? ''
      enterRunner(attemptId, profileCode)
    },
    [enterRunner, gateData],
  )

  // Run the system probe whenever the candidate arrives at step 4.
  React.useEffect(() => {
    if (step === 4 && facts === null && !probing) {
      void runChecks()
    }
  }, [facts, probing, runChecks, step])

  const goNext = React.useCallback(() => {
    setStep((current) => Math.min(5, current + 1) as GateStep)
  }, [])

  const goBack = React.useCallback(() => {
    setStep((current) => Math.max(1, current - 1) as GateStep)
  }, [])

  /* ---------------------------------------------------------------- */

  if (catalogueLoading) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    )
  }

  if (catalogueError || !catalogue) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-8">
        <div className="mx-auto max-w-3xl border border-slate-300 bg-white p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Simulator unavailable
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {catalogueError ?? 'The simulator could not be loaded.'}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('mock-tests')} className="gap-1.5 rounded-none">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Mock Tests
            </Button>
            <Button size="sm" onClick={loadCatalogue} className="rounded-none">
              Try again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  /* ------------------------- Landing ---------------------------- */

  if (!gateData && !gateLoading && !gateError) {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-900">
        <header className="border-b border-slate-300 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center border border-blue-900 bg-blue-50">
                  <MonitorPlay className="h-5 w-5 text-blue-900" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold leading-tight">
                    {catalogue.welcome.title}
                  </h1>
                  <p className="text-xs text-slate-500">
                    Full-length, exam-centre-style computer-based practice
                  </p>
                </div>
              </div>
              <div className="text-right text-xs">
                <p className="font-medium text-slate-800">{catalogue.candidate.name}</p>
                <p className="text-slate-500">Candidate ID {catalogue.candidate.id}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
          <section className="border border-slate-300 bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Candidate welcome
            </h2>
            <div className="mt-3 space-y-2">
              {catalogue.welcome.intro.map((line) => (
                <p key={line} className="text-sm leading-relaxed text-slate-700">
                  {line}
                </p>
              ))}
            </div>
          </section>

          <DisclaimerPanel lines={catalogue.welcome.disclaimer} />

          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Simulation profiles
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {catalogue.profiles.map((card) => (
                <SimulatorProfileCard
                  key={card.code}
                  card={card}
                  onOpen={openGate}
                  onResume={(attemptId) => {
                    storeCbtOrigin('cbt-simulator')
                    enterRunner(attemptId, card.code)
                  }}
                />
              ))}
            </div>
          </section>

          <section className="border border-slate-300 bg-white p-5 text-sm text-slate-600">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              What the simulation covers
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                Before: welcome, instructions, exam pattern, time &amp; marks details, system compatibility check and a start confirmation.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                During: server-controlled countdown, question palette, navigation controls, answer saving, clear response, mark for review and section switching.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                Formats: MCQ, MSQ and NAT as the profile demands, with the on-screen virtual calculator where the pattern provides one.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                At the end: examination summary with unanswered and marked counts, submission confirmation and automatic finalization at expiry.
              </li>
            </ul>
            <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-500">
              Simulations run on the same examination engine as every NETPrep
              mock test — identical session model, answer persistence,
              evaluator and scored review.
            </p>
          </section>
        </main>
      </div>
    )
  }

  /* -------------------------- Gate ------------------------------ */

  if (gateLoading) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    )
  }

  if (gateError || !gateData) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-8">
        <div className="mx-auto max-w-3xl border border-slate-300 bg-white p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Simulation unavailable
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {gateError ?? 'This simulation could not be loaded.'}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={backToLanding} className="gap-1.5 rounded-none">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to simulator
            </Button>
            <Button size="sm" onClick={loadCatalogue} className="rounded-none">
              Try again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const { detail } = gateData
  const { profile, availability, candidate, activeAttempt } = detail
  const canStart = availability.available || activeAttempt !== null
  const startBlocked =
    starting ||
    !acknowledged ||
    (step === 5 && (report === null || probing || !report.canStart)) ||
    !canStart

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-300 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center border border-blue-900 bg-blue-50">
                <MonitorPlay className="h-5 w-5 text-blue-900" />
              </div>
              <div>
                <h1 className="text-base font-semibold leading-tight">
                  {profile.name}
                </h1>
                <p className="text-xs text-slate-500">
                  NETPrep CBT Simulator · pre-examination steps
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-medium text-slate-800">{candidate.name}</p>
              <p className="text-slate-500">Candidate ID {candidate.id}</p>
            </div>
          </div>
          <div className="mt-3 border-t border-slate-200 pt-3">
            <Stepper
              step={step}
              onJump={(target) => setStep(target)}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        {/* Step 1 — examination instructions */}
        {step === 1 && (
          <section className="border border-slate-300 bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Examination instructions
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
              {gateData.instructions.map((instruction) => (
                <li key={instruction}>{instruction}</li>
              ))}
            </ol>
            <p className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500">
              These instructions are the profile&apos;s frozen examination
              instructions — the same text delivered before every attempt on
              this paper.
            </p>
          </section>
        )}

        {/* Step 2 — exam pattern */}
        {step === 2 && (
          <section className="space-y-4">
            <div className="border border-slate-300 bg-white p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Exam pattern
              </h2>
              <div className="mt-3">
                <FactTable facts={gateData.patternFacts} />
              </div>
            </div>
            <SectionTable sections={profile.sections} />
          </section>
        )}

        {/* Step 3 — time and marks details */}
        {step === 3 && (
          <section className="space-y-4">
            <div className="border border-slate-300 bg-white p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Time and marks details
              </h2>
              <div className="mt-3">
                <FactTable facts={gateData.timeAndMarksFacts} />
              </div>
            </div>
            <div className="border border-slate-300 bg-white p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Marking scheme
              </h3>
              <div className="mt-3">
                <FactTable
                  facts={[
                    { label: 'Total questions', value: String(profile.totalQuestions) },
                    { label: 'Total marks', value: String(profile.totalMarks) },
                    {
                      label: 'Session',
                      value: `${profile.durationMinutes} minutes, no break`,
                    },
                    {
                      label: 'Negative marking',
                      value: profile.marking.incorrect.single.mode === 'none'
                        ? 'No negative marking on this paper'
                        : 'MCQ penalty as a fraction of the question marks; MSQ and NAT carry no penalty',
                    },
                  ]}
                />
              </div>
            </div>
          </section>
        )}

        {/* Step 4 — system compatibility check */}
        {step === 4 && (
          <section className="space-y-4">
            <div className="border border-slate-300 bg-white p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                System compatibility check
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Your environment is checked the way an exam centre verifies a
                workstation before letting a candidate in. Failed required
                checks block the start; warnings do not — the paper timer is
                controlled by the server either way.
              </p>
            </div>
            {probing && (
              <div className="flex items-center gap-2 border border-slate-300 bg-white p-4 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking your system…
              </div>
            )}
            {!probing && report && <SystemCheckList report={report} />}
            {!probing && report && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void runChecks()}
                className="gap-1.5 rounded-none"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Re-run checks
              </Button>
            )}
          </section>
        )}

        {/* Step 5 — confirmation before starting */}
        {step === 5 && (
          <section className="space-y-4">
            <div className="border border-slate-300 bg-white p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Confirmation before starting
              </h2>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div className="border border-slate-200 bg-slate-50 p-3 text-center">
                  <dt className="text-xs text-slate-500">Questions</dt>
                  <dd className="mt-1 text-lg font-semibold text-slate-900">
                    {profile.totalQuestions}
                  </dd>
                </div>
                <div className="border border-slate-200 bg-slate-50 p-3 text-center">
                  <dt className="text-xs text-slate-500">Minutes</dt>
                  <dd className="mt-1 text-lg font-semibold text-slate-900">
                    {profile.durationMinutes}
                  </dd>
                </div>
                <div className="border border-slate-200 bg-slate-50 p-3 text-center">
                  <dt className="text-xs text-slate-500">Marks</dt>
                  <dd className="mt-1 text-lg font-semibold text-slate-900">
                    {profile.totalMarks}
                  </dd>
                </div>
                <div className="border border-slate-200 bg-slate-50 p-3 text-center">
                  <dt className="text-xs text-slate-500">Session</dt>
                  <dd className="mt-1 text-lg font-semibold text-slate-900">
                    Single
                  </dd>
                </div>
              </dl>

              {!canStart && (
                <div className="mt-4 space-y-2 border border-amber-300 bg-amber-50 p-3">
                  <p className="text-sm font-medium text-amber-900">
                    This simulation cannot be started yet.
                  </p>
                  {availability.requirements.map((requirement) => (
                    <RequirementRow
                      key={requirement.label}
                      label={requirement.label}
                      required={requirement.required}
                      available={requirement.available}
                    />
                  ))}
                  {availability.note && (
                    <p className="text-xs text-amber-800">{availability.note}</p>
                  )}
                </div>
              )}

              {activeAttempt !== null && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-blue-300 bg-blue-50 p-3">
                  <p className="text-sm text-blue-900">
                    You already have this simulation in progress.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => resume(activeAttempt.id)}
                    className="gap-1.5 rounded-none"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Resume simulation
                  </Button>
                </div>
              )}

              <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
                <Checkbox
                  checked={acknowledged}
                  onCheckedChange={(value) => setAcknowledged(value === true)}
                  className="mt-0.5"
                />
                <span>
                  I have read the examination instructions, the exam pattern and
                  the time and marks details, my system passed the compatibility
                  check, and I am ready to begin this full-length, timed
                  simulation.
                </span>
              </label>

              <DisclaimerPanel lines={gateData.welcome.disclaimer} />

              {startError && (
                <div className="mt-4 flex items-start gap-2 border border-red-300 bg-red-50 p-3 text-sm text-red-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{startError}</span>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  onClick={() => void start()}
                  disabled={startBlocked}
                  className="gap-2 rounded-none"
                >
                  {starting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  {activeAttempt !== null
                    ? 'Resume full simulation'
                    : 'I am ready to begin'}
                </Button>
                <p className="text-xs text-slate-500">
                  The paper starts immediately with the server-controlled
                  countdown; it is finalized automatically when the time ends.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Gate footer navigation */}
        <div className="flex items-center justify-between border border-slate-300 bg-white px-4 py-3">
          <Button
            variant="outline"
            size="sm"
            onClick={step === 1 ? backToLanding : goBack}
            className="gap-1.5 rounded-none"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {step === 1 ? 'Back to simulator' : 'Back'}
          </Button>
          {step < 5 && (
            <Button
              size="sm"
              onClick={goNext}
              className="gap-1.5 rounded-none"
            >
              Continue
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          )}
          {step === 5 && (
            <p className="text-xs text-slate-500">
              Step {step} of 5 — {STEP_LABELS[step]}
            </p>
          )}
        </div>

        <div className="flex items-start gap-2 text-xs text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            NETPrep CBT Simulator — a NETPrep practice environment following
            publicly documented official exam patterns; not an official NTA or
            GATE examination system.
          </p>
        </div>
      </main>
    </div>
  )
}

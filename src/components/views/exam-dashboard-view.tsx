'use client'

import * as React from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Gauge,
  GraduationCap,
  History,
  Layers,
  LineChart as LineChartIcon,
  ListChecks,
  Play,
  RotateCcw,
  Target,
  Timer,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserPlus,
} from 'lucide-react'
import {
  CartesianGrid,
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
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Breadcrumbs } from '@/components/shared/states'
import { AdaptiveInsightsPanel } from '@/components/shared/adaptive-insights-panel'
import {
  storeCbtOrigin,
  storeCbtRoute,
  writeExamHash,
} from '@/lib/cbt/client'
import { formatDuration } from '@/lib/cbt/status'
import { toast } from 'sonner'
import type {
  CbtCandidateDashboardResponse,
  CbtDashboardExamCard,
  CbtHistoryEntry,
  CbtRevisionRecommendation,
  CbtSubjectPerformance,
  CbtTopicPerformance,
  CbtTypePerformance,
} from '@/lib/cbt/types'

// ---------------------------------------------------------------------------
// Small presentation helpers
// ---------------------------------------------------------------------------

function percentLabel(value: number | null, placeholder = '—'): string {
  return value == null ? placeholder : `${Math.round(value)}%`
}

function familyLabel(family: string): string {
  return family.replace(/_/g, ' ')
}

function typeLabel(type: string): string {
  if (type === 'multiple') return 'MSQ'
  if (type === 'numeric') return 'NAT'
  return 'MCQ'
}

function statusBadge(entry: CbtHistoryEntry): {
  label: string
  className: string
} {
  if (entry.status === 'in_progress') {
    return {
      label: 'In progress',
      className: 'border-amber-300 bg-amber-50 text-amber-800',
    }
  }
  if (entry.status === 'abandoned') {
    return {
      label: 'Abandoned',
      className: 'border-slate-300 bg-slate-100 text-slate-600',
    }
  }
  if (!entry.resultAvailable) {
    return {
      label: 'Result pending',
      className: 'border-blue-300 bg-blue-50 text-blue-800',
    }
  }
  return {
    label: 'Submitted',
    className: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function minutes(totalSeconds: number): string {
  if (totalSeconds <= 0) return '—'
  return formatDuration(totalSeconds)
}

function SectionHeading({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 max-w-2xl text-xs leading-5 text-slate-600">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {action}
    </div>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-2 text-slate-600">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-[11px] font-semibold uppercase tracking-wide">
          {label}
        </span>
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-slate-900">
        {value}
      </div>
      {sub ? <div className="mt-1 text-[11px] text-slate-500">{sub}</div> : null}
    </div>
  )
}

function AccuracyBar({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent))
  const tone =
    clamped >= 75
      ? 'bg-emerald-600'
      : clamped >= 50
        ? 'bg-amber-500'
        : 'bg-red-500'
  return (
    <div className="h-1.5 w-full bg-slate-200">
      <div className={cn('h-full', tone)} style={{ width: `${clamped}%` }} />
    </div>
  )
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Examination card (available / upcoming)
// ---------------------------------------------------------------------------

function ExamCard({
  card,
  onStart,
  onResume,
  onRegister,
  registering,
}: {
  card: CbtDashboardExamCard
  onStart: (code: string) => void
  onResume: (attemptId: string) => void
  onRegister: (code: string) => void
  registering: boolean
}) {
  const { profile, availability, managed, activeAttempt } = card
  const formats = profile.questionTypes.map(typeLabel)
  const attemptEligibility = managed
    ? managed.attemptLimit == null
      ? `${managed.attemptsUsed} attempt${managed.attemptsUsed === 1 ? '' : 's'} used · unlimited`
      : `${managed.attemptsUsed}/${managed.attemptLimit} attempts used`
    : 'Unlimited practice attempts'
  const availabilityNote = managed
    ? managed.state === 'open'
      ? 'Open now'
      : managed.availabilityStart
        ? `Opens ${formatDate(managed.availabilityStart)}`
        : 'Not yet open'
    : availability.available
      ? 'Available now'
      : availability.note ?? 'Coming soon'
  const gated = managed ? !managed.startable : !availability.available

  return (
    <article className="flex flex-col border border-slate-300 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className="rounded-none border-slate-500 text-[10px] font-semibold text-slate-800"
          >
            {familyLabel(profile.family)}
          </Badge>
          {managed ? (
            <Badge
              variant="outline"
              className="rounded-none border-slate-400 text-[10px] text-slate-600"
            >
              {managed.modeLabel}
            </Badge>
          ) : null}
          <Badge
            variant="outline"
            className={cn(
              'rounded-none text-[10px]',
              gated
                ? 'border-amber-400 bg-amber-50 text-amber-800'
                : 'border-emerald-400 bg-emerald-50 text-emerald-800',
            )}
          >
            {availabilityNote}
          </Badge>
        </div>
        <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">
          {profile.name}
        </h3>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {profile.authority === 'NTA' ? 'NTA' : profile.authority} ·{' '}
          {profile.code}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-4 py-3 text-[11px] text-slate-600 sm:grid-cols-4">
        <div>
          <div className="text-slate-400">Duration</div>
          <div className="font-semibold tabular-nums text-slate-800">
            {profile.durationMinutes} min
          </div>
        </div>
        <div>
          <div className="text-slate-400">Questions</div>
          <div className="font-semibold tabular-nums text-slate-800">
            {profile.totalQuestions}
          </div>
        </div>
        <div>
          <div className="text-slate-400">Max marks</div>
          <div className="font-semibold tabular-nums text-slate-800">
            {profile.totalMarks}
          </div>
        </div>
        <div>
          <div className="text-slate-400">Formats</div>
          <div className="font-semibold text-slate-800">
            {formats.length > 0 ? formats.join(' · ') : 'MCQ'}
          </div>
        </div>
      </div>

      <div className="mt-auto border-t border-slate-100 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="text-slate-600">
            <span className="text-slate-400">Eligibility: </span>
            {attemptEligibility}
          </div>
          {card.previousAttempts > 0 ? (
            <div className="text-slate-600">
              <span className="text-slate-400">Previous: </span>
              {card.previousAttempts} attempt
              {card.previousAttempts === 1 ? '' : 's'} · best{' '}
              {percentLabel(card.bestPercent)}
            </div>
          ) : (
            <div className="text-slate-400">Not attempted yet</div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {managed && managed.registration.required && !managed.registration.registered ? (
            <Button
              size="sm"
              disabled={registering || !managed.registration.open}
              onClick={() => onRegister(managed.code)}
              className="gap-1.5 rounded-none"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {managed.registration.open ? 'Register' : 'Registration closed'}
            </Button>
          ) : activeAttempt ? (
            <Button
              size="sm"
              onClick={() => onResume(activeAttempt.id)}
              className="gap-1.5 rounded-none bg-amber-600 text-white hover:bg-amber-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Resume ({Math.max(0, Math.round(activeAttempt.remainingSec / 60))} min left)
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={gated}
              onClick={() => onStart(profile.code)}
              className="gap-1.5 rounded-none"
            >
              <Play className="h-3.5 w-3.5" />
              {card.previousAttempts > 0 ? 'Reattempt' : 'Start'}
            </Button>
          )}
          {activeAttempt == null &&
          managed &&
          managed.blockedReason ? (
            <span className="self-center text-[11px] leading-4 text-amber-700">
              {managed.blockedReason}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  )
}

// ---------------------------------------------------------------------------
// Programme grouping (UGC NET / GATE CS & IT / GATE DS & AI)
// ---------------------------------------------------------------------------

type ProgrammeKey = 'ugc-net' | 'gate-cs' | 'gate-da'

const PROGRAMMES: { key: ProgrammeKey; label: string; blurb: string }[] = [
  {
    key: 'ugc-net',
    label: 'UGC NET',
    blurb: 'NTA UGC NET — Paper I teaching aptitude and Paper II Computer Science, plus official-unit sectional practice.',
  },
  {
    key: 'gate-cs',
    label: 'GATE CS & IT',
    blurb: 'GATE Computer Science and Information Technology — official-pattern full-length papers.',
  },
  {
    key: 'gate-da',
    label: 'GATE DS & AI',
    blurb: 'GATE Data Science and Artificial Intelligence — official-pattern full-length papers.',
  },
]

interface PracticeUnitMeta {
  unitPractice?: boolean
  practicePaper?: 'I' | 'II'
  practiceUnitName?: string
  practiceUnitOrder?: number
}

function practiceMeta(card: CbtDashboardExamCard): PracticeUnitMeta {
  return (card.profile.metadata ?? {}) as PracticeUnitMeta
}

/** Which of the three programmes a card belongs to (null = other/unclassified). */
function programmeOfCard(card: CbtDashboardExamCard): ProgrammeKey | null {
  const { profile, managed } = card
  const family = managed?.family ?? profile.family
  const text =
    `${profile.code} ${profile.name} ${profile.subjectName ?? ''}`.toUpperCase()
  if (family === 'UGC_NET' || text.includes('UGC')) return 'ugc-net'
  if (
    text.includes('GATE-DA') ||
    text.includes('DATA SCIENCE') ||
    text.includes('ARTIFICIAL INTELLIGENCE')
  ) {
    return 'gate-da'
  }
  if (family === 'GATE' || text.includes('GATE') || text.includes('COMPUTER SCIENCE')) {
    return 'gate-cs'
  }
  return null
}

interface ProgrammeGroups {
  /** Admin-built (managed) mock tests of this programme. */
  curated: CbtDashboardExamCard[]
  /** Full-length profile papers of this programme. */
  fullPapers: CbtDashboardExamCard[]
  /** Unit-wise sectional practice, Paper I. */
  paperOneUnits: CbtDashboardExamCard[]
  /** Unit-wise sectional practice, Paper II. */
  paperTwoUnits: CbtDashboardExamCard[]
  /** All remaining cards the classifier could not place. */
  other: CbtDashboardExamCard[]
}

function groupCardsByProgramme(cards: CbtDashboardExamCard[]): {
  byProgramme: Map<ProgrammeKey, ProgrammeGroups>
  other: CbtDashboardExamCard[]
} {
  const byProgramme = new Map<ProgrammeKey, ProgrammeGroups>()
  const other: CbtDashboardExamCard[] = []
  for (const card of cards) {
    const programme = programmeOfCard(card)
    if (!programme) {
      other.push(card)
      continue
    }
    const group = byProgramme.get(programme) ?? {
      curated: [],
      fullPapers: [],
      paperOneUnits: [],
      paperTwoUnits: [],
      other: [],
    }
    const meta = practiceMeta(card)
    if (meta.unitPractice) {
      (meta.practicePaper === 'I' ? group.paperOneUnits : group.paperTwoUnits).push(card)
    } else if (card.managed) {
      group.curated.push(card)
    } else {
      group.fullPapers.push(card)
    }
    byProgramme.set(programme, group)
  }
  const byUnitOrder = (a: CbtDashboardExamCard, b: CbtDashboardExamCard) =>
    (practiceMeta(a).practiceUnitOrder ?? 0) - (practiceMeta(b).practiceUnitOrder ?? 0)
  for (const group of byProgramme.values()) {
    group.paperOneUnits.sort(byUnitOrder)
    group.paperTwoUnits.sort(byUnitOrder)
  }
  return { byProgramme, other }
}

function ProgrammeTabs({
  tabs,
  active,
  onSelect,
}: {
  tabs: { key: ProgrammeKey; label: string; count: number }[]
  active: ProgrammeKey
  onSelect: (key: ProgrammeKey) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="Examination programmes"
      className="mb-5 flex flex-wrap gap-2"
    >
      {tabs.map((tab) => {
        const selected = tab.key === active
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(tab.key)}
            className={cn(
              'flex items-center gap-2 rounded-none border px-3.5 py-2 text-xs font-semibold transition-colors',
              selected
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500 hover:text-slate-900',
            )}
          >
            {tab.label}
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                selected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600',
              )}
            >
              {tab.count}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function UnitCard({
  card,
  onStart,
  onResume,
  onRegister,
  registering,
}: {
  card: CbtDashboardExamCard
  onStart: (code: string) => void
  onResume: (attemptId: string) => void
  onRegister: (code: string) => void
  registering: boolean
}) {
  const { profile, availability, managed, activeAttempt } = card
  const meta = practiceMeta(card)
  const unitName =
    meta.practiceUnitName ??
    profile.sections[0]?.name.replace(/^.*—\s*/, '') ??
    profile.name
  const unitOrder = typeof meta.practiceUnitOrder === 'number' ? meta.practiceUnitOrder : null
  const gated = managed ? !managed.startable : !availability.available

  return (
    <article className="flex flex-col gap-3 border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-xs font-bold tabular-nums text-slate-700">
          {unitOrder ?? '•'}
        </div>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold text-slate-900">
            {unitOrder != null ? `Unit ${unitOrder}: ` : ''}
            {unitName}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {profile.totalQuestions} questions · {profile.totalMarks} marks ·{' '}
            {profile.durationMinutes} min
            {card.previousAttempts > 0
              ? ` · ${card.previousAttempts} attempt${card.previousAttempts === 1 ? '' : 's'}, best ${percentLabel(card.bestPercent)}`
              : ''}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {managed && managed.registration.required && !managed.registration.registered ? (
          <Button
            size="sm"
            disabled={registering || !managed.registration.open}
            onClick={() => onRegister(managed.code)}
            className="gap-1.5 rounded-none"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {managed.registration.open ? 'Register' : 'Registration closed'}
          </Button>
        ) : activeAttempt ? (
          <Button
            size="sm"
            onClick={() => onResume(activeAttempt.id)}
            className="gap-1.5 rounded-none bg-amber-600 text-white hover:bg-amber-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Resume
          </Button>
        ) : (
          <Button
            size="sm"
            disabled={gated}
            onClick={() => onStart(profile.code)}
            className="gap-1.5 rounded-none"
          >
            <Play className="h-3.5 w-3.5" />
            {card.previousAttempts > 0 ? 'Reattempt' : 'Start'}
          </Button>
        )}
        {gated && activeAttempt == null && !managed?.registration.required ? (
          <span className="text-[11px] leading-4 text-amber-700">
            {managed?.blockedReason ?? availability.note ?? 'Opens later'}
          </span>
        ) : null}
      </div>
    </article>
  )
}

function UnitPracticeSection({
  title,
  description,
  cards,
  defaultOpen = true,
  onStart,
  onResume,
  onRegister,
  registeringCode,
}: {
  title: string
  description: string
  cards: CbtDashboardExamCard[]
  defaultOpen?: boolean
  onStart: (code: string) => void
  onResume: (attemptId: string) => void
  onRegister: (code: string) => void
  registeringCode: string | null
}) {
  const [open, setOpen] = React.useState(defaultOpen)
  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 border border-slate-200 bg-slate-50 px-4 py-3 text-left transition-colors hover:border-slate-400"
      >
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
            {title}
          </span>
          <Badge
            variant="outline"
            className="rounded-none border-slate-300 text-[10px] text-slate-600"
          >
            {cards.length} unit{cards.length === 1 ? '' : 's'}
          </Badge>
          <span className="text-[11px] text-slate-500">{description}</span>
        </span>
        <span className="shrink-0 text-slate-500">
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>
      {open && (
        <div className="mt-2 grid grid-cols-1 gap-2 xl:grid-cols-2">
          {cards.map((card) => (
            <UnitCard
              key={card.profile.code}
              card={card}
              onStart={onStart}
              onResume={onResume}
              onRegister={onRegister}
              registering={registeringCode === (card.managed?.code ?? '')}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// History row
// ---------------------------------------------------------------------------

function HistoryRow({
  entry,
  onViewResult,
  onResume,
}: {
  entry: CbtHistoryEntry
  onViewResult: (attemptId: string) => void
  onResume: (attemptId: string) => void
}) {
  const badge = statusBadge(entry)
  return (
    <div className="grid grid-cols-1 items-center gap-3 border-t border-slate-100 px-4 py-3 text-xs sm:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))_auto]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'rounded-none border px-1.5 py-0.5 text-[10px] font-semibold',
              badge.className,
            )}
          >
            {badge.label}
          </span>
          {entry.managed ? (
            <Badge
              variant="outline"
              className="rounded-none border-slate-400 text-[10px] text-slate-600"
            >
              Managed
            </Badge>
          ) : null}
        </div>
        <div className="mt-1 truncate font-semibold text-slate-900">
          {entry.examName}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-500">
          {formatTime(entry.startedAt)} · {entry.totalQuestions} questions ·{' '}
          {minutes(entry.durationSec)}
        </div>
        {entry.resultPendingReason ? (
          <div className="mt-1 text-[11px] text-blue-700">
            {entry.resultPendingReason}
          </div>
        ) : null}
      </div>

      <div>
        <div className="text-slate-400">Score</div>
        <div className="font-semibold tabular-nums text-slate-800">
          {entry.score != null
            ? `${entry.score}${entry.maxMarks != null ? ` / ${entry.maxMarks}` : ''}`
            : '—'}
        </div>
      </div>
      <div>
        <div className="text-slate-400">Percent</div>
        <div className="font-semibold tabular-nums text-slate-800">
          {percentLabel(entry.percent)}
        </div>
      </div>
      <div>
        <div className="text-slate-400">Accuracy</div>
        <div className="font-semibold tabular-nums text-slate-800">
          {percentLabel(entry.accuracy)}
        </div>
      </div>
      <div>
        <div className="text-slate-400">Time spent</div>
        <div className="font-semibold tabular-nums text-slate-800">
          {minutes(entry.timeSpentSec ?? 0)}
        </div>
      </div>

      <div className="flex justify-end">
        {entry.status === 'in_progress' ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onResume(entry.attemptId)}
            className="gap-1 rounded-none"
          >
            <RotateCcw className="h-3 w-3" />
            Resume
            <ChevronRight className="h-3 w-3" />
          </Button>
        ) : entry.resultAvailable ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onViewResult(entry.attemptId)}
            className="gap-1 rounded-none"
          >
            View result
            <ChevronRight className="h-3 w-3" />
          </Button>
        ) : (
          <span className="text-[11px] text-slate-400">—</span>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function ExamDashboardView() {
  const navigate = useAppStore((s) => s.navigate)
  const [data, setData] = React.useState<CbtCandidateDashboardResponse | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [historyPage, setHistoryPage] = React.useState(0)
  const [historyRows, setHistoryRows] = React.useState<CbtHistoryEntry[]>([])
  const [historyTotal, setHistoryTotal] = React.useState(0)
  const [registeringCode, setRegisteringCode] = React.useState<string | null>(null)
  const [programme, setProgramme] = React.useState<ProgrammeKey>('ugc-net')

  // Refresh drives the fetch effect through `reloadKey`. The synchronous
  // loading/error resets happen here (in event handlers), never inside the
  // effect body itself.
  const refreshDashboard = React.useCallback(() => {
    setLoading(true)
    setError(null)
    setReloadKey((value) => value + 1)
  }, [])

  React.useEffect(() => {
    let cancelled = false
    api
      .examDashboard()
      .then((response) => {
        if (!cancelled) setData(response)
      })
      .catch((loadError: unknown) => {
        if (cancelled) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'The dashboard could not be loaded.',
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  // Paginated history (the dashboard payload seeds the first page).
  React.useEffect(() => {
    let cancelled = false
    api
      .examHistory({ limit: 25, offset: historyPage * 25 })
      .then((response) => {
        if (cancelled) return
        setHistoryTotal(response.total)
        setHistoryRows((current) =>
          historyPage === 0
            ? response.history
            : [...current, ...response.history],
        )
      })
      .catch(() => {
        // The dashboard payload already carries the first page; ignore.
      })
    return () => {
      cancelled = true
    }
  }, [historyPage, reloadKey])

  const goOrigin = React.useCallback(() => {
    storeCbtOrigin('exam-dashboard')
  }, [])

  const openInstructions = React.useCallback(
    (profileCode: string) => {
      goOrigin()
      const route = {
        kind: 'instructions' as const,
        id: profileCode,
        profileCode,
      }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-instructions', { profileCode })
    },
    [goOrigin, navigate],
  )

  const resumeAttempt = React.useCallback(
    (attemptId: string) => {
      goOrigin()
      const route = { kind: 'runner' as const, id: attemptId }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-runner', { attemptId })
    },
    [goOrigin, navigate],
  )

  const viewResult = React.useCallback(
    (attemptId: string) => {
      goOrigin()
      const route = { kind: 'result' as const, id: attemptId }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-result', { attemptId })
    },
    [goOrigin, navigate],
  )

  const registerManaged = React.useCallback(async (code: string) => {
    setRegisteringCode(code)
    try {
      await api.registerExam(code)
      toast.success('Registered — the examination can now be started')
      setReloadKey((value) => value + 1)
    } catch (registerError) {
      toast.error(
        registerError instanceof Error ? registerError.message : 'Registration failed',
      )
    } finally {
      setRegisteringCode(null)
    }
  }, [])

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-[1600px] space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6">
        <Breadcrumbs
          items={[
            { label: 'Home', onClick: () => navigate('home') },
            { label: 'Exam Dashboard' },
          ]}
        />
        <div className="mx-auto mt-8 max-w-xl border border-red-200 bg-red-50 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h1 className="text-base font-semibold text-red-900">
                Dashboard unavailable
              </h1>
              <p className="mt-1 text-sm leading-6 text-red-700">{error}</p>
            </div>
          </div>
          <Button
            size="sm"
            className="mt-4 gap-1.5 rounded-none"
            onClick={refreshDashboard}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  if (!data) return null
  const { summary, trends, timeManagement } = data

  // Programme grouping: every card lands in one of the three programmes
  // (or "other" when unclassifiable), and inside a programme the full-length
  // papers are separated from the unit-wise sectional practice.
  const availableGrouped = groupCardsByProgramme(data.available)
  const upcomingGrouped = groupCardsByProgramme(data.upcoming)
  const otherCards = [...availableGrouped.other, ...upcomingGrouped.other]
  const programmeCount = (key: ProgrammeKey) =>
    (availableGrouped.byProgramme.get(key)
      ? availableGrouped.byProgramme.get(key)!.curated.length +
        availableGrouped.byProgramme.get(key)!.fullPapers.length +
        availableGrouped.byProgramme.get(key)!.paperOneUnits.length +
        availableGrouped.byProgramme.get(key)!.paperTwoUnits.length
      : 0) +
    (upcomingGrouped.byProgramme.get(key)
      ? upcomingGrouped.byProgramme.get(key)!.curated.length +
        upcomingGrouped.byProgramme.get(key)!.fullPapers.length +
        upcomingGrouped.byProgramme.get(key)!.paperOneUnits.length +
        upcomingGrouped.byProgramme.get(key)!.paperTwoUnits.length
      : 0)
  const programmeTabs = PROGRAMMES.map((p) => ({
    key: p.key,
    label: p.label,
    count: programmeCount(p.key),
  }))
  const activeProgramme = PROGRAMMES.find((p) => p.key === programme) ?? PROGRAMMES[0]
  const availableForProgramme = availableGrouped.byProgramme.get(programme) ?? {
    curated: [],
    fullPapers: [],
    paperOneUnits: [],
    paperTwoUnits: [],
    other: [],
  }
  const upcomingForProgramme = upcomingGrouped.byProgramme.get(programme) ?? {
    curated: [],
    fullPapers: [],
    paperOneUnits: [],
    paperTwoUnits: [],
    other: [],
  }
  const upcomingCardsForProgramme = [
    ...upcomingForProgramme.curated,
    ...upcomingForProgramme.fullPapers,
    ...upcomingForProgramme.paperOneUnits,
    ...upcomingForProgramme.paperTwoUnits,
  ]
  const availableCountForProgramme = programmeCount(programme)
  const chartData = trends.points.map((point, index) => ({
    name: `#${index + 1}`,
    label: point.examName,
    score: point.percent,
    accuracy: point.accuracy,
    submittedAt: formatDate(point.submittedAt),
  }))
  const hasTrends = trends.points.length >= 2
  const improvement = trends.improvement

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6">
      <Breadcrumbs
        items={[
          { label: 'Home', onClick: () => navigate('home') },
          { label: 'Exam Dashboard' },
        ]}
      />

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Exam Dashboard
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Your CBT examinations, scores and performance — scoped to your
              account ({data.candidate.name} ·{' '}
              <span className="font-mono text-xs">{data.candidate.id}</span>)
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5 rounded-none"
          onClick={refreshDashboard}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          icon={ClipboardCheck}
          label="Attempts"
          value={String(summary.totalAttempts)}
          sub={`${summary.submittedCount} submitted · ${summary.inProgressCount} live`}
        />
        <StatCard
          icon={BarChart3}
          label="Average score"
          value={percentLabel(summary.averagePercent)}
          sub="Across released results"
        />
        <StatCard
          icon={Trophy}
          label="Best score"
          value={percentLabel(summary.bestPercent)}
          sub={`${summary.distinctExams} distinct exams`}
        />
        <StatCard
          icon={Target}
          label="Latest score"
          value={percentLabel(summary.latestPercent)}
          sub={
            summary.latestAccuracy != null
              ? `${Math.round(summary.latestAccuracy)}% accuracy`
              : undefined
          }
        />
        <StatCard
          icon={Activity}
          label="Average accuracy"
          value={percentLabel(summary.averageAccuracy)}
          sub="Correct ÷ answered"
        />
        <StatCard
          icon={Clock}
          label="Time in exams"
          value={minutes(summary.totalTimeSpentSec)}
          sub={
            summary.averageTimeUsedRatio != null
              ? `${Math.round(summary.averageTimeUsedRatio * 100)}% of duration on average`
              : undefined
          }
        />
      </div>

      {/* Saved examinations: resumable + registrations */}
      {(data.resumable.length > 0 || data.registered.length > 0) && (
        <section className="mt-10" aria-labelledby="saved-heading">
          <SectionHeading
            icon={History}
            title="Saved examinations"
            description="Live sessions you can resume and registered examinations waiting to open."
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.resumable.map((attempt) => (
              <div
                key={attempt.attemptId}
                className="border border-amber-300 bg-amber-50/60 p-4"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-600" />
                  </span>
                  Live session
                </div>
                <div className="mt-1 truncate text-sm font-semibold text-slate-900">
                  {attempt.examName}
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  {attempt.answered}/{attempt.totalQuestions} answered ·{' '}
                  {Math.max(0, Math.round(attempt.remainingSec / 60))} min left
                </div>
                <Button
                  size="sm"
                  className="mt-3 gap-1.5 rounded-none bg-amber-600 text-white hover:bg-amber-700"
                  onClick={() => resumeAttempt(attempt.attemptId)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Resume session
                </Button>
              </div>
            ))}
            {data.registered.map((registration) => (
              <div key={registration.code} className="border border-slate-300 bg-white p-4">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Registered
                </div>
                <div className="mt-1 truncate text-sm font-semibold text-slate-900">
                  {registration.title}
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  {registration.modeLabel} · {familyLabel(registration.family)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {registration.availabilityStart
                    ? `Opens ${formatDate(registration.availabilityStart)}`
                    : 'Opens when published'}
                  {registration.registrationEnd
                    ? ` · register by ${formatDate(registration.registrationEnd)}`
                    : ''}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {registration.attemptLimit == null
                    ? 'Unlimited attempts'
                    : `${registration.attemptLimit} attempt${registration.attemptLimit === 1 ? '' : 's'}`}
                  {' · '}
                  {registration.resultRelease} result release
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Available + upcoming examinations, grouped by programme */}
      <section className="mt-10" aria-labelledby="available-heading">
        <SectionHeading
          icon={GraduationCap}
          title="Available examinations"
          description="Grouped by programme — UGC NET, GATE CS & IT and GATE DS & AI — with full-length papers separated from unit-wise practice inside each one."
          action={
            <Button
              size="sm"
              variant="ghost"
              className="gap-1 rounded-none text-slate-600"
              onClick={() => navigate('mock-tests')}
            >
              Full catalogue
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        />

        <ProgrammeTabs tabs={programmeTabs} active={programme} onSelect={setProgramme} />

        <div className="mb-4 flex items-start gap-2.5 border border-slate-200 bg-slate-50 px-4 py-3">
          <Layers className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <p className="text-[11px] leading-5 text-slate-600">
            <span className="font-semibold text-slate-800">
              {activeProgramme.label}
            </span>{' '}
            — {activeProgramme.blurb}{' '}
            <span className="text-slate-500">
              ({availableCountForProgramme} examination
              {availableCountForProgramme === 1 ? '' : 's'} in this programme).
            </span>
          </p>
        </div>

        {availableCountForProgramme > 0 ? (
          <>
            {availableForProgramme.curated.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Curated mock tests ({availableForProgramme.curated.length})
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {availableForProgramme.curated.map((card) => (
                    <ExamCard
                      key={card.profile.code}
                      card={card}
                      onStart={openInstructions}
                      onResume={resumeAttempt}
                      onRegister={registerManaged}
                      registering={registeringCode === (card.managed?.code ?? '')}
                    />
                  ))}
                </div>
              </div>
            )}

            {availableForProgramme.fullPapers.length > 0 && (
              <div className={availableForProgramme.curated.length > 0 ? 'mt-5' : undefined}>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Full-length papers ({availableForProgramme.fullPapers.length})
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {availableForProgramme.fullPapers.map((card) => (
                    <ExamCard
                      key={card.profile.code}
                      card={card}
                      onStart={openInstructions}
                      onResume={resumeAttempt}
                      onRegister={registerManaged}
                      registering={registeringCode === (card.managed?.code ?? '')}
                    />
                  ))}
                </div>
              </div>
            )}

            {availableForProgramme.paperOneUnits.length > 0 && (
              <UnitPracticeSection
                title="Paper I — unit-wise practice"
                description="Official teaching-aptitude units, one card per syllabus unit"
                cards={availableForProgramme.paperOneUnits}
                onStart={openInstructions}
                onResume={resumeAttempt}
                onRegister={registerManaged}
                registeringCode={registeringCode}
              />
            )}

            {availableForProgramme.paperTwoUnits.length > 0 && (
              <UnitPracticeSection
                title="Paper II — unit-wise practice"
                description="Official Computer Science units, one card per syllabus unit"
                cards={availableForProgramme.paperTwoUnits}
                onStart={openInstructions}
                onResume={resumeAttempt}
                onRegister={registerManaged}
                registeringCode={registeringCode}
              />
            )}
          </>
        ) : (
          <EmptyNote>
            No {activeProgramme.label} examination is currently startable. Switch
            programme above, check the upcoming window below or browse the
            mock-test catalogue.
          </EmptyNote>
        )}
      </section>

      {upcomingCardsForProgramme.length > 0 && (
        <section className="mt-8" aria-labelledby="upcoming-heading">
          <SectionHeading
            icon={Timer}
            title={`Upcoming ${activeProgramme.label} mock tests`}
            description="Scheduled or content-gated examinations that open later."
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {upcomingCardsForProgramme.map((card) => (
              <ExamCard
                key={card.profile.code}
                card={card}
                onStart={openInstructions}
                onResume={resumeAttempt}
                onRegister={registerManaged}
                registering={registeringCode === (card.managed?.code ?? '')}
              />
            ))}
          </div>
        </section>
      )}

      {otherCards.length > 0 && (
        <section className="mt-8" aria-labelledby="other-exams-heading">
          <SectionHeading
            icon={History}
            title="Other examinations"
            description="Examinations outside the three programmes (general or custom papers)."
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {otherCards.map((card) => (
              <ExamCard
                key={card.profile.code}
                card={card}
                onStart={openInstructions}
                onResume={resumeAttempt}
                onRegister={registerManaged}
                registering={registeringCode === (card.managed?.code ?? '')}
              />
            ))}
          </div>
        </section>
      )}

      {/* Trends */}
      <section className="mt-10" aria-labelledby="trends-heading">
        <SectionHeading
          icon={LineChartIcon}
          title="Score and accuracy trends"
          description="Percentage of maximum marks and correct-per-answered accuracy across your submitted attempts, oldest to newest."
          action={
            hasTrends ? (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {improvement.latestVsFirst != null && (
                  <Badge
                    variant="outline"
                    className={cn(
                      'gap-1 rounded-none',
                      improvement.latestVsFirst >= 0
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                        : 'border-red-300 bg-red-50 text-red-700',
                    )}
                  >
                    {improvement.latestVsFirst >= 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {improvement.latestVsFirst >= 0 ? '+' : ''}
                    {Math.round(improvement.latestVsFirst)} pts vs first
                  </Badge>
                )}
                {improvement.secondHalfVsFirstHalf != null && (
                  <Badge variant="outline" className="rounded-none border-slate-300 text-slate-600">
                    Recent avg {improvement.secondHalfVsFirstHalf >= 0 ? '+' : ''}
                    {Math.round(improvement.secondHalfVsFirstHalf)} pts
                  </Badge>
                )}
              </div>
            ) : undefined
          }
        />
        {hasTrends ? (
          <div className="border border-slate-200 bg-white p-2 sm:p-4">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} stroke="#cbd5e1" />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    stroke="#cbd5e1"
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 0,
                      border: '1px solid #cbd5e1',
                      fontSize: 12,
                    }}
                    formatter={(value: number | string, name) => [
                      `${Math.round(Number(value))}%`,
                      name === 'score' ? 'Score' : 'Accuracy',
                    ]}
                    labelFormatter={(_label, payload) =>
                      payload && payload.length > 0
                        ? `${payload[0].payload.label} · ${payload[0].payload.submittedAt}`
                        : ''
                    }
                  />
                  <Legend
                    formatter={(value) =>
                      value === 'score' ? 'Score %' : 'Accuracy %'
                    }
                    wrapperStyle={{ fontSize: 11 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#0f766e"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#0f766e' }}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    stroke="#b45309"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    dot={{ r: 3, fill: '#b45309' }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <EmptyNote>
            Submit at least two examinations and the trend chart will appear
            here.
          </EmptyNote>
        )}
      </section>

      {/* Latest scores + previously attempted */}
      <div className="mt-10 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section aria-labelledby="latest-scores-heading">
          <SectionHeading
            icon={Trophy}
            title="Latest scores"
            description="Your five most recent submitted examinations."
          />
          {data.latestScores.length > 0 ? (
            <div className="divide-y divide-slate-100 border border-slate-200 bg-white">
              {data.latestScores.map((entry) => (
                <HistoryRow
                  key={entry.attemptId}
                  entry={entry}
                  onViewResult={viewResult}
                  onResume={resumeAttempt}
                />
              ))}
            </div>
          ) : (
            <EmptyNote>No submitted examinations yet.</EmptyNote>
          )}
        </section>

        <section aria-labelledby="attempted-heading">
          <SectionHeading
            icon={FileCheck2}
            title="Previously attempted examinations"
            description="Each examination you have ever taken, with your best and latest percentages."
          />
          {data.attemptedExams.length > 0 ? (
            <div className="divide-y divide-slate-100 border border-slate-200 bg-white">
              {data.attemptedExams.map((exam) => (
                <div
                  key={exam.examCode}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">
                      {exam.examName}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {familyLabel(exam.family)} · {exam.attempts} attempt
                      {exam.attempts === 1 ? '' : 's'} · since{' '}
                      {formatDate(exam.firstAttemptedAt)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-right">
                    <div>
                      <div className="text-slate-400">Best</div>
                      <div className="font-semibold tabular-nums text-emerald-700">
                        {percentLabel(exam.bestPercent)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Latest</div>
                      <div className="font-semibold tabular-nums text-slate-800">
                        {percentLabel(exam.latestPercent)}
                      </div>
                    </div>
                    {exam.latestAttemptId &&
                    exam.latestResultAvailable ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1 rounded-none"
                        onClick={() => viewResult(exam.latestAttemptId as string)}
                      >
                        Open
                        <ChevronRight className="h-3 w-3" />
                      </Button>
                    ) : exam.inProgressCount > 0 ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1 rounded-none border-amber-400 text-amber-800"
                        onClick={() => {
                          const live = data.resumable.find(
                            (attempt) => attempt.examCode === exam.examCode,
                          )
                          if (live) resumeAttempt(live.attemptId)
                        }}
                      >
                        Resume
                        <ChevronRight className="h-3 w-3" />
                      </Button>
                    ) : (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyNote>
              Attempt your first examination from the cards above.
            </EmptyNote>
          )}
        </section>
      </div>

      {/* Strongest / weakest subjects */}
      <div className="mt-10 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section aria-labelledby="strongest-heading">
          <SectionHeading
            icon={CheckCircle2}
            title="Strongest subjects"
            description="Papers and official syllabus units where you score highest."
          />
          {data.subjects.strongest.length > 0 ? (
            <SubjectList subjects={data.subjects.strongest} tone="strong" />
          ) : (
            <EmptyNote>Submit an attempt with paper or unit data.</EmptyNote>
          )}
        </section>
        <section aria-labelledby="weakest-heading">
          <SectionHeading
            icon={AlertTriangle}
            title="Weakest subjects"
            description="Lowest-scoring papers and units — the revision shortlist."
          />
          {data.subjects.weakest.length > 0 ? (
            <SubjectList subjects={data.subjects.weakest} tone="weak" />
          ) : (
            <EmptyNote>Submit an attempt with paper or unit data.</EmptyNote>
          )}
        </section>
      </div>

      {/* Topic-wise performance */}
      <section className="mt-10" aria-labelledby="topics-heading">
        <SectionHeading
          icon={ListChecks}
          title="Topic-wise performance"
          description="Per-topic accuracy and speed across your recent attempts (weakest first)."
        />
        {data.topics.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2.5 font-semibold">Topic</th>
                  <th className="px-3 py-2.5 font-semibold">Unit</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Questions
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Correct
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Accuracy</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Avg time
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.topics.slice(0, 10).map((topic) => (
                  <TopicRow key={`${topic.topicName}-${topic.syllabusUnit ?? ''}`} topic={topic} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyNote>
            Topic analytics appear once you have submitted examinations.
          </EmptyNote>
        )}
      </section>

      {/* Question-type performance + time management */}
      <div className="mt-10 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section aria-labelledby="types-heading">
          <SectionHeading
            icon={ClipboardCheck}
            title="Question-type performance"
            description="MCQ / MSQ / NAT outcomes across submitted attempts."
          />
          {data.questionTypes.length > 0 ? (
            <div className="space-y-3 border border-slate-200 bg-white p-4">
              {data.questionTypes.map((row) => (
                <TypeRow key={row.type} row={row} />
              ))}
            </div>
          ) : (
            <EmptyNote>Submit an attempt to see type analytics.</EmptyNote>
          )}
        </section>

        <section aria-labelledby="time-heading">
          <SectionHeading
            icon={Clock}
            title="Time management"
            description="How you spend the clock — pacing, slow topics and outcome timings."
          />
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={Clock}
              label="Avg / question"
              value={`${timeManagement.avgSecPerQuestion}s`}
            />
            <StatCard
              icon={Clock}
              label="Time used"
              value={
                timeManagement.avgTimeUsedRatio != null
                  ? `${Math.round(timeManagement.avgTimeUsedRatio * 100)}%`
                  : '—'
              }
              sub="Of allotted duration"
            />
            <StatCard
              icon={CheckCircle2}
              label="On correct"
              value={
                timeManagement.avgSecOnCorrect != null
                  ? `${timeManagement.avgSecOnCorrect}s`
                  : '—'
              }
            />
            <StatCard
              icon={AlertTriangle}
              label="On incorrect"
              value={
                timeManagement.avgSecOnIncorrect != null
                  ? `${timeManagement.avgSecOnIncorrect}s`
                  : '—'
              }
            />
          </div>
          {timeManagement.indicators.length > 0 ? (
            <ul className="mt-3 space-y-2 border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-700">
              {timeManagement.indicators.map((indicator) => (
                <li key={indicator} className="flex items-start gap-2">
                  <Gauge className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  {indicator}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>
              Timing indicators appear after your first submitted attempt.
            </EmptyNote>
          )}
        </section>
      </div>

      {/* Recommended revision */}
      <section className="mt-10" aria-labelledby="revision-heading">
        <SectionHeading
          icon={BookOpenCheck}
          title="Recommended revision"
          description="Weakest topics with real practice volume, highest priority first."
        />
        {data.recommendations.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.recommendations.map((recommendation) => (
              <RevisionCard key={recommendation.topicName} item={recommendation} />
            ))}
          </div>
        ) : (
          <EmptyNote>
            Nothing to flag yet — submit examinations and NETPrep will
            shortlist your weakest topics here.
          </EmptyNote>
        )}
      </section>

      {/* Smart practice */}
      <div className="mt-10">
        <AdaptiveInsightsPanel />
      </div>

      {/* Examination history */}
      <section className="mt-10" aria-labelledby="history-heading">
        <SectionHeading
          icon={History}
          title="Examination history"
          description="Every attempt on your account. Results open the full permitted analysis; live rows resume in place."
          action={
            <span className="text-[11px] text-slate-500">
              {historyTotal} attempt{historyTotal === 1 ? '' : 's'} on record
            </span>
          }
        />
        {historyRows.length > 0 ? (
          <div className="divide-y divide-slate-100 border border-slate-200 bg-white">
            {historyRows.map((entry) => (
              <HistoryRow
                key={entry.attemptId}
                entry={entry}
                onViewResult={viewResult}
                onResume={resumeAttempt}
              />
            ))}
            {historyRows.length < historyTotal && (
              <div className="border-t border-slate-100 px-4 py-3 text-center">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 rounded-none"
                  onClick={() => setHistoryPage((page) => page + 1)}
                >
                  Load older attempts
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        ) : (
          <EmptyNote>
            Your examination history is empty — start a mock test from the
            cards above.
          </EmptyNote>
        )}
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sub-panels
// ---------------------------------------------------------------------------

function SubjectList({
  subjects,
  tone,
}: {
  subjects: CbtSubjectPerformance[]
  tone: 'strong' | 'weak'
}) {
  return (
    <div className="divide-y divide-slate-100 border border-slate-200 bg-white">
      {subjects.map((subject, index) => (
        <div key={subject.key} className="px-4 py-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <span className="font-semibold text-slate-900">
                {subject.name}
              </span>
              <span className="ml-2 text-[11px] text-slate-500">
                {subject.scope === 'paper' ? 'Paper' : 'Unit'} ·{' '}
                {subject.attempts} attempt{subject.attempts === 1 ? '' : 's'} ·{' '}
                {subject.questions} questions
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={cn(
                  'font-bold tabular-nums',
                  tone === 'strong' ? 'text-emerald-700' : 'text-red-600',
                )}
              >
                {percentLabel(subject.percent)}
              </span>
              <span className="text-slate-400">#{index + 1}</span>
            </div>
          </div>
          <div className="mt-2">
            <AccuracyBar percent={subject.percent} />
          </div>
          <div className="mt-1 text-[10px] text-slate-500">
            {subject.correct} correct · {subject.incorrect} wrong ·{' '}
            {subject.unanswered} unattempted · accuracy{' '}
            {Math.round(subject.accuracy)}%
          </div>
        </div>
      ))}
    </div>
  )
}

function TopicRow({ topic }: { topic: CbtTopicPerformance }) {
  return (
    <tr className="border-b border-slate-100 last:border-b-0">
      <td className="px-4 py-2.5 font-medium text-slate-900">
        {topic.topicName}
      </td>
      <td className="px-3 py-2.5 text-slate-600">
        {topic.unitName ?? topic.syllabusUnit ?? '—'}
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
        {topic.questions}
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">
        {topic.correct}
      </td>
      <td className="w-40 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <AccuracyBar percent={topic.accuracy} />
          <span className="shrink-0 tabular-nums font-semibold text-slate-700">
            {Math.round(topic.accuracy)}%
          </span>
        </div>
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
        {topic.avgTimeSec}s
      </td>
    </tr>
  )
}

function TypeRow({ row }: { row: CbtTypePerformance }) {
  const answered = row.correct + row.partial + row.incorrect
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs">
        <div>
          <span className="font-semibold text-slate-900">
            {typeLabel(row.type)}
          </span>
          <span className="ml-2 text-[11px] text-slate-500">
            {row.questions} questions · {row.correct} correct · {row.partial}{' '}
            partial · {row.incorrect} wrong · {row.unanswered} unattempted
          </span>
        </div>
        <span className="shrink-0 font-bold tabular-nums text-slate-800">
          {Math.round(row.accuracy)}%
        </span>
      </div>
      <div className="mt-2">
        <AccuracyBar percent={row.accuracy} />
      </div>
      <div className="mt-1 text-[10px] text-slate-500">
        {answered} answered · net marks {row.netMarks}
        {row.penalty !== 0 ? ` · penalty ${row.penalty}` : ''}
      </div>
    </div>
  )
}

function RevisionCard({ item }: { item: CbtRevisionRecommendation }) {
  const tone =
    item.priority === 'high'
      ? 'border-red-300 bg-red-50 text-red-800'
      : item.priority === 'medium'
        ? 'border-amber-300 bg-amber-50 text-amber-800'
        : 'border-slate-300 bg-slate-50 text-slate-700'
  return (
    <div className={cn('border p-4', tone)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide">
          {item.priority} priority
        </span>
        <span className="font-bold tabular-nums">{Math.round(item.accuracy)}%</span>
      </div>
      <div className="mt-1 text-sm font-semibold text-slate-900">
        {item.topicName}
      </div>
      <div className="mt-0.5 text-[11px] text-slate-600">
        {item.unitName ?? item.syllabusUnit ?? '—'}
      </div>
      <div className="mt-2 text-[11px] leading-5 text-slate-600">
        {item.reason}
      </div>
      <div className="mt-2 text-[10px] text-slate-500">
        Seen in {item.attempts} attempt{item.attempts === 1 ? '' : 's'}
      </div>
    </div>
  )
}

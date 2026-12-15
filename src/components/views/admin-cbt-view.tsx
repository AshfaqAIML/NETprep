'use client'

/**
 * CBT Super Administration Dashboard (Prompt 21).
 *
 * A distinct professional workspace for examination operations, separate
 * from the content-admin CMS: operational metrics, the attempt register
 * for incident investigation, the result-review queue, the audit feeds,
 * the system/queue panel and data exports. Every action here goes through
 * the permission-gated /api/admin/cbt routes; every mutation is audited
 * server-side, and nothing in this view can edit history directly.
 */

import * as React from 'react'
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileQuestion,
  Flag,
  Gauge,
  HeartPulse,
  Layers,
  ListChecks,
  Loader2,
  MonitorCog,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type Dashboard = {
  capturedAt: string
  candidates: { totalRegistered: number; withAttempts: number }
  sessions: { active: number; live: number; expiredStillOpen: number }
  examinations: { managedTotal: number; managedPublished: number; profileTotal: number; profilePublished: number }
  questionBank: {
    total: number; byStatus: Record<string, number>; published: number
    archived: number; banks: number; banksActive: number
  }
  attempts: {
    total: number; submitted: number; inProgress: number; abandoned: number
    flaggedResults: number; completionRatePct: number
    familyBreakdown: Array<{
      family: string; attempts: number; submitted: number
      avgScore: number; avgPercentPct: number
    }>
  }
  quality: {
    defectReports: { open: number; resolved: number; dismissed: number }
    defectCategories: Record<string, number>
    verifiedQuestions: number; unverifiedQuestions: number; revisionsTracked: number
  }
  health: {
    database: { reachable: boolean; latencyMs: number }
    queue: { queued: number; running: number; dead: number; queuedDue: number }
    cache: { entries: number; hitRatePct: number; ttlMs: number }
    expiredOpenSessions: number
    overall: 'healthy' | 'degraded' | 'attention'
    notes: string[]
  }
}

type AttemptRow = {
  id: string
  candidateName: string
  candidateId: string
  profileCode: string
  profileName: string
  profileFamily: string
  managed: boolean
  status: string
  startedAt: string
  submittedAt: string | null
  score: number | null
  maxMarks: number
  answeredCount: number
  totalQuestions: number
  resultFlaggedAt: string | null
  resultFlagReason: string | null
}

type AttemptDetail = {
  attempt: AttemptRow
  integrity: { chainVerified: boolean; legacyRow: boolean; savedCount: number; heartbeatGaps: number }
  audit: Array<{ id: string; action: string; actorId: string; actorRole: string; createdAt: string }>
  defectReports: Array<{ id: string; questionId: string; category: string; status: string; detail: string; createdAt: string }>
}

type AuditEvent = {
  id: string
  action: string
  actorId: string
  actorRole: string
  createdAt: string
  entityType?: string
  entityId?: string
  category?: string
  outcome?: string
  severity?: string
  metadata?: unknown
}

const MODULES: Array<{
  label: string
  description: string
  view: string
}> = [
  { label: 'Examination builder', description: 'Managed exams, scheduling, publishing, result release (Prompt 14)', view: 'admin' },
  { label: 'Question-bank management', description: 'Banks, import, review, lifecycle, duplicates', view: 'admin' },
  { label: 'PYQ management', description: 'PYQ sources and year registers', view: 'admin' },
  { label: 'Candidate management', description: 'Registered users and accommodations', view: 'admin' },
  { label: 'Defect-report queue', description: 'Question complaints from candidates (Prompt 16)', view: 'admin' },
  { label: 'Expansion pipeline', description: 'Controlled question generation (Prompt 13)', view: 'admin' },
]

function MetricCard({
  icon: Icon, label, value, sub, tone,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: React.ReactNode
  sub?: string
  tone?: string
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-3 px-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
          <Icon className={cn('h-4 w-4', tone ?? 'text-slate-500')} />
        </div>
        <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
        {sub ? <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div> : null}
      </CardContent>
    </Card>
  )
}

export function AdminCbtView() {
  const navigate = useAppStore((s) => s.navigate)
  const [dashboard, setDashboard] = React.useState<Dashboard | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)

  // Attempts register
  const [attempts, setAttempts] = React.useState<AttemptRow[]>([])
  const [attemptsTotal, setAttemptsTotal] = React.useState(0)
  const [attemptsOffset, setAttemptsOffset] = React.useState(0)
  const [attemptStatus, setAttemptStatus] = React.useState('submitted')
  const [attemptSearch, setAttemptSearch] = React.useState('')
  const [attemptsLoading, setAttemptsLoading] = React.useState(false)

  // Investigation dialog
  const [detail, setDetail] = React.useState<AttemptDetail | null>(null)
  const [detailLoading, setDetailLoading] = React.useState(false)
  const [flagOpen, setFlagOpen] = React.useState(false)
  const [flagReason, setFlagReason] = React.useState('')
  const [recalcOpen, setRecalcOpen] = React.useState(false)
  const [actionBusy, setActionBusy] = React.useState(false)

  // Audit feed
  const [auditFeed, setAuditFeed] = React.useState<'exam' | 'security'>('exam')
  const [auditEvents, setAuditEvents] = React.useState<AuditEvent[]>([])

  // System panel
  const [system, setSystem] = React.useState<{
    queue: { queued: number; running: number; dead: number; queuedDue: number }
    environment: Record<string, number | string>
    recentDeadJobs: Array<{ id: string; type: string; attempts: number; lastError: string | null }>
  } | null>(null)

  const loadDashboard = React.useCallback(async () => {
    setRefreshing(true)
    try {
      const response = await api.cbtAdminDashboard()
      setDashboard(response.dashboard)
    } catch {
      toast.error('Failed to load the CBT operations metrics.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  const loadAttempts = React.useCallback(
    async (offset = 0) => {
      setAttemptsLoading(true)
      try {
        const result = await api.cbtAdminAttempts({
          status: attemptStatus || undefined,
          search: attemptSearch.trim() || undefined,
          limit: 25,
          offset,
        })
        setAttempts(result.attempts)
        setAttemptsTotal(result.total)
        setAttemptsOffset(offset)
      } catch {
        toast.error('Failed to load the attempt register (permission denied).')
        setAttempts([])
      } finally {
        setAttemptsLoading(false)
      }
    },
    [attemptStatus, attemptSearch],
  )

  const loadAudit = React.useCallback(async (feed: 'exam' | 'security') => {
    try {
      const result = await api.cbtAdminAudit(feed, { limit: 50 })
      setAuditEvents(result.events)
    } catch {
      toast.error('Failed to load the audit feed (permission denied).')
      setAuditEvents([])
    }
  }, [])

  const loadSystem = React.useCallback(async () => {
    try {
      setSystem(await api.cbtAdminSystem())
    } catch {
      toast.error('Failed to load the system panel.')
    }
  }, [])

  React.useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const openDetail = async (attemptId: string) => {
    setDetailLoading(true)
    setDetail(null)
    try {
      setDetail(await api.cbtAdminAttemptDetail(attemptId))
    } catch {
      toast.error('Failed to load attempt details.')
    } finally {
      setDetailLoading(false)
    }
  }

  const submitFlag = async () => {
    if (!detail) return
    setActionBusy(true)
    try {
      await api.cbtAdminFlagAttempt(detail.attempt.id, flagReason)
      toast.success('Result flagged for review — the stored result is unchanged.')
      setFlagOpen(false)
      setFlagReason('')
      void openDetail(detail.attempt.id)
      void loadDashboard()
      void loadAttempts(attemptsOffset)
    } catch {
      toast.error('Flagging failed.')
    } finally {
      setActionBusy(false)
    }
  }

  const submitUnflag = async () => {
    if (!detail) return
    setActionBusy(true)
    try {
      await api.cbtAdminUnflagAttempt(detail.attempt.id)
      toast.success('Review flag cleared — the stored result is unchanged.')
      void openDetail(detail.attempt.id)
      void loadDashboard()
      void loadAttempts(attemptsOffset)
    } catch {
      toast.error('Unflagging failed.')
    } finally {
      setActionBusy(false)
    }
  }

  const submitRecalculate = async () => {
    if (!detail) return
    setActionBusy(true)
    try {
      const outcome = await api.cbtAdminRecalculateAttempt(detail.attempt.id)
      toast.success(
        outcome.changed
          ? `Recalculated and audited: score ${outcome.scoreBefore} → ${outcome.scoreAfter}.`
          : `Recalculation verified the stored score (${outcome.scoreAfter}); audit entry recorded.`,
      )
      setRecalcOpen(false)
      void openDetail(detail.attempt.id)
      void loadDashboard()
    } catch {
      toast.error('Recalculation refused (integrity or permission).')
    } finally {
      setActionBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 py-8">
        <Skeleton className="h-10 w-1/3 mb-6" />
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-3 mb-6">
          {[...Array(10)].map((_, index) => <Skeleton key={index} className="h-24" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    )
  }

  if (!dashboard) {
    return (
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 py-8">
        <p className="text-muted-foreground">The operations metrics are unavailable.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void loadDashboard()}>
          Retry
        </Button>
      </div>
    )
  }

  const healthTone =
    dashboard.health.overall === 'healthy'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
      : dashboard.health.overall === 'degraded'
        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
        : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'

  return (
    <div className="mx-auto max-w-[1600px] px-4 sm:px-6 py-8">
      {/* Workspace header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-slate-700 to-slate-900 text-white">
            <MonitorCog className="h-4 w-4" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">CBT Control Centre</h1>
          <Badge variant="secondary" className="ml-2">Examination Operations</Badge>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadDashboard()} disabled={refreshing}>
              {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('admin')}>
              Content CMS
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Operational metrics, incident investigation, result governance, audit and system
          controls. Every action is permission-checked and audited; historical examination
          records are never silently changed.
        </p>
      </div>

      {/* Health banner */}
      <div className={cn('mb-6 rounded-lg border px-4 py-3 text-sm', healthTone)}>
        <div className="flex items-center gap-2 font-medium">
          <HeartPulse className="h-4 w-4" />
          System health: {dashboard.health.overall}
          <span className="font-normal text-muted-foreground ml-2">
            database {dashboard.health.database.reachable ? `${Math.round(dashboard.health.database.latencyMs)} ms` : 'unreachable'}
            · queue {dashboard.health.queue.queuedDue} due / {dashboard.health.queue.dead} dead
            · cache hit rate {dashboard.health.cache.hitRatePct}%
          </span>
        </div>
        {dashboard.health.notes.length > 0 ? (
          <ul className="mt-1.5 ml-6 list-disc text-muted-foreground">
            {dashboard.health.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        ) : null}
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="mb-4 flex-wrap h-auto">
          <TabsTrigger value="overview" className="gap-1.5"><Gauge className="h-3.5 w-3.5" /> Overview</TabsTrigger>
          <TabsTrigger value="attempts" className="gap-1.5"><ListChecks className="h-3.5 w-3.5" /> Attempts &amp; incidents</TabsTrigger>
          <TabsTrigger value="review" className="gap-1.5"><Flag className="h-3.5 w-3.5" /> Review queue</TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5"><ScrollText className="h-3.5 w-3.5" /> Audit log</TabsTrigger>
          <TabsTrigger value="system" className="gap-1.5"><MonitorCog className="h-3.5 w-3.5" /> System</TabsTrigger>
          <TabsTrigger value="exports" className="gap-1.5"><Download className="h-3.5 w-3.5" /> Exports</TabsTrigger>
          <TabsTrigger value="modules" className="gap-1.5"><Layers className="h-3.5 w-3.5" /> Modules</TabsTrigger>
        </TabsList>

        {/* ------------------------------------------------------------- */}
        <TabsContent value="overview">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-6">
            <MetricCard icon={Users} label="Registered candidates" value={dashboard.candidates.totalRegistered} sub={`${dashboard.candidates.withAttempts} have attempts`} tone="text-indigo-600" />
            <MetricCard icon={Activity} label="Active sessions" value={dashboard.sessions.active} sub={`${dashboard.sessions.live} live · ${dashboard.sessions.expiredStillOpen} expired-open`} tone="text-emerald-600" />
            <MetricCard icon={ClipboardCheck} label="Examinations" value={dashboard.examinations.managedTotal + dashboard.examinations.profilePublished} sub={`${dashboard.examinations.managedPublished} managed published · ${dashboard.examinations.profilePublished} profiles`} tone="text-cyan-600" />
            <MetricCard icon={FileQuestion} label="Bank questions" value={dashboard.questionBank.total} sub={`${dashboard.questionBank.published} published · ${dashboard.questionBank.archived} archived`} tone="text-blue-600" />
            <MetricCard icon={ShieldCheck} label="Verified / pending" value={`${dashboard.quality.verifiedQuestions} / ${dashboard.quality.unverifiedQuestions}`} sub={`across ${dashboard.questionBank.banksActive} active banks`} tone="text-violet-600" />
            <MetricCard icon={BarChart3} label="Attempts" value={dashboard.attempts.total} sub={`${dashboard.attempts.submitted} submitted`} tone="text-amber-600" />
            <MetricCard icon={ClipboardCheck} label="Completion rate" value={`${dashboard.attempts.completionRatePct}%`} sub={`${dashboard.attempts.abandoned} abandoned · ${dashboard.attempts.inProgress} in progress`} tone="text-emerald-600" />
            <MetricCard icon={Flag} label="Flagged results" value={dashboard.attempts.flaggedResults} sub="waiting for review" tone="text-rose-600" />
            <MetricCard icon={AlertTriangle} label="Open defect reports" value={dashboard.quality.defectReports.open} sub={`${dashboard.quality.defectReports.resolved} resolved · ${dashboard.quality.defectReports.dismissed} dismissed`} tone="text-rose-600" />
            <MetricCard icon={Database} label="Tracked revisions" value={dashboard.quality.revisionsTracked} sub="append-only question history" tone="text-slate-600" />
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Attempts and average scores by family</CardTitle></CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b">
                      <th className="py-2 font-medium">Family</th>
                      <th className="py-2 font-medium">Attempts</th>
                      <th className="py-2 font-medium">Submitted</th>
                      <th className="py-2 font-medium">Avg score</th>
                      <th className="py-2 font-medium">Avg %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.attempts.familyBreakdown.map((family) => (
                      <tr key={family.family} className="border-b last:border-0">
                        <td className="py-2 font-medium">{family.family}</td>
                        <td className="py-2 tabular-nums">{family.attempts}</td>
                        <td className="py-2 tabular-nums">{family.submitted}</td>
                        <td className="py-2 tabular-nums">{family.avgScore}</td>
                        <td className="py-2 tabular-nums">{family.avgPercentPct}%</td>
                      </tr>
                    ))}
                    {dashboard.attempts.familyBreakdown.length === 0 ? (
                      <tr><td className="py-3 text-muted-foreground" colSpan={5}>No attempts yet.</td></tr>
                    ) : null}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Question quality</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(dashboard.questionBank.byStatus).map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                      <span className="capitalize">{status}</span>
                      <span className="tabular-nums font-medium">{count}</span>
                    </div>
                  ))}
                </div>
                <div className="text-xs text-muted-foreground pt-1">
                  Open defect categories:{' '}
                  {Object.keys(dashboard.quality.defectCategories).length > 0
                    ? Object.entries(dashboard.quality.defectCategories)
                        .map(([category, count]) => `${category} (${count})`)
                        .join(' · ')
                    : 'none'}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ------------------------------------------------------------- */}
        <TabsContent value="attempts">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Examination attempt register</CardTitle>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Select value={attemptStatus} onValueChange={setAttemptStatus}>
                  <SelectTrigger className="w-40 h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="submitted">Submitted</SelectItem>
                    <SelectItem value="in_progress">In progress</SelectItem>
                    <SelectItem value="abandoned">Abandoned</SelectItem>
                    <SelectItem value="all">All</SelectItem>
                  </SelectContent>
                </Select>
                <div className="relative flex-1 min-w-52">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8 h-9"
                    placeholder="Search candidate name, roll number, profile…"
                    value={attemptSearch}
                    onChange={(event) => setAttemptSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void loadAttempts(0)
                    }}
                  />
                </div>
                <Button size="sm" onClick={() => void loadAttempts(0)} disabled={attemptsLoading}>
                  {attemptsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Search
                </Button>
                <span className="text-xs text-muted-foreground ml-auto">
                  {attemptsTotal} total
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b">
                    <th className="py-2 font-medium">Candidate</th>
                    <th className="py-2 font-medium">Examination</th>
                    <th className="py-2 font-medium">Status</th>
                    <th className="py-2 font-medium">Score</th>
                    <th className="py-2 font-medium">Answers</th>
                    <th className="py-2 font-medium">Flag</th>
                    <th className="py-2 font-medium text-right">Investigate</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts.map((attempt) => (
                    <tr key={attempt.id} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="py-2">
                        <div className="font-medium">{attempt.candidateName}</div>
                        <div className="text-[11px] text-muted-foreground">{attempt.candidateId}</div>
                      </td>
                      <td className="py-2">
                        <div>{attempt.profileCode}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {attempt.managed ? 'managed' : 'profile'}
                        </div>
                      </td>
                      <td className="py-2">
                        <Badge variant={attempt.status === 'submitted' ? 'default' : attempt.status === 'in_progress' ? 'secondary' : 'outline'}>
                          {attempt.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="py-2 tabular-nums">
                        {attempt.score !== null ? `${attempt.score} / ${attempt.maxMarks}` : '—'}
                      </td>
                      <td className="py-2 tabular-nums">
                        {attempt.answeredCount} / {attempt.totalQuestions}
                      </td>
                      <td className="py-2">
                        {attempt.resultFlaggedAt ? (
                          <Badge variant="destructive" className="gap-1">
                            <Flag className="h-3 w-3" /> flagged
                          </Badge>
                        ) : null}
                      </td>
                      <td className="py-2 text-right">
                        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void openDetail(attempt.id)}>
                          <Eye className="h-3.5 w-3.5" /> Open
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {attempts.length === 0 && !attemptsLoading ? (
                    <tr><td className="py-4 text-center text-muted-foreground" colSpan={7}>No attempts match the filter.</td></tr>
                  ) : null}
                </tbody>
              </table>
              {attemptsTotal > 25 ? (
                <div className="flex items-center justify-end gap-2 pt-3">
                  <Button variant="outline" size="sm" disabled={attemptsOffset === 0} onClick={() => void loadAttempts(Math.max(0, attemptsOffset - 25))}>
                    Previous
                  </Button>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {attemptsOffset + 1}–{Math.min(attemptsOffset + 25, attemptsTotal)} of {attemptsTotal}
                  </span>
                  <Button variant="outline" size="sm" disabled={attemptsOffset + 25 >= attemptsTotal} onClick={() => void loadAttempts(attemptsOffset + 25)}>
                    Next
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ------------------------------------------------------------- */}
        <TabsContent value="review">
          <div className="grid lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Flagged results ({dashboard.attempts.flaggedResults})</CardTitle>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAttemptStatus('submitted')
                    setAttemptSearch('')
                    // Reuse the register with the flagged filter by navigating
                    // to the attempts tab.
                    void api.cbtAdminAttempts({ flagged: true, limit: 25 }).then((result) => {
                      setAttempts(result.attempts as AttemptRow[])
                      setAttemptsTotal(result.total as number)
                      setAttemptsOffset(0)
                    }).catch(() => toast.error('Failed to load flagged results.'))
                  }}
                >
                  Load flagged results into the register
                </Button>
                <p className="text-xs text-muted-foreground mt-2">
                  A flagged result is marked for review only — the stored result, responses and
                  frozen paper are never altered. Clear a flag from the attempt investigation
                  dialog when the review concludes.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Operational governance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 mt-0.5 text-emerald-600 shrink-0" />
                  Recalculate results through the audited process from the attempt dialog:
                  re-scoring runs on the frozen snapshot with the stored, integrity-verified
                  responses, and every call writes a before/after audit event — even when the
                  score does not change.
                </p>
                <p className="flex items-start gap-2">
                  <Archive className="h-4 w-4 mt-0.5 text-amber-600 shrink-0" />
                  Defective questions are disabled for future tests from the defect-report
                  queue in the Content CMS; previously delivered frozen papers stay untouched.
                </p>
                <p className="flex items-start gap-2">
                  <Flag className="h-4 w-4 mt-0.5 text-rose-600 shrink-0" />
                  From a defect report, all submitted attempts that delivered the complained
                  question can be flagged for review in one audited action.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ------------------------------------------------------------- */}
        <TabsContent value="audit">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Audit trail</CardTitle>
              <div className="flex gap-2 pt-2">
                <Select value={auditFeed} onValueChange={(value: 'exam' | 'security') => {
                  setAuditFeed(value)
                  void loadAudit(value)
                }}>
                  <SelectTrigger className="w-56 h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="exam">Examination audit events</SelectItem>
                    <SelectItem value="security">Security audit log</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" variant="outline" onClick={() => void loadAudit(auditFeed)}>Refresh</Button>
              </div>
            </CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground border-b">
                    <th className="py-2 font-medium">When</th>
                    <th className="py-2 font-medium">Action</th>
                    <th className="py-2 font-medium">Actor</th>
                    <th className="py-2 font-medium">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {auditEvents.map((event) => (
                    <tr key={event.id} className="border-b last:border-0">
                      <td className="py-2 text-xs tabular-nums">{new Date(event.createdAt).toLocaleString()}</td>
                      <td className="py-2 font-mono text-xs">{event.action}</td>
                      <td className="py-2 text-xs">{event.actorId}<span className="text-muted-foreground"> ({event.actorRole})</span></td>
                      <td className="py-2 text-xs text-muted-foreground">
                        {auditFeed === 'exam'
                          ? `${event.entityType ?? ''} ${event.entityId ?? ''}`.trim() || '—'
                          : event.outcome ?? '—'}
                      </td>
                    </tr>
                  ))}
                  {auditEvents.length === 0 ? (
                    <tr><td className="py-4 text-center text-muted-foreground" colSpan={4}>Select a feed and press Refresh.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ------------------------------------------------------------- */}
        <TabsContent value="system">
          <div className="grid lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Runtime configuration</CardTitle>
                <Button variant="outline" size="sm" className="mt-2 w-fit" onClick={() => void loadSystem()}>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Load system state
                </Button>
              </CardHeader>
              <CardContent>
                {system ? (
                  <div className="space-y-1.5 text-sm">
                    {Object.entries(system.environment).map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between rounded-md border px-3 py-1.5">
                        <span className="font-mono text-xs">{key}</span>
                        <span className="tabular-nums font-medium">{String(value)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Press “Load system state” to fetch the effective configuration.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Background job queue</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {system ? (
                  <>
                    <div className="grid grid-cols-4 gap-2 text-center">
                      {(['queued', 'queuedDue', 'running', 'dead'] as const).map((key) => (
                        <div key={key} className="rounded-md border py-2">
                          <div className="text-xl font-bold tabular-nums">{system.queue[key]}</div>
                          <div className="text-[11px] text-muted-foreground">{key}</div>
                        </div>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void api.cbtAdminProcessJobs().then(() => {
                          toast.success('Queue pass complete.')
                          void loadSystem()
                        }).catch(() => toast.error('Queue pass failed (permission denied).'))
                      }}
                    >
                      Run one queue pass now
                    </Button>
                    {system.recentDeadJobs.length > 0 ? (
                      <div className="text-xs space-y-1">
                        <div className="font-medium text-rose-600">Dead jobs (need operator review)</div>
                        {system.recentDeadJobs.slice(0, 5).map((job) => (
                          <div key={job.id} className="rounded border px-2 py-1 font-mono">
                            {job.type} · {job.attempts} attempts · {job.lastError?.slice(0, 120) ?? 'unknown error'}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Load system state to view the queue.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ------------------------------------------------------------- */}
        <TabsContent value="exports">
          <div className="grid md:grid-cols-3 gap-4">
            {([
              { type: 'coverage', label: 'Question-bank coverage', description: 'Per-bank deliverable question counts by status.' },
              { type: 'attempts', label: 'Attempt performance register', description: 'Submitted attempts with scores (roll numbers, no emails).' },
              { type: 'defects', label: 'Defect-report register', description: 'Question complaints with categories and resolutions.' },
            ] as const).map((item) => (
              <Card key={item.type}>
                <CardContent className="pt-4">
                  <div className="font-medium mb-1">{item.label}</div>
                  <p className="text-xs text-muted-foreground mb-3">{item.description}</p>
                  <a href={`/api/admin/cbt/exports?type=${item.type}`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <Download className="h-3.5 w-3.5" /> Download CSV
                    </Button>
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Every export is permission-gated and written to the examination audit trail with
            the actor and row count.
          </p>
        </TabsContent>

        {/* ------------------------------------------------------------- */}
        <TabsContent value="modules">
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
            {MODULES.map((module) => (
              <Card key={module.label} className="cursor-pointer hover:border-primary/40 transition-colors" onClick={() => navigate(module.view as never)}>
                <CardContent className="pt-4">
                  <div className="font-medium mb-1 flex items-center gap-1.5">
                    {module.label}
                    <ExternalLink className="h-3 w-3 text-muted-foreground" />
                  </div>
                  <p className="text-xs text-muted-foreground">{module.description}</p>
                </CardContent>
              </Card>
            ))}
            <Card>
              <CardContent className="pt-4">
                <div className="font-medium mb-1">User roles &amp; permissions</div>
                <p className="text-xs text-muted-foreground">
                  The six-role RBAC matrix (Prompt 19) governs every surface here:
                  investigation requires <code>cbt.attempts.admin</code>, recalculation
                  requires <code>cbt.results.recalculate</code>, and role assignment stays
                  with super administrators.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="font-medium mb-1">Result management</div>
                <p className="text-xs text-muted-foreground">
                  Release policies, verification and the audited recalculation live in the
                  attempt investigation dialog (Attempts &amp; incidents tab) and the
                  examination builder’s release controls.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Investigation dialog */}
      <Dialog open={detail !== null} onOpenChange={(open) => { if (!open) setDetail(null) }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {detailLoading ? (
            <div className="py-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : detail ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 pr-6">
                  Attempt investigation
                  {detail.attempt.resultFlaggedAt ? (
                    <Badge variant="destructive" className="gap-1"><Flag className="h-3 w-3" /> flagged</Badge>
                  ) : null}
                </DialogTitle>
                <DialogDescription>
                  {detail.attempt.candidateName} · {detail.attempt.candidateId} ·{' '}
                  {detail.attempt.profileName} ({detail.attempt.profileCode})
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-md border px-3 py-2">
                  <div className="text-[11px] text-muted-foreground">Status</div>
                  <div className="font-medium capitalize">{detail.attempt.status.replace('_', ' ')}</div>
                </div>
                <div className="rounded-md border px-3 py-2">
                  <div className="text-[11px] text-muted-foreground">Score</div>
                  <div className="font-medium tabular-nums">
                    {detail.attempt.score !== null ? `${detail.attempt.score} / ${detail.attempt.maxMarks}` : '—'}
                  </div>
                </div>
                <div className="rounded-md border px-3 py-2">
                  <div className="text-[11px] text-muted-foreground">Answers</div>
                  <div className="font-medium tabular-nums">{detail.attempt.answeredCount} / {detail.attempt.totalQuestions}</div>
                </div>
                <div className="rounded-md border px-3 py-2">
                  <div className="text-[11px] text-muted-foreground">Started</div>
                  <div className="font-medium text-xs">{new Date(detail.attempt.startedAt).toLocaleString()}</div>
                </div>
              </div>

              <div className="rounded-md border px-3 py-2 text-sm">
                <div className="text-[11px] text-muted-foreground mb-1">Integrity</div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span className={detail.integrity.chainVerified ? 'text-emerald-600' : 'text-rose-600'}>
                    chain {detail.integrity.chainVerified ? 'verified' : 'FAILED'}
                  </span>
                  <span>{detail.integrity.savedCount} saves</span>
                  <span>{detail.integrity.heartbeatGaps} heartbeat gaps</span>
                  {detail.integrity.legacyRow ? <span className="text-muted-foreground">pre-chain row</span> : null}
                </div>
              </div>

              {detail.attempt.resultFlagReason ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs">
                  <span className="font-medium">Review flag:</span> {detail.attempt.resultFlagReason}
                </div>
              ) : null}

              {detail.defectReports.length > 0 ? (
                <div className="text-sm">
                  <div className="text-[11px] text-muted-foreground mb-1">Defect reports on this attempt</div>
                  <div className="space-y-1">
                    {detail.defectReports.map((report) => (
                      <div key={report.id} className="rounded border px-2 py-1 text-xs">
                        <span className="font-medium capitalize">{report.category}</span>
                        <span className="text-muted-foreground"> · {report.status} · {report.detail.slice(0, 140)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="text-sm">
                <div className="text-[11px] text-muted-foreground mb-1">Audit events</div>
                <div className="max-h-32 overflow-y-auto rounded border px-2 py-1 text-xs font-mono space-y-1">
                  {detail.audit.length > 0 ? (
                    detail.audit.map((event) => (
                      <div key={event.id}>
                        {new Date(event.createdAt).toLocaleTimeString()} — {event.action} · {event.actorId}
                      </div>
                    ))
                  ) : (
                    <div className="text-muted-foreground">No examination audit events recorded.</div>
                  )}
                </div>
              </div>

              <DialogFooter className="flex-wrap gap-2">
                {detail.attempt.status === 'submitted' ? (
                  <>
                    {detail.attempt.resultFlaggedAt ? (
                      <Button variant="outline" size="sm" onClick={() => void submitUnflag()} disabled={actionBusy}>
                        Clear review flag
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setFlagOpen(true)} disabled={actionBusy}>
                        <Flag className="h-3.5 w-3.5" /> Flag for review
                      </Button>
                    )}
                    <Button size="sm" className="gap-1.5" onClick={() => setRecalcOpen(true)} disabled={actionBusy}>
                      Recalculate result (audited)
                    </Button>
                  </>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => setDetail(null)}>
                  <X className="h-3.5 w-3.5 mr-1" /> Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Flag reason dialog */}
      <Dialog open={flagOpen} onOpenChange={setFlagOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Flag result for review</DialogTitle>
            <DialogDescription>
              The stored result is never changed. The flag adds this attempt to the review
              queue and writes an audit event.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="flag-reason">Reason</Label>
            <Textarea
              id="flag-reason"
              value={flagReason}
              onChange={(event) => setFlagReason(event.target.value)}
              placeholder="e.g. Question 14 was reported defective while this attempt was live…"
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button size="sm" onClick={() => void submitFlag()} disabled={actionBusy || flagReason.trim().length < 3}>
              {actionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Flag for review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Recalculation confirmation */}
      <Dialog open={recalcOpen} onOpenChange={setRecalcOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Recalculate the result</DialogTitle>
            <DialogDescription>
              The stored, integrity-verified responses are re-scored against the frozen
              paper — exactly like a live submission. The before/after score is written to
              the examination audit trail under your identity. The stored responses and the
              frozen paper are never modified.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setRecalcOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={() => void submitRecalculate()} disabled={actionBusy}>
              {actionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Recalculate &amp; audit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

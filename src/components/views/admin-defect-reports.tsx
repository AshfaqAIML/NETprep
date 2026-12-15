'use client'

import * as React from 'react'
import { Flag, RefreshCw, SearchCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

/**
 * Candidate defect reports (Prompt 16).
 *
 * Reports filed from the result review screen. Staff can triage: read the
 * complaint (with the delivered-text snapshot), then resolve or dismiss.
 * Fixing the underlying question happens through the question editor — this
 * surface never mutates frozen attempts or bank rows.
 */

const CATEGORY_LABELS: Record<string, string> = {
  wrong_answer: 'Wrong answer key',
  typo: 'Typo / wording',
  ambiguous: 'Ambiguous options',
  outdated: 'Outdated content',
  broken_image: 'Broken image',
  broken_code: 'Broken code snippet',
  other: 'Other',
}

interface DefectReportRow {
  id: string
  userId: string
  questionId: string
  questionCode: string | null
  attemptId: string | null
  profileCode: string | null
  category: string
  detail: string
  questionText: string
  status: string
  resolution: string | null
  resolvedBy: string | null
  resolvedAt: string | null
  createdAt: string
  question: {
    id: string
    status: string
    verified: boolean
    excerpt: string
  } | null
}

export function DefectReportsManager() {
  const [reports, setReports] = React.useState<DefectReportRow[]>([])
  const [totals, setTotals] = React.useState<Record<string, number>>({})
  const [loading, setLoading] = React.useState(true)
  const [statusFilter, setStatusFilter] = React.useState<string>('open')
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    api
      .adminDefectReports({ status: statusFilter || undefined })
      .then((response: {
        reports: DefectReportRow[]
        totals: Record<string, number>
      }) => {
        if (cancelled) return
        setReports(response.reports ?? [])
        setTotals(response.totals ?? {})
      })
      .catch(() => {
        if (!cancelled) toast.error('Defect reports could not be loaded')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter, reloadKey])

  const resolve = React.useCallback(
    async (id: string, status: 'resolved' | 'dismissed') => {
      setBusyId(id)
      try {
        await api.adminResolveDefectReport(id, { status })
        toast.success(status === 'resolved' ? 'Report resolved' : 'Report dismissed')
        setReloadKey((key) => key + 1)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'The update failed')
      } finally {
        setBusyId(null)
      }
    },
    [],
  )

  const open = totals.open ?? 0
  const resolved = (totals.resolved ?? 0) + (totals.dismissed ?? 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Flag className="h-4 w-4 text-rose-600" />
            Candidate defect reports
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Filed from the examination result review screen. Reports never
            modify attempts, results or scores — they flag bank questions for
            editorial review.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="rounded-none">
            {open} open · {resolved} closed
          </Badge>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-none"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['open', 'resolved', 'dismissed', ''].map((status) => (
          <button
            key={status || 'all'}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={cn(
              'border px-2.5 py-1 text-[11px] font-medium',
              statusFilter === status
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500',
            )}
          >
            {status ? status.charAt(0).toUpperCase() + status.slice(1) : 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : reports.length === 0 ? (
        <div className="border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-xs text-muted-foreground">
          <SearchCheck className="mx-auto mb-2 h-5 w-5 text-slate-400" />
          No defect reports in this view. Candidates report defective questions
          from the result review screen.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 border border-slate-300 bg-white">
          {reports.map((report) => (
            <div key={report.id} className="px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={cn(
                    'rounded-none text-[10px]',
                    report.status === 'open'
                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-800',
                  )}
                >
                  {report.status.toUpperCase()}
                </Badge>
                <Badge variant="outline" className="rounded-none text-[10px]">
                  {CATEGORY_LABELS[report.category] ?? report.category}
                </Badge>
                <span className="font-mono text-[10px] text-slate-500">
                  {report.questionCode ?? report.questionId.slice(0, 10)}
                </span>
                {report.profileCode && (
                  <span className="text-[10px] text-slate-500">{report.profileCode}</span>
                )}
                <span className="text-[10px] text-slate-400">
                  {new Date(report.createdAt).toLocaleString()}
                </span>
                {report.question && (
                  <Badge
                    variant="outline"
                    className={cn(
                      'rounded-none text-[10px]',
                      report.question.status === 'published'
                        ? 'border-emerald-300 text-emerald-700'
                        : 'border-slate-400 text-slate-600',
                    )}
                  >
                    bank: {report.question.status}
                  </Badge>
                )}
              </div>

              <p className="mt-2 line-clamp-2 text-slate-700">
                {report.questionText || '—'}
              </p>
              {report.detail && (
                <p className="mt-1 border-l-2 border-slate-300 pl-2 text-[11px] text-slate-600">
                  “{report.detail}”
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-2">
                {report.status === 'open' ? (
                  <>
                    <Button
                      size="sm"
                      className="h-7 gap-1 rounded-none bg-slate-900 px-2 text-[11px] text-white hover:bg-slate-800"
                      disabled={busyId === report.id}
                      onClick={() => resolve(report.id, 'resolved')}
                    >
                      Resolve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 rounded-none px-2 text-[11px]"
                      disabled={busyId === report.id}
                      onClick={() => resolve(report.id, 'dismissed')}
                    >
                      Dismiss
                    </Button>
                  </>
                ) : (
                  <span className="text-[10px] text-slate-500">
                    {report.status} by {report.resolvedBy ?? 'staff'}
                    {report.resolution ? ` — ${report.resolution}` : ''}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

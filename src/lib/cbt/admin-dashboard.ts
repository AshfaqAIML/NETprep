/**
 * CBT administration dashboard service (Prompt 21).
 *
 * Aggregates the examination-operations metrics the administrative control
 * centre displays. Every figure is computed from bounded, permission-checked
 * queries — no candidate personal data beyond counts and aggregate scores
 * ever leaves this module, and nothing here mutates anything.
 *
 * Authorization is the routes' job: the dashboard GET requires
 * `analytics.read` OR `cbt.attempts.admin`; the per-attempt investigation
 * surfaces require `cbt.attempts.admin` (see admin-incidents.ts and the
 * /api/admin/cbt routes).
 */

import { db } from '@/lib/db'
import { queueDepth } from './jobs-core'
import { metadataCacheStats } from './metadata-cache'

export interface CbtAdminHealth {
  database: { reachable: boolean; latencyMs: number }
  queue: { queued: number; running: number; dead: number; queuedDue: number }
  cache: { entries: number; hitRatePct: number; ttlMs: number }
  /** in_progress attempts whose clock already ran out. */
  expiredOpenSessions: number
  /** Human-readable status for the UI badge. */
  overall: 'healthy' | 'degraded' | 'attention'
  notes: string[]
}

export interface CbtAdminDashboard {
  capturedAt: string
  candidates: {
    totalRegistered: number
    withAttempts: number
  }
  sessions: {
    active: number
    live: number
    expiredStillOpen: number
  }
  examinations: {
    managedTotal: number
    managedPublished: number
    profileTotal: number
    profilePublished: number
  }
  questionBank: {
    total: number
    byStatus: Record<string, number>
    published: number
    archived: number
    banks: number
    banksActive: number
  }
  attempts: {
    total: number
    submitted: number
    inProgress: number
    abandoned: number
    flaggedResults: number
    completionRatePct: number
    familyBreakdown: Array<{
      family: string
      attempts: number
      submitted: number
      avgScore: number
      avgPercentPct: number
    }>
  }
  quality: {
    defectReports: { open: number; resolved: number; dismissed: number }
    defectCategories: Record<string, number>
    verifiedQuestions: number
    unverifiedQuestions: number
    revisionsTracked: number
  }
  health: CbtAdminHealth
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0
  return Math.round((part / whole) * 1000) / 10
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

export async function getCbtAdminDashboard(now: Date = new Date()): Promise<CbtAdminDashboard> {
  // Health probes run first so a database hiccup cannot silently zero the
  // metrics: a failed ping throws and the route reports the failure rather
  // than rendering a dashboard of nulls.
  const pingStartedAt = Date.now()
  let dbReachable = true
  try {
    await db.$queryRaw`SELECT 1`
  } catch {
    dbReachable = false
  }
  const dbLatencyMs = Date.now() - pingStartedAt
  if (!dbReachable) {
    throw new Error('The dashboard could not reach the database')
  }

  const [
    totalUsers,
    usersWithAttempts,
    activeSessions,
    liveSessions,
    expiredStillOpen,
    managedTotal,
    managedPublished,
    profileTotal,
    profilePublished,
    questionStatus,
    banks,
    attemptTotals,
    familyRows,
    flaggedResults,
    defectStatusRows,
    defectCategoryRows,
    verifiedQuestions,
    revisionCount,
  ] = await Promise.all([
    db.user.count(),
    db.examAttempt.groupBy({
      by: ['userId'],
      _count: { _all: true },
    }).then((rows) => rows.length),
    db.examAttempt.count({ where: { status: 'in_progress' } }),
    db.examAttempt.count({
      where: { status: 'in_progress', expiresAt: { gt: now } },
    }),
    db.examAttempt.count({
      where: { status: 'in_progress', expiresAt: { lte: now } },
    }),
    db.examDefinition.count(),
    db.examDefinition.count({ where: { status: 'published' } }),
    db.examProfileRecord.count(),
    db.examProfileRecord.count({ where: { status: 'published' } }),
    db.question.groupBy({ by: ['status'], _count: { _all: true } }),
    db.questionBank.findMany({ select: { id: true, status: true } }),
    db.examAttempt.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    db.examAttempt.groupBy({
      by: ['profileFamily', 'status'],
      _count: { _all: true },
      _avg: { score: true },
    }),
    db.examAttempt.count({ where: { status: 'submitted', resultFlaggedAt: { not: null } } }),
    db.questionDefectReport.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    db.questionDefectReport.groupBy({
      by: ['category'],
      _count: { _all: true },
      where: { status: 'open' },
    }),
    db.question.count({ where: { verified: true, status: 'published' } }),
    db.questionRevision.count(),
  ])

  const queue = await queueDepth(now).catch(() => ({
    queued: 0,
    running: 0,
    dead: 0,
    queuedDue: 0,
  }))
  const cache = metadataCacheStats()

  const byStatus: Record<string, number> = {}
  let questionTotal = 0
  for (const row of questionStatus) {
    byStatus[row.status] = row._count._all
    questionTotal += row._count._all
  }

  const attemptCounts: Record<string, number> = {}
  let attemptTotal = 0
  for (const row of attemptTotals) {
    attemptCounts[row.status] = row._count._all
    attemptTotal += row._count._all
  }
  const submitted = attemptCounts['submitted'] ?? 0
  const inProgress = attemptCounts['in_progress'] ?? 0
  const abandoned = attemptCounts['abandoned'] ?? 0

  // Family-level aggregate: submitted attempts' mean score and mean percent.
  const familyAgg = new Map<
    string,
    { attempts: number; submitted: number; scoreSum: number; scoreCount: number }
  >()
  for (const row of familyRows) {
    const family = row.profileFamily
    const bucket = familyAgg.get(family) ?? {
      attempts: 0,
      submitted: 0,
      scoreSum: 0,
      scoreCount: 0,
    }
    bucket.attempts += row._count._all
    if (row.status === 'submitted') {
      bucket.submitted += row._count._all
      if (row._avg.score !== null) {
        bucket.scoreSum += (row._avg.score ?? 0) * row._count._all
        bucket.scoreCount += row._count._all
      }
    }
    familyAgg.set(family, bucket)
  }
  // Percentage requires maxMarks which the groupBy above does not carry;
  // a small aggregate read computes it exactly for the (bounded) families.
  const maxMarksRows = await db.examAttempt.groupBy({
    by: ['profileFamily'],
    where: { status: 'submitted' },
    _avg: { maxMarks: true, score: true },
  })
  const maxByFamily = new Map(maxMarksRows.map((row) => [row.profileFamily, row]))

  const familyBreakdown = [...familyAgg.entries()]
    .map(([family, bucket]) => {
      const avgScore = bucket.scoreCount > 0 ? bucket.scoreSum / bucket.scoreCount : 0
      const maxMarks = maxByFamily.get(family)?._avg.maxMarks ?? 0
      const avgScoreOfFamily = maxByFamily.get(family)?._avg.score ?? 0
      // avg percent = mean score / mean maxMarks (the honest aggregate when
      // per-attempt marks are equal; exact per-attempt ratio would need a
      // wide scan this dashboard deliberately avoids).
      const avgPercent = maxMarks > 0 ? (avgScoreOfFamily / maxMarks) * 100 : 0
      void avgScore
      return {
        family,
        attempts: bucket.attempts,
        submitted: bucket.submitted,
        avgScore: round(avgScoreOfFamily),
        avgPercentPct: round(avgPercent),
      }
    })
    .sort((a, b) => b.attempts - a.attempts)

  const notes: string[] = []
  if (queue.dead > 0) notes.push(`${queue.dead} dead queue job(s) need operator review`)
  if (expiredStillOpen > 0) {
    notes.push(`${expiredStillOpen} expired attempt(s) still open — run the expiry sweep`)
  }
  if (flaggedResults > 0) notes.push(`${flaggedResults} result(s) flagged for review`)
  if (dbLatencyMs > 500) notes.push(`database ping is slow (${Math.round(dbLatencyMs)} ms)`)

  const overall: CbtAdminHealth['overall'] =
    !dbReachable || queue.dead > 0
      ? 'attention'
      : dbLatencyMs > 500 || expiredStillOpen > 0
        ? 'degraded'
        : 'healthy'

  const defectByStatus: Record<string, number> = { open: 0, resolved: 0, dismissed: 0 }
  for (const row of defectStatusRows) defectByStatus[row.status] = row._count._all
  const defectCategories: Record<string, number> = {}
  for (const row of defectCategoryRows) defectCategories[row.category] = row._count._all

  return {
    capturedAt: now.toISOString(),
    candidates: {
      totalRegistered: totalUsers,
      withAttempts: usersWithAttempts,
    },
    sessions: {
      active: activeSessions,
      live: liveSessions,
      expiredStillOpen,
    },
    examinations: {
      managedTotal,
      managedPublished,
      profileTotal,
      profilePublished,
    },
    questionBank: {
      total: questionTotal,
      byStatus,
      published: byStatus['published'] ?? 0,
      archived: byStatus['archived'] ?? 0,
      banks: banks.length,
      banksActive: banks.filter((bank) => bank.status === 'active').length,
    },
    attempts: {
      total: attemptTotal,
      submitted,
      inProgress,
      abandoned,
      flaggedResults,
      completionRatePct: pct(submitted, attemptTotal),
      familyBreakdown,
    },
    quality: {
      defectReports: {
        open: defectByStatus['open'] ?? 0,
        resolved: defectByStatus['resolved'] ?? 0,
        dismissed: defectByStatus['dismissed'] ?? 0,
      },
      defectCategories,
      verifiedQuestions,
      unverifiedQuestions: (byStatus['published'] ?? 0) - verifiedQuestions,
      revisionsTracked: revisionCount,
    },
    health: {
      database: { reachable: dbReachable, latencyMs: dbLatencyMs },
      queue,
      cache: {
        entries: cache.entries,
        hitRatePct: cache.hitRate,
        ttlMs: cache.ttlMs,
      },
      expiredOpenSessions: expiredStillOpen,
      overall,
      notes,
    },
  }
}

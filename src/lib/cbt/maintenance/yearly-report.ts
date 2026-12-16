/**
 * Year-wise analytics and reporting (Prompt 26 / doc 38 §7).
 *
 * One call assembles the six year-over-year report sections the prompt
 * requires, computed live from the maintenance records and the platform
 * tables:
 *
 *   1. syllabusChanges   — SyllabusChangeRecord rows for the year
 *                          (added / removed / renamed / pattern changes);
 *   2. questionCoverage  — per-bank question counts by status, mapped vs
 *                          unmapped questions and per-unit distribution;
 *   3. pyqAvailability  — PYQ questions by year, answer-key verification
 *                          coverage and the PYQSource registry;
 *   4. questionQuality  — defect reports by status, resolution rate,
 *                          disputed answers and editorial verification;
 *   5. examPatterns      — the year's examination profiles (duration,
 *                          questions, marks, response types, status);
 *   6. candidatePerformance — attempts, submissions, distinct candidates
 *                          and average percentage across the year's
 *                          profiles.
 *
 * The report is read-only: it never writes and never touches results.
 */

import { db } from '@/lib/db'
import { MaintenanceError } from './types'

export interface YearlyReportRequest {
  family: 'UGC_NET' | 'GATE'
  examYear: number
}

export interface YearlyReport {
  family: 'UGC_NET' | 'GATE'
  examYear: number
  syllabusChanges: {
    records: number
    accepted: number
    addedUnits: number
    removedUnits: number
    renamedUnits: number
    patternChanges: number
  }
  questionCoverage: {
    totalQuestions: number
    published: number
    draft: number
    archived: number
    unmapped: number
    perBank: Array<{ bank: string | null; total: number; published: number; archived: number }>
    perUnit: Array<{ unit: string; count: number }>
  }
  pyqAvailability: {
    pyqQuestions: number
    verifiedKeys: number
    answerKeyReferenced: number
    disputed: number
    sources: Array<{
      title: string
      sourceType: string
      verificationStatus: string
      answerKeyAvailable: boolean
    }>
  }
  questionQuality: {
    defectReports: number
    openDefects: number
    resolvedDefects: number
    resolutionRate: number
    editoriallyVerified: number
    disputedAnswers: number
  }
  examPatterns: Array<{
    code: string
    version: string
    status: string
    durationMinutes: number | null
    totalQuestions: number | null
    totalMarks: number | null
    questionTypes: string[]
  }>
  candidatePerformance: {
    attempts: number
    submitted: number
    abandoned: number
    distinctCandidates: number
    avgPercent: number | null
  }
  archive: {
    archivedProfiles: number
  }
}

const TOP_UNITS = 12

export async function buildYearlyReport(request: YearlyReportRequest): Promise<YearlyReport> {
  const { family, examYear } = request
  if (!Number.isInteger(examYear) || examYear < 2000 || examYear > 2100) {
    throw new MaintenanceError(400, 'INVALID_YEAR', 'A valid examination year is required')
  }

  const [
    changeRows,
    questionGroups,
    pyqAgg,
    answerKeyRefs,
    sources,
    defectGroups,
    verifiedCount,
    disputedAnswers,
    profileRows,
    archiveCount,
  ] = await Promise.all([
    db.syllabusChangeRecord.findMany({
      where: { family, examYear },
      select: {
        status: true,
        addedUnits: true,
        removedUnits: true,
        renamedUnits: true,
        patternChanges: true,
      },
    }),
    db.question.groupBy({
      by: ['bankId', 'status'],
      _count: { _all: true },
    }),
    db.question.aggregate({
      _count: { _all: true },
      where: { isPYQ: true },
    }),
    db.question.count({ where: { isPYQ: true, answerKeyRef: { not: null } } }),
    db.pYQSource.findMany({
      where: { examYear },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        title: true,
        sourceType: true,
        verificationStatus: true,
        answerKeyAvailable: true,
      },
    }),
    db.questionDefectReport.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    db.question.count({ where: { verified: true } }),
    db.question.count({ where: { answerConfidence: 'disputed' } }),
    db.examProfileRecord.findMany({
      where: { family, examYear },
      orderBy: { createdAt: 'asc' },
    }),
    db.examinationArchive.count({ where: { family, examYear } }),
  ])

  // Family banks scope the coverage sections (bankId = null is the legacy
  // global pool, which is UGC NET content and counts for both families so
  // legacy questions never disappear from reports).
  const familyBanks = new Set(
    (await db.questionBank.findMany({ where: { family }, select: { id: true } })).map(
      (bank) => bank.id,
    ),
  )
  const inFamily = (bankId: string | null): boolean => bankId === null || familyBanks.has(bankId)

  const unmapped = await db.question.count({
    where: {
      status: { not: 'archived' },
      syllabusUnit: null,
      gateSection: null,
      OR: [{ bankId: null }, { bankId: { in: [...familyBanks] } }],
    },
  })

  // Question coverage -----------------------------------------------------
  const bankIds = [
    ...new Set(questionGroups.map((group) => group.bankId).filter((id): id is string => !!id)),
  ]
  const banks = await db.questionBank.findMany({
    where: { id: { in: bankIds } },
    select: { id: true, code: true },
  })
  const bankCodeById = new Map(banks.map((bank) => [bank.id, bank.code]))
  const perBankMap = new Map<string | null, { bank: string | null; total: number; published: number; archived: number }>()
  for (const group of questionGroups) {
    const key = group.bankId ?? null
    const entry = perBankMap.get(key) ?? {
      bank: key ? (bankCodeById.get(key) ?? 'unknown') : null,
      total: 0,
      published: 0,
      archived: 0,
    }
    entry.total += group._count._all
    if (group.status === 'published') entry.published += group._count._all
    if (group.status === 'archived') entry.archived += group._count._all
    perBankMap.set(key, entry)
  }
  const perBank = [...perBankMap.entries()]
    .filter(([key]) => inFamily(key))
    .map(([, entry]) => entry)
    .sort((a, b) => b.total - a.total)

  const perUnit = await db.question
    .groupBy({
      by: ['syllabusUnit'],
      _count: { _all: true },
      where: { syllabusUnit: { not: null } },
      orderBy: { syllabusUnit: 'asc' },
      take: 200,
    })
    .then((rows) =>
      rows
        .map((row) => ({ unit: row.syllabusUnit ?? 'unknown', count: row._count._all }))
        .sort((a, b) => b.count - a.count)
        .slice(0, TOP_UNITS),
    )

  // PYQ availability ------------------------------------------------------
  const verifiedKeys = await db.question.count({
    where: {
      isPYQ: true,
      verificationStatus: { in: ['officially_verified', 'cross_verified', 'expert_verified'] },
    },
  })
  const disputed = await db.question.count({
    where: { isPYQ: true, verificationStatus: 'disputed' },
  })

  // Question quality -------------------------------------------------------
  const defectTotal = defectGroups.reduce((sum, group) => sum + group._count._all, 0)
  const openDefects = defectGroups
    .filter((group) => group.status !== 'resolved' && group.status !== 'rejected')
    .reduce((sum, group) => sum + group._count._all, 0)
  const resolvedDefects = defectGroups
    .filter((group) => group.status === 'resolved' || group.status === 'rejected')
    .reduce((sum, group) => sum + group._count._all, 0)

  // Candidate performance over the YEAR's profiles -------------------------
  const yearProfileCodes = [...new Set(profileRows.map((row) => row.code))]
  const attempts = await db.examAttempt.findMany({
    where: { profileFamily: family, profileCode: { in: yearProfileCodes } },
    select: { status: true, score: true, maxMarks: true, userId: true },
  })
  const submittedAttempts = attempts.filter((attempt) => attempt.status === 'submitted')
  const distinctCandidates = new Set(attempts.map((attempt) => attempt.userId)).size
  const percentages = submittedAttempts
    .filter((attempt) => attempt.maxMarks > 0)
    .map((attempt) => (attempt.score / attempt.maxMarks) * 100)
  const avgPercent =
    percentages.length > 0
      ? +(percentages.reduce((sum, value) => sum + value, 0) / percentages.length).toFixed(2)
      : null

  const syllabusChanges = {
    records: changeRows.length,
    accepted: changeRows.filter((row) => row.status === 'accepted').length,
    addedUnits: changeRows.reduce((sum, row) => sum + row.addedUnits, 0),
    removedUnits: changeRows.reduce((sum, row) => sum + row.removedUnits, 0),
    renamedUnits: changeRows.reduce((sum, row) => sum + row.renamedUnits, 0),
    patternChanges: changeRows.reduce((sum, row) => sum + row.patternChanges, 0),
  }

  const totalQuestions = questionGroups.reduce((sum, group) => sum + group._count._all, 0)

  return {
    family,
    examYear,
    syllabusChanges,
    questionCoverage: {
      totalQuestions,
      published: questionGroups
        .filter((group) => group.status === 'published')
        .reduce((sum, group) => sum + group._count._all, 0),
      draft: questionGroups
        .filter((group) => group.status === 'draft' || group.status === 'review')
        .reduce((sum, group) => sum + group._count._all, 0),
      archived: questionGroups
        .filter((group) => group.status === 'archived')
        .reduce((sum, group) => sum + group._count._all, 0),
      unmapped,
      perBank,
      perUnit,
    },
    pyqAvailability: {
      pyqQuestions: pyqAgg._count._all,
      verifiedKeys,
      answerKeyReferenced: answerKeyRefs,
      disputed,
      sources,
    },
    questionQuality: {
      defectReports: defectTotal,
      openDefects,
      resolvedDefects,
      resolutionRate: defectTotal > 0 ? +(resolvedDefects / defectTotal).toFixed(4) : 0,
      editoriallyVerified: verifiedCount,
      disputedAnswers,
    },
    examPatterns: profileRows.map((row) => {
      const profile = row.profileJson as Record<string, unknown>
      return {
        code: row.code,
        version: row.version,
        status: row.status,
        durationMinutes: (profile.durationMinutes as number | undefined) ?? null,
        totalQuestions: (profile.totalQuestions as number | undefined) ?? null,
        totalMarks: (profile.totalMarks as number | undefined) ?? null,
        questionTypes: (profile.questionTypes as string[] | undefined) ?? [],
      }
    }),
    candidatePerformance: {
      attempts: attempts.length,
      submitted: submittedAttempts.length,
      abandoned: attempts.filter((attempt) => attempt.status === 'abandoned').length,
      distinctCandidates,
      avgPercent,
    },
    archive: {
      archivedProfiles: archiveCount,
    },
  }
}

'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  ClipboardCheck,
  GraduationCap,
  Search,
  ArrowRight,
  BookOpen,
  Sparkles,
  FileText,
  FileQuestion,
  Timer,
  Library,
  PenTool,
  TrendingUp,
  Flame,
  Target,
  Clock,
  ChevronRight,
  RotateCcw,
  BookMarked,
  Cpu,
  BrainCircuit,
  MonitorPlay,
  ShieldCheck,
  Check,
  Layers,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { GetAppButton } from '@/components/apk/get-app-button'
import { storeCbtOrigin, storeCbtRoute, writeExamHash } from '@/lib/cbt/client'
import type { CbtCatalogueResponse, CbtProfileSummary } from '@/lib/cbt/types'
import { GateSubjectCard } from '@/components/shared/gate-course'
import { GATE_COURSE_GUIDE_DOCS, GATE_COURSE_SUBJECTS, GATE_COURSE_TOTAL_LESSONS } from '@/lib/gate-course/manifest'

/* ------------------------------------------------------------------ */
/* Exam-track presentation config. Live paper data is merged from the  */
/* CBT catalogue at render time; the numbers below are the frozen       */
/* profile values used only if the catalogue API is unreachable.       */
/* ------------------------------------------------------------------ */

interface ExamTrackConfig {
  key: 'UGC_NET' | 'GATE_CS' | 'GATE_DA'
  title: string
  subject: string
  authorityTag: string
  icon: React.ElementType
  gradient: string
  softText: string
  /** GATE tracks: the official-pattern syllabus bullet (UGC NET builds its own list). */
  coreBullet?: string
  fallback: { profileCode: string; questions: number; marks: number; minutes: number }
}

const EXAM_TRACKS: ExamTrackConfig[] = [
  {
    key: 'UGC_NET',
    title: 'UGC NET',
    subject: 'Computer Science & Applications',
    authorityTag: 'NTA · Dec 2026',
    icon: GraduationCap,
    gradient: 'from-emerald-500 to-teal-600',
    softText: 'text-emerald-600 dark:text-emerald-400',
    fallback: { profileCode: 'UGC-NET-DEC-2026', questions: 150, marks: 300, minutes: 180 },
  },
  {
    key: 'GATE_CS',
    title: 'GATE CS&IT',
    subject: 'Computer Science & Information Technology',
    authorityTag: 'IIT Madras · 2027',
    icon: Cpu,
    gradient: 'from-indigo-500 to-blue-600',
    softText: 'text-indigo-600 dark:text-indigo-400',
    coreBullet: 'Official 2027 pattern: General Aptitude, Engineering Math & core CS-IT topics',
    fallback: { profileCode: 'GATE-CS-2027', questions: 65, marks: 100, minutes: 180 },
  },
  {
    key: 'GATE_DA',
    title: 'GATE DS&AI',
    subject: 'Data Science & Artificial Intelligence',
    authorityTag: 'IIT Madras · 2027',
    icon: BrainCircuit,
    gradient: 'from-violet-500 to-purple-600',
    softText: 'text-violet-600 dark:text-violet-400',
    coreBullet: 'Official 2027 pattern: General Aptitude, Engineering Math & core DS-AI topics',
    fallback: { profileCode: 'GATE-DA-2027', questions: 65, marks: 100, minutes: 180 },
  },
]

function entryMatchesTrack(
  entry: { profile: CbtProfileSummary },
  key: ExamTrackConfig['key'],
): boolean {
  const profile = entry.profile
  if (key === 'UGC_NET') return profile.family === 'UGC_NET'
  if (key === 'GATE_CS') return profile.family === 'GATE' && profile.subjectCode === 'CS'
  return profile.family === 'GATE' && profile.subjectCode === 'DA'
}

interface TrackPaper {
  profileCode: string
  questions: number
  marks: number
  minutes: number
  available: boolean
}

function paperForTrack(
  catalogue: CbtCatalogueResponse | null,
  track: ExamTrackConfig,
): TrackPaper {
  const fullPapers = (catalogue?.entries ?? []).filter(
    (entry) => entry.profile.officialPattern,
  )
  const available = fullPapers.find((entry) => entryMatchesTrack(entry, track.key))
  if (available) {
    const p = available.profile
    return {
      profileCode: p.code,
      questions: p.totalQuestions,
      marks: p.totalMarks,
      minutes: p.durationMinutes,
      available: available.availability.available,
    }
  }
  const upcoming = (catalogue?.upcoming ?? []).find((entry) =>
    entryMatchesTrack(entry, track.key),
  )
  if (upcoming) {
    const p = upcoming.profile
    return {
      profileCode: p.code,
      questions: p.totalQuestions,
      marks: p.totalMarks,
      minutes: p.durationMinutes,
      available: false,
    }
  }
  return { ...track.fallback, available: true }
}

const QUICK_ACCESS = [
  { label: 'Practice Test', icon: ClipboardCheck, view: 'practice-tests' as const, color: 'from-indigo-500 to-blue-600' },
  { label: 'Paper I', icon: GraduationCap, view: 'notes' as const, params: { paper: 'I', kind: 'long' }, color: 'from-emerald-500 to-teal-600' },
  { label: 'Paper II', icon: Library, view: 'notes' as const, params: { paper: 'II', kind: 'long' }, color: 'from-violet-500 to-purple-600' },
  { label: 'UGC NET PYQs', icon: FileText, view: 'pyq-dashboard' as const, color: 'from-lime-500 to-emerald-600', featured: true },
  { label: 'Books', icon: BookMarked, view: 'book-library' as const, color: 'from-sky-500 to-indigo-600' },
  { label: 'Notes', icon: PenTool, view: 'notes' as const, color: 'from-rose-500 to-pink-600' },
  { label: 'Cheat Sheets', icon: Sparkles, view: 'cheat-sheets' as const, color: 'from-cyan-500 to-blue-500' },
  { label: 'Practice', icon: FileQuestion, view: 'practice' as const, color: 'from-fuchsia-500 to-pink-600' },
  { label: 'Mock Tests', icon: Timer, view: 'mock-tests' as const, color: 'from-orange-500 to-red-600' },
  { label: 'Revision', icon: RotateCcw, view: 'revision' as const, color: 'from-amber-500 to-orange-600' },
]

export function HomeView() {
  const navigate = useAppStore((s) => s.navigate)
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)
  const [subjects, setSubjects] = React.useState<any[]>([])
  const [notes, setNotes] = React.useState<any[]>([])
  const [cheatSheets, setCheatSheets] = React.useState<any[]>([])
  const [progress, setProgress] = React.useState<any>(null)
  const [pyqStats, setPyqStats] = React.useState<any>(null)
  const [catalogue, setCatalogue] = React.useState<CbtCatalogueResponse | null>(null)
  const [loading, setLoading] = React.useState(true)

  // Hide Commerce/Management/English per request — keep only Paper I + Computer Science for now
  const HIDDEN_SUBJECTS = ['commerce', 'management', 'english']
  React.useEffect(() => {
    Promise.all([
      api.subjects(),
      api.notes({ featured: true, limit: 6 }),
      api.cheatSheets(),
      api.progress().catch(() => null),
      api.pyqStats().catch(() => null),
      api.exams().catch(() => null),
    ])
      .then(([s, n, c, p, pyqS, cat]) => {
        setSubjects(s.subjects.filter((sub: any) => !HIDDEN_SUBJECTS.includes(sub.slug)))
        setNotes(n.notes)
        setCheatSheets(c.cheatSheets)
        setProgress(p)
        setPyqStats(pyqS)
        setCatalogue(cat)
      })
      .finally(() => setLoading(false))
  }, [])

  /* Open the CBT instructions page for a full mock paper, following the
     exact same routing contract as the Mock Tests view. */
  const openExamInstructions = React.useCallback(
    (profileCode: string) => {
      storeCbtOrigin('mock-tests')
      const route = {
        kind: 'instructions' as const,
        id: profileCode,
        profileCode,
      }
      writeExamHash(route)
      storeCbtRoute(route)
      navigate('exam-instructions', { profileCode })
    },
    [navigate],
  )

  // Catalogue-derived platform numbers (fallbacks mirror the frozen profiles).
  const catalogueEntries = catalogue?.entries ?? []
  const officialMockCount =
    catalogueEntries.filter((entry) => entry.profile.officialPattern).length || EXAM_TRACKS.length
  const practiceCount =
    catalogueEntries.filter((entry) => entry.profile.derivedPractice).length || 22
  const pyqTotal = pyqStats?.totalPyqs ?? 53

  return (
    <div>
      {/* ============================ HERO ============================ */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-grid-pattern opacity-30 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        {/* Full-width tri-exam ambient glows */}
        <div className="absolute -top-32 left-0 h-[420px] w-[560px] rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -top-40 left-1/3 h-[420px] w-[520px] rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -top-24 right-0 h-[380px] w-[480px] rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />

        <div className="relative mx-auto max-w-[1800px] px-4 sm:px-6 py-14 sm:py-20">
          {/* Full-width split: message on the left, live exam console on the right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* ---- Left: headline, copy, CTAs, search ---- */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-7"
            >
              <Badge variant="outline" className="mb-4 max-w-full whitespace-normal leading-relaxed bg-background/60 backdrop-blur">
                <Sparkles className="h-3 w-3 mr-1 text-primary" />
                One unified CBT platform · UGC NET · GATE CS&amp;IT · GATE DS&amp;AI
              </Badge>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-balance">
                Prepare smarter for{' '}
                <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
                  UGC NET
                </span>
                ,{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-blue-500 bg-clip-text text-transparent">
                  GATE CS&amp;IT
                </span>{' '}
                &amp;{' '}
                <span className="bg-gradient-to-r from-violet-600 to-purple-500 bg-clip-text text-transparent">
                  GATE DS&amp;AI
                </span>
              </h1>
              <p className="mt-5 text-base sm:text-lg text-muted-foreground text-balance max-w-2xl">
                Full-length, exam-real computer-based mock tests built on the official{' '}
                <span className="text-foreground font-medium">NTA</span> and{' '}
                <span className="text-foreground font-medium">IIT Madras</span> paper
                patterns — sectional practice tests, PYQs, books, notes and progress
                tracking, all in one platform.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row flex-wrap gap-3">
                <Button size="lg" onClick={() => navigate('mock-tests')} className="gap-2">
                  <Timer className="h-4 w-4" />
                  Start a Mock Test
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button size="lg" variant="outline" onClick={() => navigate('subjects')} className="gap-2">
                  <BookOpen className="h-4 w-4" />
                  Explore Study Materials
                </Button>
                <GetAppButton size="lg" variant="outline" className="gap-2" />
              </div>

              {/* Search bar */}
              <button
                onClick={() => setSearchOpen(true)}
                className="mt-8 group flex w-full max-w-xl items-center gap-2 rounded-lg border border-border bg-background/80 px-3 py-2.5 text-sm text-muted-foreground hover:border-primary/50 hover:bg-background transition-colors backdrop-blur"
              >
                <Search className="h-4 w-4" />
                <span>Search books, notes, topics, questions, subjects...</span>
                <kbd className="ml-auto hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">
                  ⌘K
                </kbd>
              </button>
            </motion.div>

            {/* ---- Right: live exam console ---- */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="lg:col-span-5"
            >
              <ExamConsole
                catalogue={catalogue}
                onStart={openExamInstructions}
                onBrowseAll={() => navigate('mock-tests')}
              />
            </motion.div>
          </div>

          {/* Full-width platform stats band */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-12 sm:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <StatChip icon={Layers} label="Exam tracks" value="3" accent="text-emerald-600" hint="UGC NET · GATE CS&IT · GATE DS&AI" />
            <StatChip icon={Timer} label="Official-pattern mock papers" value={officialMockCount} accent="text-indigo-600" hint="NTA & IIT Madras patterns" />
            <StatChip icon={ClipboardCheck} label="Sectional practice tests" value={practiceCount} accent="text-violet-600" hint="Paper-wise & unit-wise" />
            <StatChip icon={FileText} label="UGC NET PYQs" value={pyqTotal} accent="text-lime-600" hint={`Latest: ${pyqStats?.latestYear ?? '2024'}`} />
          </motion.div>
        </div>
      </section>

      {/* ======================= CHOOSE YOUR EXAM ======================= */}
      <section className="mx-auto max-w-[1800px] px-4 sm:px-6 py-12">
        <SectionHeader
          title="Choose Your Exam"
          subtitle="Three complete exam tracks running on one exam-real CBT engine"
          action={{ label: 'All mock tests', onClick: () => navigate('mock-tests') }}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {EXAM_TRACKS.map((track, index) => (
            <ExamTrackCard
              key={track.key}
              track={track}
              paper={paperForTrack(catalogue, track)}
              practiceCount={practiceCount}
              pyqTotal={pyqTotal}
              onStart={openExamInstructions}
              onSecondary={() =>
                navigate(track.key === 'UGC_NET' ? 'practice-tests' : 'mock-tests')
              }
              secondaryLabel={track.key === 'UGC_NET' ? 'Sectional Practice' : 'Mock Library'}
              index={index}
            />
          ))}
        </div>
      </section>

      {/* ========================= QUICK ACCESS ========================= */}
      <section className="mx-auto max-w-[1800px] px-4 sm:px-6 pb-12">
        <SectionHeader title="Quick Access" subtitle="Jump straight to what you need across all three exams" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {QUICK_ACCESS.map((qa) => {
            const Icon = qa.icon
            const isPyq = qa.label === 'UGC NET PYQs'
            const pyqCount = pyqStats?.totalPyqs
            return (
              <button
                key={qa.label}
                onClick={() => navigate(qa.view, qa.params)}
                className={cn(
                  'group relative overflow-hidden rounded-xl border bg-card p-4 text-left transition-all hover:shadow-md hover:-translate-y-0.5',
                  isPyq
                    ? 'border-lime-500/40 hover:border-lime-500/60 ring-1 ring-lime-500/20'
                    : 'border-border hover:border-primary/40',
                )}
              >
                {isPyq && pyqCount > 0 && (
                  <div className="absolute top-2 right-2">
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-lime-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-lime-700 dark:text-lime-300">
                      {pyqCount} PYQs
                    </span>
                  </div>
                )}
                <div className={cn('inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm', qa.color)}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="mt-3 font-semibold text-sm">{qa.label}</div>
                {isPyq && pyqStats?.latestYear ? (
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    Paper 1 + CS Paper 2 · Latest: {pyqStats.latestYear}
                  </div>
                ) : (
                  <div className="mt-0.5 text-xs text-muted-foreground flex items-center gap-0.5">
                    Open <ChevronRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                )}
              </button>
            )
          })}
        </div>

        {/* PYQ subject breakdown */}
        {pyqStats?.subjectBreakdown && pyqStats.subjectBreakdown.length > 0 && (
          <div className="mt-4 rounded-lg border border-lime-500/20 bg-lime-500/5 p-4">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="h-4 w-4 text-lime-600" />
              <span className="text-sm font-semibold">UGC NET PYQs available by subject</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {pyqStats.subjectBreakdown.map((s: any) => (
                <button
                  key={s.slug}
                  onClick={() => navigate('pyqs', { subject: s.slug })}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs hover:border-lime-500/40 hover:bg-lime-500/5 transition-colors"
                >
                  <span className="font-medium">{s.name}</span>
                  <Badge variant="secondary" className="text-[9px] h-4 px-1">{s.pyqCount}</Badge>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ===================== UGC NET SUBJECTS ===================== */}
      <section className="mx-auto max-w-[1800px] px-4 sm:px-6 py-6">
        <SectionHeader
          title="UGC NET Paper II Subjects"
          subtitle="Deep-dive study materials for UGC NET Computer Science & Applications"
          action={{ label: 'View all', onClick: () => navigate('subjects') }}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading
            ? [...Array(6)].map((_, i) => <Skeleton key={i} className="h-44 w-full" />)
            : subjects.slice(0, 6).map((s) => (
                <SubjectCard key={s.id} subject={s} onClick={() => navigate('subject-detail', { slug: s.slug })} />
              ))}
        </div>
      </section>

      {/* ===================== GATE CS & IT SUBJECTS ===================== */}
      <section className="mx-auto max-w-[1800px] px-4 sm:px-6 py-12">
        <SectionHeader
          title="GATE CS & IT Subjects"
          subtitle={`The complete GATE 2027 CS & IT course — ${GATE_COURSE_SUBJECTS.length} subjects, ${GATE_COURSE_TOTAL_LESSONS} lessons with practice sets and answer keys`}
          action={{ label: 'View full course', onClick: () => navigate('gate-course') }}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {GATE_COURSE_SUBJECTS.map((subject, index) => (
            <GateSubjectCard
              key={subject.slug}
              subject={subject}
              index={index}
              onClick={() => navigate('gate-subject', { slug: subject.slug })}
            />
          ))}
        </div>

        {/* Course-guide strip: the two reference documents */}
        <div className="mt-4 rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-4">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-sm font-semibold">Start with the Course Guide</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {GATE_COURSE_GUIDE_DOCS.map((doc) => (
              <button
                key={doc.slug}
                onClick={() => navigate('gate-chapter', { subject: 'course-guide', chapter: doc.slug })}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-colors"
              >
                <span className="font-medium">{doc.title}</span>
                <Badge variant="secondary" className="text-[9px] h-4 px-1">{doc.readingTime} min</Badge>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===================== STUDY RESOURCES ===================== */}
      <section className="mx-auto max-w-[1800px] px-4 sm:px-6 py-12">
        <SectionHeader
          title="UGC NET Study Resources"
          subtitle="Featured notes and cheat sheets curated for serious aspirants"
          action={{ label: 'Browse all notes', onClick: () => navigate('notes') }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading
            ? [...Array(6)].map((_, i) => <Skeleton key={i} className="h-48 w-full" />)
            : notes.slice(0, 6).map((n) => (
                <NoteCard
                  key={n.id}
                  note={n}
                  onClick={() => navigate('note-reader', { slug: n.slug })}
                />
              ))}
        </div>
      </section>

      {/* ===================== YOUR PREPARATION ===================== */}
      {progress && (
        <section className="mx-auto max-w-[1800px] px-4 sm:px-6 py-6">
          <SectionHeader
            title="Your Preparation"
            subtitle="A snapshot of your current progress"
            action={{ label: 'Open dashboard', onClick: () => navigate('dashboard') }}
          />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Target className="h-4 w-4 text-primary" />
                  Subject Progress
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {progress.subjectProgress.slice(0, 4).map((sp: any) => (
                  <div key={sp.subjectId} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{sp.subjectName}</span>
                      <span className="text-muted-foreground">{sp.completed}/{sp.total} topics · {sp.percentage}%</span>
                    </div>
                    <Progress value={sp.percentage} className="h-1.5" />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  Quick Stats
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                <StatBox label="Accuracy" value={`${progress.summary.accuracy}%`} icon={Target} />
                <StatBox label="Mock Tests" value={progress.summary.mockAttempts} icon={Timer} />
                <StatBox label="Study Hours" value={progress.summary.totalStudyHours} icon={Clock} />
                <StatBox label="Streak" value={`${progress.summary.streak}d`} icon={Flame} />
              </CardContent>
            </Card>
          </div>
        </section>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Right-hand hero panel: the three exam tracks with live paper data. */
/* ------------------------------------------------------------------ */

function ExamConsole({
  catalogue,
  onStart,
  onBrowseAll,
}: {
  catalogue: CbtCatalogueResponse | null
  onStart: (profileCode: string) => void
  onBrowseAll: () => void
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card/80 backdrop-blur shadow-xl shadow-black/5">
      {/* Console header */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 via-indigo-500 to-violet-600 text-white shadow-sm">
            <MonitorPlay className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold leading-tight">Exam-Real CBT Console</div>
            <div className="text-[11px] text-muted-foreground">Official patterns · server-timed · resume anytime</div>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </span>
          Live
        </span>
      </div>

      {/* Exam rows */}
      <div className="divide-y divide-border">
        {EXAM_TRACKS.map((track) => {
          const paper = paperForTrack(catalogue, track)
          const Icon = track.icon
          return (
            <button
              key={track.key}
              type="button"
              disabled={!paper.available}
              onClick={() => onStart(paper.profileCode)}
              className={cn(
                'group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors',
                paper.available ? 'hover:bg-muted/50' : 'cursor-not-allowed opacity-60',
              )}
            >
              <div
                className={cn(
                  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md',
                  track.gradient,
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{track.title}</span>
                  <Badge variant="secondary" className="hidden sm:inline-flex text-[9px] h-4 px-1.5">
                    {track.authorityTag}
                  </Badge>
                </div>
                <div className="truncate text-xs text-muted-foreground">{track.subject}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums text-muted-foreground">
                  <span>{paper.questions} questions</span>
                  <span aria-hidden>·</span>
                  <span>{paper.marks} marks</span>
                  <span aria-hidden>·</span>
                  <span>{paper.minutes} min</span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold',
                    paper.available
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {paper.available ? 'Ready' : 'Preparing'}
                </span>
                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary">
                  Start
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Console footer */}
      <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/40 px-5 py-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Same engine as the real exam — palettes, timers, review marking
        </span>
        <button
          type="button"
          onClick={onBrowseAll}
          className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold hover:underline"
        >
          All mock tests
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* "Choose Your Exam" card: rich per-exam detail with live paper data. */
/* ------------------------------------------------------------------ */

function ExamTrackCard({
  track,
  paper,
  practiceCount,
  pyqTotal,
  onStart,
  onSecondary,
  secondaryLabel,
  index,
}: {
  track: ExamTrackConfig
  paper: TrackPaper
  practiceCount: number
  pyqTotal: number
  onStart: (profileCode: string) => void
  onSecondary: () => void
  secondaryLabel: string
  index: number
}) {
  const Icon = track.icon

  const features =
    track.key === 'UGC_NET'
      ? [
          `Full mock: Paper I + Paper II CS — ${paper.questions} questions · ${paper.marks} marks`,
          `${practiceCount} sectional practice tests — paper-wise & unit-wise`,
          `${pyqTotal} previous-year questions · books · notes · cheat sheets`,
        ]
      : [
          track.coreBullet ?? '',
          'MCQ · multiple-select (MSQ) · numerical-answer (NAT) questions',
          'Virtual calculator & 180-minute server-timed session',
        ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 + index * 0.08 }}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card p-6 transition-all hover:shadow-lg hover:-translate-y-0.5"
    >
      <div className={cn('absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', track.gradient)} />
      <div
        className={cn(
          'absolute -right-20 -top-20 h-48 w-48 rounded-full bg-gradient-to-br opacity-10 blur-2xl pointer-events-none',
          track.gradient,
        )}
      />

      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md',
            track.gradient,
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
        <Badge variant="outline" className="text-[10px] shrink-0">{track.authorityTag}</Badge>
      </div>

      <h3 className="mt-4 text-xl font-bold tracking-tight">{track.title}</h3>
      <p className="mt-0.5 text-xs text-muted-foreground">{track.subject}</p>

      {/* Live paper stats */}
      <div className="mt-4 grid grid-cols-3 gap-2">
        <MiniStat value={paper.questions} label="Questions" />
        <MiniStat value={paper.marks} label="Marks" />
        <MiniStat value={paper.minutes} label="Minutes" />
      </div>

      {/* What you get */}
      <ul className="mt-4 flex-1 space-y-2.5">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Check className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', track.softText)} />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {/* Actions */}
      <div className="mt-5 flex gap-2">
        <Button
          size="sm"
          disabled={!paper.available}
          onClick={() => onStart(paper.profileCode)}
          className="flex-1 gap-1.5"
        >
          <Timer className="h-3.5 w-3.5" />
          Start Mock Test
        </Button>
        <Button size="sm" variant="outline" onClick={onSecondary} className="flex-1">
          {secondaryLabel}
        </Button>
      </div>
    </motion.div>
  )
}

function MiniStat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 px-2.5 py-2 text-center">
      <div className="text-base font-bold tabular-nums leading-none">{value}</div>
      <div className="mt-1 text-[10px] text-muted-foreground">{label}</div>
    </div>
  )
}

function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-2">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {action && (
        <Button variant="ghost" size="sm" onClick={action.onClick} className="gap-1 text-muted-foreground">
          {action.label}
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  )
}

function StatChip({
  icon: Icon,
  label,
  value,
  accent,
  hint,
}: {
  icon: React.ElementType
  label: string
  value: string | number
  accent?: string
  hint?: string
}) {
  return (
    <div className="rounded-lg border border-border bg-card/60 backdrop-blur px-4 py-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className={cn('h-3.5 w-3.5', accent)} />
        {label}
      </div>
      <div className={cn('mt-1 text-xl font-bold tabular-nums', accent)}>{value}</div>
      {hint && <div className="mt-0.5 text-[10px] text-muted-foreground truncate">{hint}</div>}
    </div>
  )
}

function SubjectCard({ subject, onClick }: { subject: any; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group relative overflow-hidden rounded-xl border border-border bg-card p-5 text-left transition-all hover:shadow-md hover:border-primary/40"
    >
      <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', subject.color ?? 'from-emerald-500 to-teal-600')} />
      <div className="flex items-start justify-between">
        <div className={cn('inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm', subject.color ?? 'from-emerald-500 to-teal-600')}>
          <Library className="h-5 w-5" />
        </div>
        <Badge variant="outline" className="text-[10px]">Code {subject.code}</Badge>
      </div>
      <h3 className="mt-3 font-semibold leading-tight">{subject.name}</h3>
      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{subject.description}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><BookOpen className="h-3 w-3" />{subject._count?.units ?? 0} units</span>
        <span className="inline-flex items-center gap-1"><PenTool className="h-3 w-3" />{subject._count?.notes ?? 0} notes</span>
        <span className="inline-flex items-center gap-1"><FileQuestion className="h-3 w-3" />{subject._count?.questions ?? 0} Qs</span>
      </div>
    </button>
  )
}

function NoteCard({ note, onClick }: { note: any; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group relative overflow-hidden rounded-xl border border-border bg-card p-5 text-left transition-all hover:shadow-md hover:border-primary/40 hover:-translate-y-0.5"
    >
      <div className="flex items-center justify-between">
        {note.subject && (
          <Badge variant="secondary" className="text-[10px]">{note.subject.name}</Badge>
        )}
        <Badge variant="outline" className="text-[10px]">{note.difficulty}</Badge>
      </div>
      <h3 className="mt-3 font-semibold leading-tight line-clamp-2">{note.title}</h3>
      <p className="mt-1 text-xs text-muted-foreground line-clamp-3">{note.excerpt}</p>
      <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{note.readingTime} min read</span>
        <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" />{note.views ?? 0} views</span>
      </div>
    </button>
  )
}

function StatBox({ label, value, icon: Icon }: { label: string; value: string | number; icon: React.ElementType }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <div className="mt-1 text-lg font-bold leading-none">{value}</div>
      <div className="text-[10px] text-muted-foreground mt-1">{label}</div>
    </div>
  )
}

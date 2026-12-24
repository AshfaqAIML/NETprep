'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  GraduationCap,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Markdown } from '@/components/shared/markdown'
import { useAppStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import {
  GATE_COURSE_GUIDE_DOCS,
  GATE_COURSE_SUBJECTS,
  gateCourseChapter,
  gateCourseSubject,
  type GateCourseChapter,
} from '@/lib/gate-course/manifest'
import { gateSubjectIcon } from '@/components/shared/gate-course'

/**
 * GATE CS & IT chapter reader.
 *
 * The chapter body is a static file under /gate-course/ (copied verbatim
 * from the generated course), streamed to this reader and rendered with the
 * same GFM + KaTeX pipeline the UGC NET note reader uses.
 */
export function GateChapterReaderView() {
  const { viewParams, navigate } = useAppStore()
  const subjectSlug = (viewParams.subject as string) ?? ''
  const chapterSlug = (viewParams.chapter as string) ?? ''

  const isGuide = subjectSlug === 'course-guide'
  const subject = isGuide ? undefined : gateCourseSubject(subjectSlug)
  const chapter: GateCourseChapter | undefined = isGuide
    ? GATE_COURSE_GUIDE_DOCS.find((d) => d.slug === chapterSlug)
    : gateCourseChapter(subjectSlug, chapterSlug)
    ?? subject?.companions.find((c) => c.slug === chapterSlug)

  const [content, setContent] = React.useState<string | null>(null)
  const [error, setError] = React.useState(false)

  React.useEffect(() => {
    if (!chapter) return
    setContent(null)
    setError(false)
    window.scrollTo({ top: 0 })
    let cancelled = false
    fetch(chapter.md)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load chapter (${res.status})`)
        return res.text()
      })
      .then((text) => {
        if (!cancelled) setContent(text)
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [chapter?.md])

  if (!chapter || (!subject && !isGuide)) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8">
        <Button variant="ghost" size="sm" onClick={() => navigate('gate-course')} className="gap-1 text-muted-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />
          GATE course
        </Button>
        <p className="mt-6 text-muted-foreground">Chapter not found.</p>
      </div>
    )
  }

  // Reader sequence: this subject's chapters then its companion volumes.
  const sequence: GateCourseChapter[] = subject
    ? [...subject.chapters, ...subject.companions]
    : GATE_COURSE_GUIDE_DOCS
  const position = sequence.findIndex((c) => c.slug === chapter.slug)
  const prev = position > 0 ? sequence[position - 1] : null
  const next = position < sequence.length - 1 ? sequence[position + 1] : null

  const backToSubject = () =>
    isGuide
      ? navigate('gate-course')
      : navigate('gate-subject', { slug: subjectSlug })

  const subjectLabel = isGuide ? 'Course Guide' : subject?.name
  const Icon = subject ? gateSubjectIcon(subject) : GraduationCap

  return (
    <article className="mx-auto max-w-4xl px-4 sm:px-6 py-8">
      <Button variant="ghost" size="sm" onClick={backToSubject} className="mb-4 gap-1 text-muted-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />
        {subjectLabel}
      </Button>

      {/* ---------- Chapter header ---------- */}
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mb-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-[10px]">GATE CS & IT</Badge>
          {subject && (
            <Badge variant="secondary" className="text-[10px]">{subject.name}</Badge>
          )}
          {typeof chapter.number === 'number' && (
            <Badge variant="outline" className="text-[10px]">Chapter {chapter.number}</Badge>
          )}
        </div>
        <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-balance">
          {chapter.title}
        </h1>
        <p className="mt-2 text-muted-foreground text-balance">{chapter.excerpt}</p>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {chapter.readingTime} min read
          </span>
          <span className="inline-flex items-center gap-1">
            <FileText className="h-3.5 w-3.5" />
            {(chapter.words / 1000).toFixed(1)}k words
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" />
            NETPrep GATE course
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" asChild>
            <a href={chapter.pdf} download className="gap-1.5">
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </a>
          </Button>
          {subject && (
            <Button size="sm" variant="ghost" onClick={() => navigate('mock-tests')} className="gap-1.5 text-muted-foreground">
              Test this subject — mock papers
            </Button>
          )}
        </div>
      </motion.header>

      <div className={cn('h-px bg-border mb-6')} />

      {/* ---------- Chapter body ---------- */}
      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm text-muted-foreground">
          This chapter could not be loaded. Please try again in a moment.
        </div>
      ) : content === null ? (
        <div>
          <Skeleton className="h-6 w-2/3 mb-4" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-5/6 mb-2" />
          <Skeleton className="h-4 w-4/6 mb-8" />
          <Skeleton className="h-32 w-full mb-4" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ) : (
        <Markdown content={content} />
      )}

      {/* ---------- Prev / next chapter ---------- */}
      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {prev ? (
          <button
            onClick={() =>
              navigate('gate-chapter', { subject: subjectSlug, chapter: prev.slug })
            }
            className="group rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-indigo-500/40"
          >
            <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              <ChevronLeft className="h-3 w-3" />
              Previous
            </div>
            <div className="mt-1 font-semibold text-sm line-clamp-1">{prev.title}</div>
          </button>
        ) : (
          <div />
        )}
        {next && (
          <button
            onClick={() =>
              navigate('gate-chapter', { subject: subjectSlug, chapter: next.slug })
            }
            className="group rounded-xl border border-border bg-card p-4 text-right transition-all hover:border-indigo-500/40 sm:col-start-2"
          >
            <div className="flex items-center justify-end gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Next
              <ChevronRight className="h-3 w-3" />
            </div>
            <div className="mt-1 font-semibold text-sm line-clamp-1">{next.title}</div>
          </button>
        )}
      </div>

      {/* ---------- Finish-of-subject prompt ---------- */}
      {!next && subject && (
        <div className="mt-6 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5 text-sm text-muted-foreground">
          You reached the end of <span className="font-medium text-foreground">{subject.name}</span>.
          Rehearse the whole subject under exam conditions with the official-pattern{' '}
          <button
            onClick={() => navigate('mock-tests')}
            className="font-semibold text-foreground hover:underline"
          >
            GATE CS mock paper
          </button>
          , or continue with the next subject in the course.
        </div>
      )}
    </article>
  )
}

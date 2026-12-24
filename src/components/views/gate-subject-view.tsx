'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Lightbulb,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAppStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import {
  GATE_COURSE_SUBJECTS,
  gateCourseSubject,
} from '@/lib/gate-course/manifest'
import { GateChapterRow, gateSubjectIcon } from '@/components/shared/gate-course'

/**
 * GATE CS & IT subject page: subject overview, the how-to-study guidance from
 * the course, the numbered lesson list and the companion practice volumes.
 */
export function GateSubjectView() {
  const { viewParams, navigate } = useAppStore()
  const slug = (viewParams.slug as string) ?? ''

  const subject = gateCourseSubject(slug)

  React.useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [slug])

  if (!subject) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8">
        <Button variant="ghost" size="sm" onClick={() => navigate('gate-course')} className="gap-1 text-muted-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />
          GATE course
        </Button>
        <p className="mt-6 text-muted-foreground">GATE subject not found.</p>
      </div>
    )
  }

  const Icon = gateSubjectIcon(subject)
  const totalReading = [...subject.chapters, ...subject.companions].reduce(
    (sum, c) => sum + c.readingTime,
    0,
  )
  const order = GATE_COURSE_SUBJECTS.findIndex((s) => s.slug === subject.slug)
  const prev = order > 0 ? GATE_COURSE_SUBJECTS[order - 1] : null
  const next = order < GATE_COURSE_SUBJECTS.length - 1 ? GATE_COURSE_SUBJECTS[order + 1] : null

  return (
    <div className="mx-auto max-w-[1800px] px-4 sm:px-6 py-8">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('gate-course')}
        className="mb-4 gap-1 text-muted-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        GATE CS & IT course
      </Button>

      {/* ---------- Subject header ---------- */}
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8"
      >
        <div className={cn('absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r', subject.gradient)} />
        <div
          className={cn(
            'absolute -right-24 -top-24 h-56 w-56 rounded-full bg-gradient-to-br opacity-10 blur-2xl pointer-events-none',
            subject.gradient,
          )}
        />
        <div className="relative flex flex-wrap items-start gap-4">
          <div
            className={cn(
              'inline-flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md',
              subject.gradient,
            )}
          >
            <Icon className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-[10px]">GATE · {subject.code}</Badge>
              <Badge variant="secondary" className="text-[10px]">{subject.tagline}</Badge>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Complete
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">{subject.name}</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground text-balance">
              {subject.description}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5" />
                {subject.chapters.length} lessons
                {subject.companions.length > 0 && ` + ${subject.companions.length} practice volumes`}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {Math.floor(totalReading / 60)}h {totalReading % 60}m of reading
              </span>
            </div>
          </div>
        </div>
      </motion.header>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ---------- Lesson list ---------- */}
        <div className="lg:col-span-2">
          <h2 className="text-xl font-bold tracking-tight">Lessons</h2>
          <p className="text-sm text-muted-foreground mt-0.5 mb-4">
            Read in order — each lesson builds on the previous one
          </p>
          <div className="space-y-3">
            {subject.chapters.map((chapter) => (
              <GateChapterRow
                key={chapter.slug}
                chapter={chapter}
                onRead={() => navigate('gate-chapter', { subject: subject.slug, chapter: chapter.slug })}
              />
            ))}
          </div>

          {/* Companion practice volumes */}
          {subject.companions.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xl font-bold tracking-tight">Companion practice volumes</h2>
              <p className="text-sm text-muted-foreground mt-0.5 mb-4">
                Timed sets, question banks and problem-solving lessons for this subject
              </p>
              <div className="space-y-3">
                {subject.companions.map((companion) => (
                  <GateChapterRow
                    key={companion.slug}
                    chapter={companion}
                    variant="companion"
                    onRead={() =>
                      navigate('gate-chapter', { subject: subject.slug, chapter: companion.slug })
                    }
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ---------- Study guidance sidebar ---------- */}
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                How to study this subject
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5">
                {subject.howToStudy.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    {tip}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Inside every lesson</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              {[
                'Worked examples solved step by step',
                'Technical-term tables with plain-English meanings',
                'GATE-level points and question patterns',
                'Common-mistake lists',
                'Quick-revision boxes and summary tables',
                'Ten practice questions with an answer key',
              ].map((point) => (
                <div key={point} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {point}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ---------- Prev / next subject ---------- */}
      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {prev ? (
          <button
            onClick={() => navigate('gate-subject', { slug: prev.slug })}
            className="group rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-indigo-500/40"
          >
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Previous subject
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-sm">
              <span className="text-muted-foreground group-hover:text-foreground transition-colors">←</span>
              {prev.name}
            </div>
          </button>
        ) : (
          <div />
        )}
        {next && (
          <button
            onClick={() => navigate('gate-subject', { slug: next.slug })}
            className="group rounded-xl border border-border bg-card p-4 text-right transition-all hover:border-indigo-500/40 sm:col-start-2"
          >
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Next subject
            </div>
            <div className="mt-1 flex items-center justify-end gap-1.5 font-semibold text-sm">
              {next.name}
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        )}
      </div>
    </div>
  )
}

/** Loading shell kept for symmetry with the other subject views. */
export function GateSubjectSkeleton() {
  return (
    <div className="mx-auto max-w-[1800px] px-4 sm:px-6 py-8">
      <Skeleton className="h-32 w-full mb-6" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

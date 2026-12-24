'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import { BookOpen, CheckCircle2, Clock, Download, FileQuestion, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  GATE_COURSE_ICON_MAP,
  type GateCourseChapter,
  type GateCourseSubject,
} from '@/lib/gate-course/manifest'

/**
 * Shared presentation pieces for the GATE CS & IT course views:
 * subject cards (home + course map), chapter rows (subject view) and the
 * chapter badge helpers. GATE keeps its own indigo identity so the track
 * reads as a sibling of the emerald UGC NET sections, not a clone.
 */

export function gateSubjectIcon(subject: GateCourseSubject): React.ElementType {
  return GATE_COURSE_ICON_MAP[subject.icon] ?? BookOpen
}

/** Subject card shown on the home page and the full course map. */
export function GateSubjectCard({
  subject,
  onClick,
  index = 0,
}: {
  subject: GateCourseSubject
  onClick: () => void
  index?: number
}) {
  const Icon = gateSubjectIcon(subject)
  const totalReading = [...subject.chapters, ...subject.companions].reduce(
    (sum, c) => sum + c.readingTime,
    0,
  )

  return (
    <motion.button
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.4) }}
      onClick={onClick}
      className="group relative overflow-hidden rounded-xl border border-border bg-card p-5 text-left transition-all hover:shadow-md hover:border-indigo-500/40 hover:-translate-y-0.5"
    >
      <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r', subject.gradient)} />
      <div className="flex items-start justify-between gap-2">
        <div
          className={cn(
            'inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm',
            subject.gradient,
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge variant="outline" className="text-[10px] shrink-0">GATE · {subject.code}</Badge>
          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3 w-3" />
            Complete
          </span>
        </div>
      </div>
      <h3 className="mt-3 font-semibold leading-tight">{subject.name}</h3>
      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{subject.description}</p>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <BookOpen className="h-3 w-3" />
          {subject.chapters.length} lessons
        </span>
        {subject.companions.length > 0 && (
          <span className="inline-flex items-center gap-1">
            <FileQuestion className="h-3 w-3" />
            {subject.companions.length} practice volumes
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {Math.round(totalReading / 60)}h read
        </span>
      </div>
    </motion.button>
  )
}

/** Numbered chapter row inside a subject view (lesson or companion volume). */
export function GateChapterRow({
  chapter,
  onRead,
  variant = 'chapter',
}: {
  chapter: GateCourseChapter
  onRead: () => void
  variant?: 'chapter' | 'companion'
}) {
  const isChapter = variant === 'chapter' && typeof chapter.number === 'number'
  return (
    <div className="group flex items-start gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-indigo-500/40">
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white bg-gradient-to-br',
          isChapter ? 'from-indigo-500 to-blue-600' : 'from-violet-500 to-purple-600',
        )}
        title={variant === 'companion' ? 'Companion volume' : `Chapter ${chapter.number}`}
      >
        {isChapter ? chapter.number : <FileText className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-semibold leading-tight text-sm">{chapter.title}</h4>
          {variant === 'companion' && (
            <Badge variant="secondary" className="text-[9px] h-4 px-1.5">Practice volume</Badge>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{chapter.excerpt}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {chapter.readingTime} min
          </span>
          <span className="inline-flex items-center gap-1">
            <FileText className="h-3 w-3" />
            {(chapter.words / 1000).toFixed(1)}k words
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:flex-row sm:items-center">
        <Button size="sm" onClick={onRead} className="gap-1.5">
          <BookOpen className="h-3.5 w-3.5" />
          Read
        </Button>
        <Button
          size="sm"
          variant="outline"
          asChild
        >
          <a href={chapter.pdf} download>
            <Download className="h-3.5 w-3.5" />
            PDF
          </a>
        </Button>
      </div>
    </div>
  )
}

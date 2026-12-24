'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileQuestion,
  GraduationCap,
  Timer,
  FileText,
  Download,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAppStore } from '@/lib/store'
import { storeCbtOrigin, storeCbtRoute, writeExamHash } from '@/lib/cbt/client'
import { cn } from '@/lib/utils'
import {
  GATE_COURSE_GUIDE_DOCS,
  GATE_COURSE_SUBJECTS,
  GATE_COURSE_TOTAL_LESSONS,
  GATE_COURSE_TOTAL_COMPANIONS,
} from '@/lib/gate-course/manifest'
import { GateSubjectCard } from '@/components/shared/gate-course'

/**
 * GATE CS & IT — the full course map.
 *
 * Everything here ships from the generated course in the repo: 11 subjects,
 * GATE_COURSE_TOTAL_LESSONS lessons and companion practice volumes, rendered
 * from static files under /gate-course/. The page mirrors the study
 * architecture the site already uses for UGC NET subjects, in the GATE
 * indigo identity.
 */
export function GateCourseView() {
  const navigate = useAppStore((s) => s.navigate)

  const openGateMock = React.useCallback(() => {
    const profileCode = 'GATE-CS-2027'
    storeCbtOrigin('mock-tests')
    const route = { kind: 'instructions' as const, id: profileCode, profileCode }
    writeExamHash(route)
    storeCbtRoute(route)
    navigate('exam-instructions', { profileCode })
  }, [navigate])

  const stats = [
    { label: 'Subjects', value: GATE_COURSE_SUBJECTS.length, icon: BookOpen },
    { label: 'Lessons', value: GATE_COURSE_TOTAL_LESSONS, icon: FileText },
    { label: 'Practice volumes', value: GATE_COURSE_TOTAL_COMPANIONS, icon: FileQuestion },
    { label: 'Total reading', value: '≈ 38 h', icon: Clock },
  ]

  return (
    <div>
      {/* ---------- Hero: GATE indigo band ---------- */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute -top-32 left-1/4 h-[380px] w-[520px] rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -top-20 right-0 h-[320px] w-[420px] rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />
        <div className="relative mx-auto max-w-[1800px] px-4 sm:px-6 py-12 sm:py-16">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('home')}
            className="mb-4 gap-1 text-muted-foreground"
          >
            ← Home
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="bg-background/60">
              <GraduationCap className="h-3 w-3 mr-1 text-indigo-600 dark:text-indigo-400" />
              GATE 2027 · CS & IT · IIT Madras pattern
            </Badge>
            <Badge variant="secondary" className="text-[10px]">
              <CheckCircle2 className="h-3 w-3 mr-0.5 text-emerald-600 dark:text-emerald-400" />
              Course complete
            </Badge>
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance">
            The{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-blue-500 bg-clip-text text-transparent">
              GATE CS & IT
            </span>{' '}
            complete course
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-muted-foreground text-balance">
            Textbook-quality study material for the official GATE 2027 syllabus — every lesson
            has worked examples, term tables, GATE-level points, common-mistake lists and ten
            practice questions with an answer key. Study online, or download every chapter as
            a PDF.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="lg" onClick={openGateMock} className="gap-2">
              <Timer className="h-4 w-4" />
              Start GATE CS Mock Test
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() =>
                navigate('gate-chapter', {
                  subject: 'course-guide',
                  chapter: GATE_COURSE_GUIDE_DOCS[0]?.slug,
                })
              }
              className="gap-2"
            >
              <BookOpen className="h-4 w-4" />
              Read the Official Syllabus
            </Button>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {stats.map((s) => {
              const Icon = s.icon
              return (
                <div key={s.label} className="rounded-lg border border-border bg-card/60 backdrop-blur px-4 py-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    {s.label}
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums">{s.value}</div>
                </div>
              )
            })}
          </motion.div>
        </div>
      </section>

      {/* ---------- Course guide reference documents ---------- */}
      <section className="mx-auto max-w-[1800px] px-4 sm:px-6 py-10">
        <h2 className="text-2xl font-bold tracking-tight">Course Guide</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          The two reference documents every aspirant should open first
        </p>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {GATE_COURSE_GUIDE_DOCS.map((doc) => (
            <Card key={doc.slug} className="group transition-colors hover:border-indigo-500/40">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-sm">
                    <FileText className="h-5 w-5" />
                  </div>
                  <Badge variant="outline" className="text-[10px]">Reference</Badge>
                </div>
                <h3 className="mt-3 font-semibold leading-tight">{doc.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{doc.excerpt}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {doc.readingTime} min · {(doc.words / 1000).toFixed(1)}k words
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        navigate('gate-chapter', { subject: 'course-guide', chapter: doc.slug })
                      }
                      className="gap-1.5"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Read
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a href={doc.pdf} download>
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </a>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ---------- The 11 subjects ---------- */}
      <section className="mx-auto max-w-[1800px] px-4 sm:px-6 pb-14">
        <h2 className="text-2xl font-bold tracking-tight">All subjects</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Official 2027 syllabus order — click a subject to open its lessons
        </p>
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {GATE_COURSE_SUBJECTS.map((subject, index) => (
            <GateSubjectCard
              key={subject.slug}
              subject={subject}
              index={index}
              onClick={() => navigate('gate-subject', { slug: subject.slug })}
            />
          ))}
        </div>
        <p className={cn('mt-6 text-xs text-muted-foreground text-balance')}>
          Every lesson also ships an identically named PDF — use the download button inside any
          chapter. After finishing a subject, rehearse it under exam conditions with the
          official-pattern GATE CS mock paper.
        </p>
      </section>
    </div>
  )
}

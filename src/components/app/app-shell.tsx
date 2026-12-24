'use client'

/**
 * Application shell: header/footer chrome plus the zustand view router.
 *
 * Extracted from `src/app/page.tsx` in Prompt 24 so the deep-linked
 * `/cbt/...` pages can mount the exact same single-page application with a
 * prescribed initial view instead of duplicating the shell.
 *
 * `initial` seeds the store during the first render (no home-screen
 * flash) and, for examination routes, mirrors the route into the URL
 * hash + resume storage so refresh, autosave and back buttons behave
 * exactly as if the user had clicked into the exam from the catalogue.
 */

import * as React from 'react'
import { useAppStore } from '@/lib/store'
import { api } from '@/lib/api'
import { Header } from '@/components/layout/header'
import { Footer } from '@/components/layout/footer'
import { SearchModal } from '@/components/layout/search-modal'
import { HomeView } from '@/components/views/home-view'
import { GateCourseView } from '@/components/views/gate-course-view'
import { GateSubjectView } from '@/components/views/gate-subject-view'
import { GateChapterReaderView } from '@/components/views/gate-chapter-reader-view'
import { SubjectsView } from '@/components/views/subjects-view'
import { SubjectDetailView } from '@/components/views/subject-detail-view'
import { NotesView } from '@/components/views/notes-view'
import { NoteReaderView } from '@/components/views/note-reader-view'
import { CheatSheetsView } from '@/components/views/cheat-sheets-view'
import { CheatSheetReaderView } from '@/components/views/cheat-sheet-reader-view'
import { BooksView } from '@/components/views/books-view'
import { PracticeView } from '@/components/views/practice-view'
import { AdaptivePracticeView } from '@/components/views/adaptive-practice-view'
import { PracticeTestsView } from '@/components/views/practice-tests-view'
import { PyqsView } from '@/components/views/pyqs-view'
import { MockTestsView } from '@/components/views/mock-tests-view'
import { CbtSimulatorView } from '@/components/views/simulator-view'
import { MockTestRunnerView } from '@/components/views/mock-test-runner-view'
import { MockTestResultView } from '@/components/views/mock-test-result-view'
import { ExamInstructionsView } from '@/components/views/exam-instructions-view'
import { ExamRunnerView } from '@/components/views/exam-runner-view'
import { ExamResultView } from '@/components/views/exam-result-view'
import { ExamDashboardView } from '@/components/views/exam-dashboard-view'
import { DashboardView } from '@/components/views/dashboard-view'
import { PlannerView } from '@/components/views/planner-view'
import { BookmarksView } from '@/components/views/bookmarks-view'
import { ArticlesView } from '@/components/views/articles-view'
import { ArticleReaderView } from '@/components/views/article-reader-view'
import { ResourcesView } from '@/components/views/resources-view'
import { FaqView } from '@/components/views/faq-view'
import { TopicDetailView } from '@/components/views/topic-detail-view'
import { RevisionView } from '@/components/views/revision-view'
import { ExamInfoView } from '@/components/views/exam-info-view'
import { UserNotesView } from '@/components/views/user-notes-view'
import { AnalyticsView } from '@/components/views/analytics-view'
import { PyqDashboardView } from '@/components/views/pyq-dashboard-view'
import { CoverageMatrixView } from '@/components/views/coverage-matrix-view'
import { AdminView } from '@/components/views/admin-view'
import { AdminCbtView } from '@/components/views/admin-cbt-view'
import { OnboardingView } from '@/components/views/onboarding-view'
import { BookReaderView } from '@/components/views/book-reader-view'
import { BookLibraryView } from '@/components/views/book-library-view'
import { BookReaderProView } from '@/components/views/book-reader-pro-view'
import { AboutExamView } from '@/components/views/about-exam-view'
import { AuthView } from '@/components/views/auth-view'
import { cn } from '@/lib/utils'
import {
  clearCbtRoute,
  clearExamHash,
  parseExamHash,
  readCbtRoute,
  storeCbtOrigin,
  storeCbtRoute,
  writeExamHash,
  type CbtExamRoute,
  type CbtOriginView,
} from '@/lib/cbt/client'
import type { ViewKey } from '@/lib/store'

const EXAM_VIEWS = new Set<string>([
  'exam-instructions',
  'exam-runner',
  'exam-result',
])

function routeTarget(route: CbtExamRoute): {
  view: ViewKey
  params: Record<string, string>
} {
  if (route.kind === 'instructions') {
    return {
      view: 'exam-instructions',
      params: { profileCode: route.profileCode ?? route.id },
    }
  }
  if (route.kind === 'runner') {
    return { view: 'exam-runner', params: { attemptId: route.id } }
  }
  return { view: 'exam-result', params: { attemptId: route.id } }
}

export interface AppShellRoute {
  /** View the application opens on (deep-linked /cbt pages). */
  view: ViewKey
  /** View params forwarded to the target view. */
  params?: Record<string, string>
  /** Optional CBT route mirrored into the URL hash + resume storage. */
  cbtRoute?: CbtExamRoute
  /** Origin recorded for in-exam back buttons. */
  origin?: CbtOriginView
}

// Initialise bookmark cache on mount
function useInitBookmarks() {
  const setBookmarkedIds = useAppStore((s) => s.setBookmarkedIds)
  React.useEffect(() => {
    let cancelled = false
    api
      .bookmarksStatus()
      .then((res) => {
        if (!cancelled) setBookmarkedIds(new Set(res.bookmarks))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [setBookmarkedIds])
}

export function AppShell({ initial }: { initial?: AppShellRoute }) {
  const view = useAppStore((s) => s.view)
  const navigate = useAppStore((s) => s.navigate)
  const [ready, setReady] = React.useState(false)
  useInitBookmarks()

  // Deep-linked entry (/cbt/... routes): seed the store synchronously
  // during the first render so the first paint shows the target view.
  // Safe on the server: the helpers below no-op without `window`, and the
  // store seed renders the same view on both sides of hydration.
  React.useState(() => {
    if (initial) {
      useAppStore.setState({
        view: initial.view,
        viewParams: initial.params ?? {},
        mobileNavOpen: false,
      })
      if (initial.cbtRoute) {
        writeExamHash(initial.cbtRoute)
        if (initial.cbtRoute.kind !== 'instructions') {
          storeCbtRoute(initial.cbtRoute)
        }
      }
      if (initial.origin) storeCbtOrigin(initial.origin)
    }
    return true
  })

  // Restore an in-progress or completed CBT attempt from the URL hash,
  // with localStorage as a fallback when the hash was lost. Skipped when a
  // deep-linked initial route is prescribed — the page owns the target.
  React.useEffect(() => {
    if (!initial) {
      const hashRoute = parseExamHash(window.location.hash)
      const stored = hashRoute ? null : readCbtRoute()
      const route =
        hashRoute ?? (stored && stored.kind !== 'instructions' ? stored : null)

      if (route) {
        const target = routeTarget(route)
        navigate(target.view, target.params)
        if (route.kind !== 'instructions') storeCbtRoute(route)
      }
    }

    setReady(true)

    const onHashChange = () => {
      const next = parseExamHash(window.location.hash)
      if (!next) return
      const current = useAppStore.getState()
      const target = routeTarget(next)
      const same =
        current.view === target.view &&
        Object.entries(target.params).every(
          ([key, value]) => current.viewParams[key] === value,
        )
      if (same) return
      navigate(target.view, target.params)
      if (next.kind !== 'instructions') storeCbtRoute(next)
    }

    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [navigate, initial])

  // Leaving the examination area clears the resume pointer and URL hash.
  React.useEffect(() => {
    if (!ready || EXAM_VIEWS.has(view)) return
    if (window.location.hash.startsWith('#/exam/')) clearExamHash()
    clearCbtRoute()
  }, [view, ready])

  const examView = EXAM_VIEWS.has(view)

  return (
    <div
      className={cn(
        'flex min-h-screen w-full flex-col',
        examView && 'bg-slate-100',
      )}
    >
      {!examView && <Header />}
      <main
        className={cn(
          'w-full flex-1',
          examView && 'bg-slate-100 text-slate-900',
        )}
      >
        <ViewRouter view={view} />
      </main>
      {!examView && <Footer />}
      {!examView && <SearchModal />}
    </div>
  )
}

function ViewRouter({ view }: { view: string }) {
  switch (view) {
    case 'home':
      return <HomeView />
    case 'gate-course':
      return <GateCourseView />
    case 'gate-subject':
      return <GateSubjectView />
    case 'gate-chapter':
      return <GateChapterReaderView />
    case 'subjects':
      return <SubjectsView />
    case 'subject-detail':
      return <SubjectDetailView />
    case 'topic-detail':
      return <TopicDetailView />
    case 'notes':
      return <NotesView />
    case 'note-reader':
      return <NoteReaderView />
    case 'cheat-sheets':
      return <CheatSheetsView />
    case 'cheat-sheet-reader':
      return <CheatSheetReaderView />
    case 'books':
      return <BookLibraryView />
    case 'book-library':
      return <BookLibraryView />
    case 'book-reader-pro':
      return <BookReaderProView />
    case 'practice':
      return <PracticeView />
    case 'adaptive-practice':
      return <AdaptivePracticeView />
    case 'practice-tests':
      return <PracticeTestsView />
    case 'pyqs':
      return <PyqsView />
    case 'mock-tests':
      return <MockTestsView />
    case 'cbt-simulator':
      return <CbtSimulatorView />
    case 'mock-test-runner':
      return <MockTestRunnerView />
    case 'mock-test-result':
      return <MockTestResultView />
    case 'exam-instructions':
      return <ExamInstructionsView />
    case 'exam-runner':
      return <ExamRunnerView />
    case 'exam-result':
      return <ExamResultView />
    case 'exam-dashboard':
      return <ExamDashboardView />
    case 'dashboard':
      return <DashboardView />
    case 'planner':
      return <PlannerView />
    case 'bookmarks':
      return <BookmarksView />
    case 'articles':
      return <ArticlesView />
    case 'article-reader':
      return <ArticleReaderView />
    case 'resources':
      return <ResourcesView />
    case 'faq':
      return <FaqView />
    case 'revision':
      return <RevisionView />
    case 'exam-info':
      return <ExamInfoView />
    case 'user-notes':
      return <UserNotesView />
    case 'analytics':
      return <AnalyticsView />
    case 'pyq-dashboard':
      return <PyqDashboardView />
    case 'coverage-matrix':
      return <CoverageMatrixView />
    case 'admin':
      return <AdminView />
    case 'admin-cbt':
      return <AdminCbtView />
    case 'onboarding':
      return <OnboardingView />
    case 'book-reader':
      return <BookReaderView />
    case 'about-exam':
      return <AboutExamView />
    case 'auth':
      return <AuthView />
    default:
      return <HomeView />
  }
}

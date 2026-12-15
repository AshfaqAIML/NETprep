'use client'

/**
 * /cbt/results/[resultId] — examination result deep link. `resultId` is
 * the ExamAttempt id; the shell opens the result view (subject/topic
 * breakdown, per-question review, revision recommendations) for the
 * submitted attempt (Prompt 24 deep-link route).
 */
import { useParams } from 'next/navigation'
import { AppShell, type AppShellRoute } from '@/components/app/app-shell'

export default function CbtResultPage() {
  const routeParams = useParams<{ resultId: string }>()
  const raw = routeParams?.resultId
  const resultId = Array.isArray(raw) ? raw[0] : raw
  const initial: AppShellRoute | undefined =
    resultId && resultId.trim() !== ''
      ? {
          view: 'exam-result',
          params: { attemptId: resultId },
          cbtRoute: { kind: 'result', id: resultId },
          origin: 'exam-dashboard',
        }
      : undefined

  return <AppShell initial={initial} />
}

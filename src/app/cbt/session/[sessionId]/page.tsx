'use client'

/**
 * /cbt/session/[sessionId] — live examination session deep link.
 * `sessionId` is the ExamAttempt id; the shell opens the runner with the
 * server-authoritative timer, question palette and autosave. The route is
 * mirrored into the URL hash + resume storage, so a refresh continues the
 * same attempt and the session survives navigation (Prompt 24 deep-link
 * route).
 */
import { useParams } from 'next/navigation'
import { AppShell, type AppShellRoute } from '@/components/app/app-shell'

export default function CbtSessionPage() {
  const routeParams = useParams<{ sessionId: string }>()
  const raw = routeParams?.sessionId
  const sessionId = Array.isArray(raw) ? raw[0] : raw
  const initial: AppShellRoute | undefined =
    sessionId && sessionId.trim() !== ''
      ? {
          view: 'exam-runner',
          params: { attemptId: sessionId },
          cbtRoute: { kind: 'runner', id: sessionId },
          origin: 'exam-dashboard',
        }
      : undefined

  return <AppShell initial={initial} />
}

'use client'

/**
 * /cbt/exams/[examId] — examination entry page. `examId` is the
 * examination profile code (e.g. GATE-CS-2027); the shell opens the
 * candidate instructions view for that profile, mirroring the route into
 * the URL hash so a refresh stays on the instructions and the resume
 * machinery behaves exactly as a catalogue click (Prompt 24 deep-link
 * route).
 */
import { useParams } from 'next/navigation'
import { AppShell, type AppShellRoute } from '@/components/app/app-shell'

export default function CbtExamPage() {
  const routeParams = useParams<{ examId: string }>()
  const raw = routeParams?.examId
  const examId = Array.isArray(raw) ? raw[0] : raw
  const initial: AppShellRoute | undefined =
    examId && examId.trim() !== ''
      ? {
          view: 'exam-instructions',
          params: { profileCode: examId },
          cbtRoute: { kind: 'instructions', id: examId, profileCode: examId },
          origin: 'exam-dashboard',
        }
      : undefined

  return <AppShell initial={initial} />
}

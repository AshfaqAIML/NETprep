'use client'

/**
 * /cbt — canonical CBT hub. Opens the candidate examination dashboard:
 * available examinations, resumable sessions, results history and
 * performance analytics (Prompt 24 deep-link route).
 */
import { AppShell } from '@/components/app/app-shell'

export default function CbtHubPage() {
  return (
    <AppShell
      initial={{ view: 'exam-dashboard', origin: 'exam-dashboard' }}
    />
  )
}

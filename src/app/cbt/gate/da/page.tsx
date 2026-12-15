'use client'

/**
 * /cbt/gate/da — GATE DS & AI CBT entry point. Opens the mock-test
 * catalogue pre-filtered to the GATE DA track (family GATE, subject
 * code DA), so only IIT Madras pattern Data-Science-AI papers are listed
 * (Prompt 24 deep-link route).
 */
import { AppShell } from '@/components/app/app-shell'

export default function CbtGateDaPage() {
  return (
    <AppShell
      initial={{ view: 'mock-tests', params: { track: 'GATE_DA' } }}
    />
  )
}

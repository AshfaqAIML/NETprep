'use client'

/**
 * /cbt/gate/cs — GATE CS & IT CBT entry point. Opens the mock-test
 * catalogue pre-filtered to the GATE CS track (family GATE, subject
 * code CS), so only IIT Madras pattern CS-IT papers are listed (Prompt 24
 * deep-link route).
 */
import { AppShell } from '@/components/app/app-shell'

export default function CbtGateCsPage() {
  return (
    <AppShell
      initial={{ view: 'mock-tests', params: { track: 'GATE_CS' } }}
    />
  )
}

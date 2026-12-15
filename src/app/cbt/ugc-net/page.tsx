'use client'

/**
 * /cbt/ugc-net — UGC NET CBT entry point. Opens the mock-test catalogue
 * pre-filtered to the UGC NET track (family UGC_NET), so only NTA
 * pattern papers, curated mocks and unit practice are listed (Prompt 24
 * deep-link route).
 */
import { AppShell } from '@/components/app/app-shell'

export default function CbtUgcNetPage() {
  return (
    <AppShell
      initial={{ view: 'mock-tests', params: { track: 'UGC_NET' } }}
    />
  )
}

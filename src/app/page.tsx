'use client'

/**
 * NETPrep Hub — root page. The shell (header/footer + zustand view
 * router) lives in `src/components/app/app-shell.tsx`; the deep-linked
 * `/cbt/...` pages render the same shell with a prescribed initial view.
 */
import { AppShell } from '@/components/app/app-shell'

export default function Home() {
  return <AppShell />
}

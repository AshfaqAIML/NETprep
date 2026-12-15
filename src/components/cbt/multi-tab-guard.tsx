'use client'

/**
 * React wiring for the cross-tab CBT session guard (Prompt 7).
 *
 * The hook owns one CbtSessionSync per mounted runner: it subscribes the
 * sync's two public handlers to a BroadcastChannel (when available) and to
 * window storage events, exposes the resolved role plus the mirrored
 * state to the runner, and forwards owner state updates from the runner
 * to the lease. Only the owner tab performs writes; the mirror tab is
 * read-only until the owner's lease disappears (closed tab, crashed tab,
 * or a submitted attempt), at which point a mirror takes over and the
 * runner reloads the authoritative payload.
 */

import * as React from 'react'
import { Info } from 'lucide-react'
import {
  CbtSessionSync,
  channelName,
  mirrorStateFromLease,
  persistentTabId,
  type CbtMirrorState,
  type CbtSessionLease,
  type CbtSessionMessage,
} from '@/lib/cbt/session-sync'

export interface UseCbtMultiTabGuardOptions {
  attemptId: string
  /** Start guarding only once the attempt payload is live. */
  active: boolean
  /** A mirror becoming the owner reloads the authoritative payload. */
  onTakeover: () => void
  /** Any tab finalizing the attempt ends it everywhere. */
  onFinalized: () => void
}

export interface CbtOwnerStateNote {
  remainingSec: number
  currentQuestionId: string | null
  saveSeq: number
  lastSavedAt: string | null
  status?: 'in_progress' | 'submitted'
}

export interface CbtMultiTabGuardView {
  role: 'owner' | 'mirror' | 'pending'
  isMirror: boolean
  mirror: CbtMirrorState | null
  /** Owner only: publish the live state to the lease and any mirrors. */
  noteOwnerState: (state: CbtOwnerStateNote) => void
}

export function useCbtMultiTabGuard(
  options: UseCbtMultiTabGuardOptions,
): CbtMultiTabGuardView {
  const [role, setRole] = React.useState<'owner' | 'mirror' | 'pending'>('pending')
  const [mirror, setMirror] = React.useState<CbtMirrorState | null>(null)
  const syncRef = React.useRef<CbtSessionSync | null>(null)
  const onTakeoverRef = React.useRef(options.onTakeover)
  const onFinalizedRef = React.useRef(options.onFinalized)
  const lastRoleRef = React.useRef<'owner' | 'mirror' | 'pending'>('pending')

  // Keep the latest callbacks without re-subscribing the guard effects.
  React.useEffect(() => {
    onTakeoverRef.current = options.onTakeover
    onFinalizedRef.current = options.onFinalized
  }, [options.onTakeover, options.onFinalized])

  React.useEffect(() => {
    if (!options.active || typeof window === 'undefined') return

    let storage: Storage | null = null
    try {
      storage = window.localStorage
    } catch {
      storage = null
    }

    // Prompt 23 QA fix: the tab identity lives in sessionStorage, which
    // survives a reload of this tab but is invisible to other tabs. A page
    // refresh therefore rejoins as the lease owner immediately (the
    // `own-lease` path) instead of mirroring read-only until the old
    // lease expires; a real second tab still gets a fresh id and mirrors.
    let tabSessionStorage: Storage | null = null
    try {
      tabSessionStorage = window.sessionStorage
    } catch {
      tabSessionStorage = null
    }
    const tabId = persistentTabId(
      options.attemptId,
      tabSessionStorage
        ? {
            getItem: (key: string) => tabSessionStorage!.getItem(key),
            setItem: (key: string, value: string) =>
              tabSessionStorage!.setItem(key, value),
            removeItem: (key: string) => tabSessionStorage!.removeItem(key),
          }
        : null,
    )

    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel(channelName(options.attemptId))
    } catch {
      channel = null
    }

    const sync = new CbtSessionSync({
      attemptId: options.attemptId,
      tabId,
      storage,
      channel: channel
        ? {
            postMessage: (message: CbtSessionMessage) => {
              try {
                channel?.postMessage(message)
              } catch {
                // A closed channel is survivable; the storage lease remains.
              }
            },
            close: () => {
              try {
                channel?.close()
              } catch {
                // Already closed.
              }
            },
          }
        : null,
      onOwner: () => {
        if (lastRoleRef.current === 'mirror') {
          // Takeover: the previous owner died or left. The payload must be
          // reloaded because mirrors follow broadcasts, not server writes.
          onTakeoverRef.current()
        }
        lastRoleRef.current = 'owner'
        setRole('owner')
        setMirror(null)
      },
      onMirror: (lease: CbtSessionLease) => {
        lastRoleRef.current = 'mirror'
        setRole('mirror')
        setMirror(mirrorStateFromLease(lease))
      },
      onMirrorState: (lease: CbtSessionLease) => {
        setRole('mirror')
        setMirror(mirrorStateFromLease(lease))
      },
      onFinalized: () => {
        onFinalizedRef.current()
      },
    })
    syncRef.current = sync
    sync.start()

    const onChannelMessage = (event: MessageEvent) => {
      sync.handleChannelMessage(event.data)
    }
    const onStorageEvent = (event: StorageEvent) => {
      sync.handleStorageEvent(event)
    }
    channel?.addEventListener('message', onChannelMessage)
    window.addEventListener('storage', onStorageEvent)

    return () => {
      window.removeEventListener('storage', onStorageEvent)
      channel?.removeEventListener('message', onChannelMessage)
      syncRef.current = null
      sync.dispose()
    }
  }, [options.attemptId, options.active])

  const noteOwnerState = React.useCallback((state: CbtOwnerStateNote) => {
    syncRef.current?.publishOwnerState(state)
  }, [])

  return {
    role,
    isMirror: role === 'mirror',
    mirror,
    noteOwnerState,
  }
}

/**
 * The banner a mirroring tab shows instead of the interactive surface.
 * Kept deliberately calm: the candidate's other tab is the live one.
 */
export function CbtMultiTabBanner({
  savedLabel,
}: {
  savedLabel?: string | null
}) {
  return (
    <div
      className="border-b border-amber-300 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900 sm:px-5"
      role="status"
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-2 gap-y-1">
        <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          This examination is already open in another tab. This tab is{' '}
          <strong>view-only</strong> and mirrors the live session; it will take
          over automatically if that tab closes.
        </span>
        {savedLabel ? (
          <span className="font-mono text-[11px] text-amber-800">{savedLabel}</span>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Cross-tab session guard for CBT attempts (Prompt 7).
 *
 * The official examinations run on locked-down clients where two windows
 * cannot show the same paper. NETPrep runs in an ordinary browser, so the
 * runner needs a guard of its own: the first tab that opens an attempt owns
 * the session, and every further tab of the same browser profile mirrors it
 * read-only. The guard is advisory and client-side by design — the server
 * keeps accepting writes from any tab the candidate owns — but the mirror
 * tab performs no writes at all, so two racing sessions cannot clobber
 * each other's autosave stream or double-submit.
 *
 * Transport: a BroadcastChannel when the browser provides one, with a
 * localStorage lease as the durable source of truth. Storage events are
 * the fallback channel (and the crash detector): the lease carries the
 * owner's tab id and a heartbeat timestamp, so a mirror can detect a
 * crashed owner — a tab killed without `pagehide` — once the lease goes
 * stale, and take the session over.
 *
 * Every decision rule is a pure function so the protocol can be
 * unit-tested without a browser; the CbtSessionSync class wires them to
 * the injected storage/channel surfaces and the two public event
 * handlers (`handleChannelMessage`, `handleStorageEvent`) that the React
 * hook subscribes.
 */

/** Milliseconds a lease stays valid without an owner refresh. */
export const CBT_SESSION_LEASE_TTL_MS = 90_000

/**
 * Milliseconds a claim waits before the race with another near-simultaneous
 * claim is resolved, so opening two tabs at once converges on one owner.
 */
export const CBT_SESSION_CLAIM_SETTLE_MS = 250

/** Owner keep-alive cadence (aligned with the 30 s runner heartbeat). */
export const CBT_SESSION_KEEP_ALIVE_MS = 25_000

export type CbtSessionRole = 'owner' | 'mirror'

export interface CbtSessionLease {
  attemptId: string
  /** Tab id of the current owner. */
  tabId: string
  /** Epoch milliseconds of the owner's last refresh (heartbeat cadence). */
  updatedAt: number
  remainingSec: number
  currentQuestionId: string | null
  /** Save sequence the owner last had acknowledged (Prompt 7 acks). */
  saveSeq: number
  lastSavedAt: string | null
  status: 'in_progress' | 'submitted'
}

export type CbtSessionMessage =
  | { kind: 'claim'; attemptId: string; tabId: string; at: number }
  | { kind: 'release'; attemptId: string; tabId: string }
  | { kind: 'owner-state'; lease: CbtSessionLease }

export function channelName(attemptId: string): string {
  return `netprep:cbt:session:${attemptId}`
}

export function leaseKey(attemptId: string): string {
  return `netprep:cbt:session:${attemptId}`
}

/** Parse and validate a stored lease; tampered or partial values are null. */
export function parseLease(raw: string | null | undefined): CbtSessionLease | null {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (parsed === null || typeof parsed !== 'object') return null
  const lease = parsed as Record<string, unknown>
  if (typeof lease.attemptId !== 'string') return null
  if (typeof lease.tabId !== 'string' || lease.tabId === '') return null
  if (typeof lease.updatedAt !== 'number' || !Number.isFinite(lease.updatedAt)) return null
  if (
    typeof lease.remainingSec !== 'number' ||
    !Number.isInteger(lease.remainingSec) ||
    lease.remainingSec < 0
  ) {
    return null
  }
  if (lease.currentQuestionId !== null && typeof lease.currentQuestionId !== 'string') {
    return null
  }
  if (
    typeof lease.saveSeq !== 'number' ||
    !Number.isInteger(lease.saveSeq) ||
    lease.saveSeq < 0
  ) {
    return null
  }
  if (lease.lastSavedAt !== null && typeof lease.lastSavedAt !== 'string') return null
  if (lease.status !== 'in_progress' && lease.status !== 'submitted') return null
  return {
    attemptId: lease.attemptId,
    tabId: lease.tabId,
    updatedAt: lease.updatedAt,
    remainingSec: lease.remainingSec,
    currentQuestionId: lease.currentQuestionId,
    saveSeq: lease.saveSeq,
    lastSavedAt: lease.lastSavedAt,
    status: lease.status,
  }
}

export function serializeLease(lease: CbtSessionLease): string {
  return JSON.stringify(lease)
}

export function leaseIsFresh(
  lease: CbtSessionLease,
  now: number,
  ttlMs: number = CBT_SESSION_LEASE_TTL_MS,
): boolean {
  return now - lease.updatedAt <= ttlMs
}

export interface CbtSessionJoinDecision {
  role: CbtSessionRole
  reason: 'no-lease' | 'stale-lease' | 'own-lease' | 'live-foreign-lease'
}

/**
 * Which role should a tab joining the attempt take?
 *
 * - no lease, or a stale (crashed owner) lease, or our own lease from a
 *   previous mount of this tab → claim ownership;
 * - a fresh lease owned by another tab → mirror.
 */
export function joinDecision(input: {
  lease: CbtSessionLease | null
  tabId: string
  now: number
  ttlMs?: number
}): CbtSessionJoinDecision {
  const { lease, tabId, now } = input
  const ttlMs = input.ttlMs ?? CBT_SESSION_LEASE_TTL_MS
  if (!lease) return { role: 'owner', reason: 'no-lease' }
  if (lease.tabId === tabId) return { role: 'owner', reason: 'own-lease' }
  if (!leaseIsFresh(lease, now, ttlMs)) return { role: 'owner', reason: 'stale-lease' }
  return { role: 'mirror', reason: 'live-foreign-lease' }
}

/**
 * Deterministic winner of a claim race, so two tabs that claimed almost
 * simultaneously reach the same verdict without extra communication: the
 * earlier claim wins; an exact tie falls back to the lexicographically
 * smaller tab id.
 */
export function resolveClaimConflict(
  own: { tabId: string; at: number },
  other: { tabId: string; at: number },
): 'own' | 'other' {
  if (own.at !== other.at) return own.at < other.at ? 'own' : 'other'
  return own.tabId <= other.tabId ? 'own' : 'other'
}

export interface CbtMirrorState {
  /** Local epoch-ms anchor for the mirrored countdown. */
  deadlineAt: number
  currentQuestionId: string | null
  saveSeq: number
  lastSavedAt: string | null
  submitted: boolean
}

/** What a mirror should display, derived from a received lease. */
export function mirrorStateFromLease(lease: CbtSessionLease): CbtMirrorState {
  return {
    deadlineAt: lease.updatedAt + lease.remainingSec * 1000,
    currentQuestionId: lease.currentQuestionId,
    saveSeq: lease.saveSeq,
    lastSavedAt: lease.lastSavedAt,
    submitted: lease.status === 'submitted',
  }
}

/** Parse a BroadcastChannel / postMessage payload; foreign data is null. */
export function parseSessionMessage(raw: unknown): CbtSessionMessage | null {
  if (raw === null || typeof raw !== 'object') return null
  const message = raw as Record<string, unknown>
  if (message.kind === 'claim') {
    if (typeof message.attemptId !== 'string') return null
    if (typeof message.tabId !== 'string') return null
    if (typeof message.at !== 'number' || !Number.isFinite(message.at)) return null
    return { kind: 'claim', attemptId: message.attemptId, tabId: message.tabId, at: message.at }
  }
  if (message.kind === 'release') {
    if (typeof message.attemptId !== 'string') return null
    if (typeof message.tabId !== 'string') return null
    return { kind: 'release', attemptId: message.attemptId, tabId: message.tabId }
  }
  if (message.kind === 'owner-state') {
    const lease = message.lease as CbtSessionLease | undefined
    const parsed = parseLease(lease === undefined ? null : JSON.stringify(lease))
    return parsed ? { kind: 'owner-state', lease: parsed } : null
  }
  return null
}

// ---------------------------------------------------------------------------
// Runtime wiring
// ---------------------------------------------------------------------------

/** Minimal storage surface (injectable for tests). */
export interface CbtSessionStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Minimal channel surface (injectable for tests). */
export interface CbtSessionChannelLike {
  postMessage(message: CbtSessionMessage): void
  close(): void
}

export interface CbtSessionSyncOptions {
  attemptId: string
  tabId?: string
  ttlMs?: number
  settleMs?: number
  /** Called when the tab gains ownership (initial claim or takeover). */
  onOwner?: () => void
  /** Called when the tab demotes to mirror (with the live owner lease). */
  onMirror?: (lease: CbtSessionLease) => void
  /** Called on every owner state broadcast while mirroring. */
  onMirrorState?: (lease: CbtSessionLease) => void
  /** Called when any tab reports the attempt as submitted. */
  onFinalized?: () => void
  storage?: CbtSessionStorageLike | null
  channel?: CbtSessionChannelLike | null
  now?: () => number
}

export interface CbtOwnerStateInput {
  remainingSec: number
  currentQuestionId: string | null
  saveSeq: number
  lastSavedAt: string | null
  status?: 'in_progress' | 'submitted'
}

/**
 * One tab's side of the session guard protocol.
 *
 * `start()` decides the initial role; `publishOwnerState()` refreshes the
 * lease (owners publish on every save, heartbeat and navigation, and the
 * internal keep-alive republishes at least every CBT_SESSION_KEEP_ALIVE_MS
 * while idle); `release()` frees the lease when the owner leaves so a
 * mirror can take over immediately; `dispose()` tears everything down.
 *
 * The caller subscribes the two public handlers to a BroadcastChannel and
 * to window storage events:
 *
 *   channel.addEventListener('message', (e) => sync.handleChannelMessage(e.data))
 *   window.addEventListener('storage', (e) => sync.handleStorageEvent(e))
 */
export class CbtSessionSync {
  readonly attemptId: string
  readonly tabId: string
  private readonly ttlMs: number
  private readonly settleMs: number
  private readonly storage: CbtSessionStorageLike | null
  private readonly channel: CbtSessionChannelLike | null
  private readonly now: () => number

  private readonly onOwner?: () => void
  private readonly onMirror?: (lease: CbtSessionLease) => void
  private readonly onMirrorState?: (lease: CbtSessionLease) => void
  private readonly onFinalized?: () => void

  private role: CbtSessionRole | null = null
  private claimedAt: number | null = null
  private lastState: CbtOwnerStateInput | null = null
  private lastPublishAt = 0
  private settleHandle: ReturnType<typeof setTimeout> | null = null
  private keepAliveHandle: ReturnType<typeof setInterval> | null = null
  private disposed = false

  constructor(options: CbtSessionSyncOptions) {
    this.attemptId = options.attemptId
    this.tabId = options.tabId ?? generateTabId()
    this.ttlMs = options.ttlMs ?? CBT_SESSION_LEASE_TTL_MS
    this.settleMs = options.settleMs ?? CBT_SESSION_CLAIM_SETTLE_MS
    this.storage = options.storage ?? null
    this.channel = options.channel ?? null
    this.now = options.now ?? Date.now
    this.onOwner = options.onOwner
    this.onMirror = options.onMirror
    this.onMirrorState = options.onMirrorState
    this.onFinalized = options.onFinalized
  }

  getRole(): CbtSessionRole | null {
    return this.role
  }

  start(): void {
    if (this.disposed || this.role !== null) return
    const decision = joinDecision({
      lease: this.readLease(),
      tabId: this.tabId,
      now: this.now(),
      ttlMs: this.ttlMs,
    })
    if (decision.role === 'owner') {
      this.claim()
    } else {
      const lease = this.readLease()
      if (lease) this.becomeMirror(lease)
      else this.claim()
    }
  }

  /**
   * Owner refreshes the lease. Publishing is skipped when nothing changed
   * and the lease is still fresh, so rapid autosaves stay cheap; the
   * keep-alive timer guarantees a refresh at least every TTL/3.
   */
  publishOwnerState(state: CbtOwnerStateInput): void {
    if (this.disposed || this.role !== 'owner') return
    const now = this.now()
    const status = state.status ?? 'in_progress'
    const changed = !this.ownerStateEquals(this.lastState, state)
    const freshEnough = now - this.lastPublishAt < CBT_SESSION_KEEP_ALIVE_MS
    if (!changed && freshEnough && this.lastPublishAt !== 0) return
    this.lastState = state
    this.lastPublishAt = now
    this.writeLease({
      attemptId: this.attemptId,
      tabId: this.tabId,
      updatedAt: now,
      remainingSec: state.remainingSec,
      currentQuestionId: state.currentQuestionId,
      saveSeq: state.saveSeq,
      lastSavedAt: state.lastSavedAt,
      status,
    })
  }

  /** Owner leaves the session (unmount / navigation): free the lease. */
  release(): void {
    if (this.disposed || this.role !== 'owner') return
    this.channel?.postMessage({
      kind: 'release',
      attemptId: this.attemptId,
      tabId: this.tabId,
    })
    try {
      this.storage?.removeItem(leaseKey(this.attemptId))
    } catch {
      // Storage can be unavailable in private mode; the lease goes stale
      // and the mirror's takeover timer handles it.
    }
    this.role = null
    this.claimedAt = null
    this.stopTimers()
  }

  dispose(): void {
    if (this.disposed) return
    this.release()
    this.disposed = true
    this.stopTimers()
    this.channel?.close()
  }

  /** Forward BroadcastChannel `message` events here. */
  handleChannelMessage(raw: unknown): void {
    if (this.disposed) return
    const message = parseSessionMessage(raw)
    if (!message) return
    if (message.kind === 'owner-state') {
      if (message.lease.attemptId !== this.attemptId) return
      this.ingestLease(message.lease)
      return
    }
    if (message.attemptId !== this.attemptId) return
    if (message.tabId === this.tabId) return
    if (message.kind === 'release') {
      // The owner left: a waiting mirror takes over immediately.
      if (this.role === 'mirror') this.claim()
      return
    }
    if (message.kind === 'claim') {
      if (this.role === 'owner' && this.claimedAt !== null) {
        const conflict = resolveClaimConflict(
          { tabId: this.tabId, at: this.claimedAt },
          { tabId: message.tabId, at: message.at },
        )
        if (conflict === 'own' && this.lastState) {
          // Re-assert our earlier claim; the challenger's settle window
          // (or the next lease read) demotes it.
          this.lastPublishAt = 0
          this.publishOwnerState(this.lastState)
        }
        // 'other': the challenger claimed first; its lease write demotes
        // us through the storage/owner-state path.
      }
    }
  }

  /** Forward window `storage` events for the lease key here. */
  handleStorageEvent(event: { key: string | null; newValue: string | null }): void {
    if (this.disposed) return
    if (event.key !== leaseKey(this.attemptId)) return
    const lease = parseLease(event.newValue)
    if (!lease) return
    this.ingestLease(lease)
  }

  // -- internals ----------------------------------------------------------

  private claim(): void {
    const at = this.now()
    this.claimedAt = at
    this.writeLease({
      attemptId: this.attemptId,
      tabId: this.tabId,
      updatedAt: at,
      remainingSec: this.lastState?.remainingSec ?? 0,
      currentQuestionId: this.lastState?.currentQuestionId ?? null,
      saveSeq: this.lastState?.saveSeq ?? 0,
      lastSavedAt: this.lastState?.lastSavedAt ?? null,
      status: this.lastState?.status ?? 'in_progress',
    })
    this.channel?.postMessage({
      kind: 'claim',
      attemptId: this.attemptId,
      tabId: this.tabId,
      at,
    })

    // Claim race: another tab may have claimed almost simultaneously.
    // Re-read after the settle window and resolve deterministically.
    this.settleHandle = setTimeout(() => {
      this.settleHandle = null
      if (this.disposed) return
      const lease = this.readLease()
      if (!lease) {
        this.becomeOwner()
        return
      }
      if (lease.tabId === this.tabId) {
        this.becomeOwner()
        return
      }
      const conflict = resolveClaimConflict(
        { tabId: this.tabId, at: this.claimedAt ?? at },
        { tabId: lease.tabId, at: lease.updatedAt },
      )
      if (conflict === 'own') {
        // Our claim was first; re-assert it and own the session. The
        // challenger demotes through its own settle window or the lease
        // write it observes.
        this.lastPublishAt = 0
        if (this.lastState) this.publishOwnerState(this.lastState)
        this.becomeOwner()
      } else {
        this.becomeMirror(lease)
      }
    }, this.settleMs)
  }

  private becomeOwner(): void {
    if (this.role === 'owner' || this.disposed) return
    this.role = 'owner'
    this.lastPublishAt = 0
    this.onOwner?.()
    this.startKeepAlive()
  }

  private becomeMirror(lease: CbtSessionLease): void {
    if (this.disposed) return
    this.role = 'mirror'
    this.claimedAt = null
    this.stopTimers()
    this.onMirror?.(lease)
    this.onMirrorState?.(lease)
    if (lease.status === 'submitted') this.onFinalized?.()
    this.startKeepAlive()
  }

  private startKeepAlive(): void {
    this.stopTimers()
    this.keepAliveHandle = setInterval(() => {
      if (this.disposed) return
      const lease = this.readLease()
      if (this.role === 'owner') {
        // Refresh the lease while the candidate is idle so a mirror does
        // not mistake a quiet owner for a crashed one.
        if (this.lastState) this.publishOwnerState(this.lastState)
        else {
          this.lastPublishAt = 0
          this.publishOwnerState({
            remainingSec: 0,
            currentQuestionId: null,
            saveSeq: 0,
            lastSavedAt: null,
          })
        }
        return
      }
      if (this.role === 'mirror') {
        if (!lease) {
          // Owner released without a message reaching us (or storage was
          // cleared): take over.
          this.claim()
        } else if (lease.status === 'submitted') {
          this.onFinalized?.()
        } else if (!leaseIsFresh(lease, this.now(), this.ttlMs)) {
          // Owner crashed (no refresh within the TTL): take over.
          this.claim()
        }
      }
    }, CBT_SESSION_KEEP_ALIVE_MS)
  }

  private stopTimers(): void {
    if (this.settleHandle !== null) {
      clearTimeout(this.settleHandle)
      this.settleHandle = null
    }
    if (this.keepAliveHandle !== null) {
      clearInterval(this.keepAliveHandle)
      this.keepAliveHandle = null
    }
  }

  private ingestLease(lease: CbtSessionLease): void {
    if (lease.attemptId !== this.attemptId) return
    if (lease.tabId === this.tabId) return

    if (lease.status === 'submitted') {
      // Any tab finalizing the attempt ends it everywhere.
      if (this.role !== 'owner') this.stopTimers()
      this.onFinalized?.()
      return
    }

    if (this.role === 'owner') {
      // A fresh foreign lease while we own the session means we lost the
      // claim race (or our lease was overwritten). Demote only when the
      // foreign claim predates ours — the earliest claim wins.
      const foreignClaimedEarlier =
        this.claimedAt !== null && lease.updatedAt <= this.claimedAt
      if (foreignClaimedEarlier || this.claimedAt === null) this.becomeMirror(lease)
      return
    }

    if (this.role === 'mirror' || this.role === null) {
      if (!leaseIsFresh(lease, this.now(), this.ttlMs)) {
        // The owner died while we were mirroring: take over now instead of
        // waiting for the next keep-alive tick.
        this.claim()
        return
      }
      this.role = 'mirror'
      this.onMirrorState?.(lease)
    }
  }

  private readLease(): CbtSessionLease | null {
    if (!this.storage) return null
    try {
      return parseLease(this.storage.getItem(leaseKey(this.attemptId)))
    } catch {
      return null
    }
  }

  private writeLease(lease: CbtSessionLease): void {
    if (!this.storage) return
    try {
      this.storage.setItem(leaseKey(this.attemptId), serializeLease(lease))
    } catch {
      // Storage full or unavailable; the channel still carries the state.
    }
    this.channel?.postMessage({ kind: 'owner-state', lease })
  }

  private ownerStateEquals(
    a: CbtOwnerStateInput | null,
    b: CbtOwnerStateInput | null,
  ): boolean {
    if (a === null || b === null) return false
    return (
      a.remainingSec === b.remainingSec &&
      a.currentQuestionId === b.currentQuestionId &&
      a.saveSeq === b.saveSeq &&
      a.lastSavedAt === b.lastSavedAt &&
      (a.status ?? 'in_progress') === (b.status ?? 'in_progress')
    )
  }
}

function generateTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `tab-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`
}

/**
 * Resolve this tab's durable identity for an attempt (Prompt 23 QA fix).
 *
 * The tab id must survive a page reload so the rejoining incarnation of the
 * SAME tab is recognised by `joinDecision` as the lease owner
 * (`own-lease`) and reclaims the session instantly instead of idling as a
 * view-only mirror for up to `CBT_SESSION_LEASE_TTL_MS` while the old
 * lease goes stale — the runner's "Saved #seq" and palette recovered
 * fine after a refresh, but every input stayed disabled for up to 90+ s.
 *
 * `sessionStorage` is the correct surface: it persists across reloads of
 * the same tab (fresh page mounts get the same id back) while staying
 * isolated per tab, so a genuine second tab still generates its own id
 * and mirrors as before. Storage failures (private mode, disabled
 * storage) fall back to a volatile id — the previous behaviour.
 */
export function persistentTabId(
  attemptId: string,
  sessionStorage: CbtSessionStorageLike | null,
  generate: () => string = generateTabId,
): string {
  const key = tabIdentityKey(attemptId)
  if (sessionStorage) {
    try {
      const existing = sessionStorage.getItem(key)
      if (existing) return existing
    } catch {
      // Unreadable storage: fall through to the volatile id.
    }
  }
  const id = generate()
  if (sessionStorage) {
    try {
      sessionStorage.setItem(key, id)
    } catch {
      // Unwritable storage: the id just stays volatile for this mount.
    }
  }
  return id
}

/** Storage key holding this tab's identity for one attempt. */
export function tabIdentityKey(attemptId: string): string {
  return `netprep:cbt:tab:${attemptId}`
}

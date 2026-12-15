/**
 * Prompt 7 — session lifecycle unit tests.
 *
 * Covers the pure protocol rules of the cross-tab session guard
 * (src/lib/cbt/session-sync.ts), the CbtSessionSync runtime against fake
 * storage/channel surfaces, and the section-time computation. The
 * database-backed lifecycle (save acknowledgements, heartbeat telemetry,
 * optimistic concurrency, the finalization sweeper) is verified by
 * scripts/verify-cbt-session.ts against the live database.
 */

import { describe, expect, test } from 'bun:test'
import {
  CBT_SESSION_LEASE_TTL_MS,
  CbtSessionSync,
  type CbtSessionChannelLike,
  type CbtSessionLease,
  type CbtSessionMessage,
  type CbtSessionStorageLike,
  joinDecision,
  leaseIsFresh,
  mirrorStateFromLease,
  parseLease,
  parseSessionMessage,
  persistentTabId,
  resolveClaimConflict,
  serializeLease,
  tabIdentityKey,
} from '@/lib/cbt/session-sync'
import { sectionTimeSpentSec } from '@/lib/cbt/status'

// ---------------------------------------------------------------------------
// Test fakes
// ---------------------------------------------------------------------------

class FakeStorage implements CbtSessionStorageLike {
  private data = new Map<string, string>()

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }
}

/** Channel bus that delivers to every other connected listener. */
class ChannelBus {
  private listeners = new Set<(message: CbtSessionMessage) => void>()

  connect(): CbtSessionChannelLike {
    const listeners = this.listeners
    return {
      postMessage(message) {
        for (const listener of listeners) listener(message)
      },
      close() {
        // Removed when the sync disposes via close().
      },
    }
  }

  register(listener: (message: CbtSessionMessage) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}

interface Harness {
  storage: FakeStorage
  bus: ChannelBus
  nowMs: number
  roles: string[]
  mirrorStates: CbtSessionLease[]
  finalized: number
  takeovers: number
  sync: CbtSessionSync
}

function createHarness(
  options: {
    attemptId?: string
    tabId?: string
    ttlMs?: number
    settleMs?: number
    storage?: FakeStorage
    bus?: ChannelBus
  } = {},
): Harness {
  const storage = options.storage ?? new FakeStorage()
  const bus = options.bus ?? new ChannelBus()
  const harness: Harness = {
    storage,
    bus,
    nowMs: 1_000_000,
    roles: [],
    mirrorStates: [],
    finalized: 0,
    takeovers: 0,
    sync: null as unknown as CbtSessionSync,
  }

  const channel = bus.connect()
  const sync = new CbtSessionSync({
    attemptId: options.attemptId ?? 'attempt-1',
    tabId: options.tabId,
    ttlMs: options.ttlMs ?? CBT_SESSION_LEASE_TTL_MS,
    settleMs: options.settleMs ?? 5,
    storage,
    channel,
    now: () => harness.nowMs,
    onOwner: () => {
      harness.roles.push('owner')
      if (harness.roles.filter((role) => role === 'owner').length === 2) {
        harness.takeovers += 1
      }
    },
    onMirror: (lease) => {
      harness.roles.push('mirror')
      harness.mirrorStates.push(lease)
    },
    onMirrorState: (lease) => {
      harness.mirrorStates.push(lease)
    },
    onFinalized: () => {
      harness.finalized += 1
    },
  })
  // Deliver channel traffic into the sync (the React hook does this with a
  // real BroadcastChannel).
  bus.register((message) => sync.handleChannelMessage(message))
  harness.sync = sync
  return harness
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function validLease(overrides: Partial<CbtSessionLease> = {}): CbtSessionLease {
  return {
    attemptId: 'attempt-1',
    tabId: 'owner-tab',
    updatedAt: 1_000_000,
    remainingSec: 900,
    currentQuestionId: 'q1',
    saveSeq: 7,
    lastSavedAt: '2026-12-13T10:00:00.000Z',
    status: 'in_progress',
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// Pure protocol rules
// ---------------------------------------------------------------------------

describe('parseLease', () => {
  test('round-trips a valid lease', () => {
    const lease = validLease()
    expect(parseLease(serializeLease(lease))).toEqual(lease)
  })

  test('rejects null, malformed JSON and non-objects', () => {
    expect(parseLease(null)).toBeNull()
    expect(parseLease('')).toBeNull()
    expect(parseLease('{not json')).toBeNull()
    expect(parseLease('42')).toBeNull()
    expect(parseLease('"text"')).toBeNull()
  })

  test('rejects missing or mistyped fields (tampered storage)', () => {
    const base = validLease()
    expect(parseLease(JSON.stringify({ ...base, tabId: '' }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, tabId: 5 }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, updatedAt: 'x' }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, remainingSec: -1 }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, remainingSec: '900' }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, saveSeq: -2 }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, saveSeq: 1.5 }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, currentQuestionId: 3 }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, lastSavedAt: 42 }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, status: 'expired' }))).toBeNull()
    expect(parseLease(JSON.stringify({ ...base, attemptId: null }))).toBeNull()
  })

  test('allows null currentQuestionId / lastSavedAt and saveSeq 0', () => {
    const lease = validLease({
      currentQuestionId: null,
      lastSavedAt: null,
      saveSeq: 0,
    })
    expect(parseLease(serializeLease(lease))).toEqual(lease)
  })
})

describe('leaseIsFresh', () => {
  test('fresh at exactly the TTL, stale one millisecond later', () => {
    const lease = validLease({ updatedAt: 1_000_000 })
    expect(leaseIsFresh(lease, 1_000_000 + CBT_SESSION_LEASE_TTL_MS)).toBe(true)
    expect(leaseIsFresh(lease, 1_000_000 + CBT_SESSION_LEASE_TTL_MS + 1)).toBe(false)
  })

  test('honours a custom TTL', () => {
    const lease = validLease({ updatedAt: 500 })
    expect(leaseIsFresh(lease, 1_000, 499)).toBe(false)
    expect(leaseIsFresh(lease, 1_000, 500)).toBe(true)
  })
})

describe('joinDecision', () => {
  test('no lease -> claim ownership', () => {
    expect(joinDecision({ lease: null, tabId: 'a', now: 1 })).toEqual({
      role: 'owner',
      reason: 'no-lease',
    })
  })

  test('own lease -> claim (remount of the same tab)', () => {
    const decision = joinDecision({
      lease: validLease({ tabId: 'a' }),
      tabId: 'a',
      now: 1_000_500,
    })
    expect(decision.role).toBe('owner')
    expect(decision.reason).toBe('own-lease')
  })

  test('stale foreign lease -> claim (crashed owner)', () => {
    const decision = joinDecision({
      lease: validLease({ tabId: 'owner-tab', updatedAt: 0 }),
      tabId: 'a',
      now: 1_000_000,
    })
    expect(decision.role).toBe('owner')
    expect(decision.reason).toBe('stale-lease')
  })

  test('fresh foreign lease -> mirror', () => {
    const decision = joinDecision({
      lease: validLease({ tabId: 'owner-tab' }),
      tabId: 'a',
      now: 1_000_000,
    })
    expect(decision).toEqual({
      role: 'mirror',
      reason: 'live-foreign-lease',
    })
  })
})

describe('persistentTabId (Prompt 23 QA fix)', () => {
  const makeSessionStorage = () => new FakeStorage()

  test('mints once and survives the reload of the same tab', () => {
    const sessionStorage = makeSessionStorage()
    const first = persistentTabId('attempt-1', sessionStorage, () => 'tab-a')
    const reloaded = persistentTabId('attempt-1', sessionStorage, () => 'tab-b')
    expect(first).toBe('tab-a')
    expect(reloaded).toBe('tab-a')
  })

  test('the reloaded tab instantly reclaims its own fresh lease', () => {
    // What the browser proved before the fix: a reload mid-exam joined with
    // a fresh random id and mirrored read-only for up to the lease TTL.
    // With the persisted id, joinDecision takes the own-lease path.
    const sessionStorage = makeSessionStorage()
    const tabId = persistentTabId('attempt-1', sessionStorage)
    const lease = validLease({ tabId })
    const decision = joinDecision({
      lease,
      tabId: persistentTabId('attempt-1', sessionStorage),
      now: lease.updatedAt + 1_000,
    })
    expect(decision).toEqual({ role: 'owner', reason: 'own-lease' })
  })

  test('a genuine second tab is isolated (fresh per-tab storage)', () => {
    const leaseTab = persistentTabId('attempt-1', makeSessionStorage())
    const otherTab = persistentTabId('attempt-1', makeSessionStorage())
    expect(leaseTab).not.toBe(otherTab)
    const decision = joinDecision({
      lease: validLease({ tabId: leaseTab }),
      tabId: otherTab,
      now: 1_000_000,
    })
    expect(decision).toEqual({ role: 'mirror', reason: 'live-foreign-lease' })
  })

  test('identities are scoped per attempt', () => {
    const sessionStorage = makeSessionStorage()
    const forA = persistentTabId('attempt-a', sessionStorage)
    const forB = persistentTabId('attempt-b', sessionStorage)
    expect(forA).not.toBe(forB)
    expect(sessionStorage.getItem(tabIdentityKey('attempt-a'))).toBe(forA)
    expect(sessionStorage.getItem(tabIdentityKey('attempt-b'))).toBe(forB)
    expect(tabIdentityKey('attempt-a')).toBe('netprep:cbt:tab:attempt-a')
  })

  test('unavailable storage falls back to a volatile id', () => {
    expect(persistentTabId('attempt-1', null, () => 'tab-x')).toBe('tab-x')
    const throwing: CbtSessionStorageLike = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(persistentTabId('attempt-1', throwing, () => 'tab-y')).toBe('tab-y')
  })
})

describe('resolveClaimConflict', () => {
  test('earlier claim wins', () => {
    expect(resolveClaimConflict({ tabId: 'a', at: 100 }, { tabId: 'b', at: 101 })).toBe('own')
    expect(resolveClaimConflict({ tabId: 'b', at: 101 }, { tabId: 'a', at: 100 })).toBe('other')
  })

  test('exact tie falls back to the smaller tab id, symmetrically', () => {
    expect(resolveClaimConflict({ tabId: 'a', at: 100 }, { tabId: 'b', at: 100 })).toBe('own')
    expect(resolveClaimConflict({ tabId: 'b', at: 100 }, { tabId: 'a', at: 100 })).toBe('other')
  })
})

describe('mirrorStateFromLease', () => {
  test('derives deadline, position, acks and finality', () => {
    const lease = validLease({
      updatedAt: 2_000,
      remainingSec: 120,
      currentQuestionId: 'q9',
      saveSeq: 12,
    })
    expect(mirrorStateFromLease(lease)).toEqual({
      deadlineAt: 122_000,
      currentQuestionId: 'q9',
      saveSeq: 12,
      lastSavedAt: '2026-12-13T10:00:00.000Z',
      submitted: false,
    })
  })

  test('marks submitted leases', () => {
    expect(mirrorStateFromLease(validLease({ status: 'submitted' })).submitted).toBe(true)
  })
})

describe('parseSessionMessage', () => {
  test('parses claim, release and owner-state', () => {
    expect(parseSessionMessage({ kind: 'claim', attemptId: 'a1', tabId: 't1', at: 5 })).toEqual({
      kind: 'claim',
      attemptId: 'a1',
      tabId: 't1',
      at: 5,
    })
    expect(parseSessionMessage({ kind: 'release', attemptId: 'a1', tabId: 't1' })).toEqual({
      kind: 'release',
      attemptId: 'a1',
      tabId: 't1',
    })
    const lease = validLease()
    expect(parseSessionMessage({ kind: 'owner-state', lease })).toEqual({
      kind: 'owner-state',
      lease,
    })
  })

  test('rejects foreign and malformed payloads', () => {
    expect(parseSessionMessage(null)).toBeNull()
    expect(parseSessionMessage('hello')).toBeNull()
    expect(parseSessionMessage({ kind: 'other' })).toBeNull()
    expect(parseSessionMessage({ kind: 'claim', attemptId: 'a1', tabId: 't1' })).toBeNull()
    expect(parseSessionMessage({ kind: 'claim', attemptId: 'a1', tabId: 't1', at: 'x' })).toBeNull()
    expect(
      parseSessionMessage({ kind: 'owner-state', lease: { tabId: 'broken' } }),
    ).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// CbtSessionSync runtime (fake storage + channel)
// ---------------------------------------------------------------------------

describe('CbtSessionSync', () => {
  test('first tab claims ownership and writes the lease', async () => {
    const harness = createHarness({ tabId: 'tab-a' })
    harness.sync.start()
    await sleep(20)
    expect(harness.sync.getRole()).toBe('owner')
    const lease = parseLease(harness.storage.getItem('netprep:cbt:session:attempt-1'))
    expect(lease?.tabId).toBe('tab-a')
    harness.sync.dispose()
  })

  test('second tab mirrors a live owner without touching the lease', async () => {
    const owner = createHarness({ tabId: 'tab-a' })
    owner.sync.start()
    await sleep(20)

    const mirror = createHarness({ tabId: 'tab-b', storage: owner.storage })
    mirror.sync.start()
    await sleep(20)

    expect(mirror.sync.getRole()).toBe('mirror')
    expect(mirror.mirrorStates.length).toBeGreaterThan(0)
    // The lease still belongs to the owner.
    const lease = parseLease(owner.storage.getItem('netprep:cbt:session:attempt-1'))
    expect(lease?.tabId).toBe('tab-a')
    owner.sync.dispose()
    mirror.sync.dispose()
  })

  test('owner state publishes reach the mirror as derived mirror state', async () => {
    const owner = createHarness({ tabId: 'tab-a' })
    owner.sync.start()
    await sleep(20)

    const mirror = createHarness({ tabId: 'tab-b', storage: owner.storage, bus: owner.bus })
    mirror.sync.start()
    await sleep(20)
    const before = mirror.mirrorStates.length

    owner.nowMs += 5_000
    owner.sync.publishOwnerState({
      remainingSec: 654,
      currentQuestionId: 'q3',
      saveSeq: 9,
      lastSavedAt: '2026-12-13T10:05:00.000Z',
    })

    expect(mirror.sync.getRole()).toBe('mirror')
    expect(mirror.mirrorStates.length).toBeGreaterThan(before)
    const latest = mirror.mirrorStates[mirror.mirrorStates.length - 1]
    expect(latest.currentQuestionId).toBe('q3')
    expect(latest.saveSeq).toBe(9)
    owner.sync.dispose()
    mirror.sync.dispose()
  })

  test('owner release hands the session to a waiting mirror', async () => {
    const owner = createHarness({ tabId: 'tab-a' })
    owner.sync.start()
    await sleep(20)

    const mirror = createHarness({
      tabId: 'tab-b',
      storage: owner.storage,
      bus: owner.bus,
    })
    mirror.sync.start()
    await sleep(20)
    expect(mirror.sync.getRole()).toBe('mirror')

    owner.sync.release()
    // The release message claims the session for the waiting mirror.
    await sleep(20)
    expect(mirror.sync.getRole()).toBe('owner')
    owner.sync.dispose()
    mirror.sync.dispose()
  })

  test('mirror takes over when it observes a stale lease', async () => {
    const owner = createHarness({ tabId: 'tab-a' })
    owner.sync.start()
    await sleep(20)

    const mirror = createHarness({
      tabId: 'tab-b',
      ttlMs: 1_000,
      storage: owner.storage,
      bus: owner.bus,
    })
    mirror.sync.start()
    await sleep(20)
    expect(mirror.sync.getRole()).toBe('mirror')

    // The owner dies (no refresh): time advances beyond the mirror's TTL.
    mirror.nowMs += 2_000
    owner.nowMs += 2_000
    mirror.sync.handleStorageEvent({
      key: 'netprep:cbt:session:attempt-1',
      newValue: serializeLease(
        validLease({
          attemptId: 'attempt-1',
          tabId: 'tab-a',
          updatedAt: owner.nowMs - 2_000,
        }),
      ),
    })
    await sleep(20)
    expect(mirror.sync.getRole()).toBe('owner')
    owner.sync.dispose()
    mirror.sync.dispose()
  })

  test('a submitted lease finalizes every tab', async () => {
    const mirror = createHarness({ tabId: 'tab-b' })
    mirror.storage.setItem(
      'netprep:cbt:session:attempt-1',
      serializeLease(
        validLease({ attemptId: 'attempt-1', tabId: 'tab-a', status: 'submitted' }),
      ),
    )
    mirror.sync.start()
    await sleep(20)
    expect(mirror.finalized).toBe(1)
    mirror.sync.dispose()
  })

  test('deterministic claim race: the earlier claim wins on both sides', async () => {
    const storage = new FakeStorage()
    const busA = new ChannelBus()
    const busB = new ChannelBus()

    const roles: string[] = []
    const make = (
      tabId: string,
      bus: ChannelBus,
      claimAt: number,
    ): { sync: CbtSessionSync; harness: Harness } => {
      const harness: Harness = {
        storage,
        bus,
        nowMs: claimAt,
        roles,
        mirrorStates: [],
        finalized: 0,
        takeovers: 0,
        sync: null as unknown as CbtSessionSync,
      }
      const sync = new CbtSessionSync({
        attemptId: 'attempt-1',
        tabId,
        ttlMs: CBT_SESSION_LEASE_TTL_MS,
        settleMs: 5,
        storage,
        channel: bus.connect(),
        now: () => harness.nowMs,
        onOwner: () => roles.push(`${tabId}:owner`),
        onMirror: () => roles.push(`${tabId}:mirror`),
      })
      bus.register((message) => sync.handleChannelMessage(message))
      harness.sync = sync
      return { sync, harness }
    }

    const a = make('tab-a', busA, 1_000)
    const b = make('tab-b', busB, 1_001)
    a.sync.start()
    b.sync.start()
    await sleep(30)

    // Both tabs agree: tab-a claimed first and owns the session.
    expect(roles.filter((role) => role === 'tab-a:owner').length).toBe(1)
    expect(roles.filter((role) => role === 'tab-b:mirror').length).toBe(1)
    expect(b.sync.getRole()).toBe('mirror')
    expect(a.sync.getRole()).toBe('owner')
    const lease = parseLease(storage.getItem('netprep:cbt:session:attempt-1'))
    expect(lease?.tabId).toBe('tab-a')
    a.sync.dispose()
    b.sync.dispose()
  })
})

// ---------------------------------------------------------------------------
// Section time (Prompt 7 — showSectionTimer support)
// ---------------------------------------------------------------------------

describe('sectionTimeSpentSec', () => {
  test('sums recorded seconds for the section only', () => {
    const total = sectionTimeSpentSec(
      ['q1', 'q2', 'q3'],
      { q1: 30, q2: 45, q4: 600 },
      'q3',
      10,
    )
    expect(total).toBe(85)
  })

  test('includes live elapsed time only for the current question', () => {
    expect(sectionTimeSpentSec(['q1', 'q2'], { q1: 20 }, 'q1', 15)).toBe(35)
    expect(sectionTimeSpentSec(['q1', 'q2'], { q1: 20 }, 'q2', 15)).toBe(35)
    expect(sectionTimeSpentSec(['q1', 'q2'], { q1: 20 }, null, 15)).toBe(20)
  })

  test('clamps negative inputs', () => {
    expect(sectionTimeSpentSec(['q1'], { q1: 10 }, 'q1', -5)).toBe(10)
    expect(sectionTimeSpentSec(['q1'], { q1: -3 }, 'q1', 5)).toBe(5)
  })
})

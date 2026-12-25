/**
 * System compatibility check (Prompt 17) — the pre-exam step that verifies
 * the candidate's environment before a full-length simulation starts.
 *
 * Two layers:
 *
 *  - `probeSystemChecks()` runs in the browser and collects raw facts
 *    (viewport, connectivity, cookies, storage, server-clock skew, layout
 *    engine). It never decides anything.
 *  - `evaluateSystemChecks()` is a pure function that maps facts to a
 *    pass/warn/fail report. It is the only place thresholds live, so the
 *    decision table is unit-testable and identical everywhere.
 *
 * Only a failed *required* check blocks the start. Warnings inform the
 * candidate but never lock the gate — the exam clock is server-controlled
 * in every mode, so a skewed local clock or a small (but usable) viewport
 * degrades fidelity without breaking the attempt.
 */

import type {
  CbtSystemCheckFacts,
  CbtSystemCheckReport,
  CbtSystemCheckResult,
} from './types'

/** Exam-centre-recommended workspace size; below this the view degrades. */
export const RECOMMENDED_VIEWPORT = { width: 1024, height: 600 } as const
/** Below this the exam workspace cannot render a usable layout. */
export const MINIMUM_VIEWPORT = { width: 700, height: 500 } as const
/** Local-clock drift worth warning about (the server clock still governs). */
export const CLOCK_SKEW_WARN_SEC = 60

/**
 * Probe the raw facts in a browser. Safe to call repeatedly; the view runs
 * it once when the system-check step becomes active and again on demand.
 */
export async function probeSystemChecks(): Promise<CbtSystemCheckFacts> {
  const facts: CbtSystemCheckFacts = {
    viewportWidth: 0,
    viewportHeight: 0,
    online: false,
    cookiesEnabled: false,
    storageWritable: false,
    clockSkewSec: null,
    clockProbed: false,
    modernLayout: false,
  }

  if (typeof window !== 'undefined') {
    facts.viewportWidth = window.innerWidth
    facts.viewportHeight = window.innerHeight
    facts.online = navigator.onLine !== false
  }

  // Cookie probe: write, read back, remove. Browsers that block cookies
  // make the round-trip fail.
  try {
    if (typeof document !== 'undefined') {
      const marker = `netprep-sim-check=${Date.now()}`
      document.cookie = `${marker}; path=/; SameSite=Lax`
      facts.cookiesEnabled = document.cookie.includes('netprep-sim-check=')
      document.cookie = 'netprep-sim-check=; path=/; Max-Age=0'
    }
  } catch {
    facts.cookiesEnabled = false
  }

  // Storage probe: both storages must be writable — autosave
  // acknowledgements, the multi-tab guard and the resume route rely on them.
  try {
    if (typeof localStorage !== 'undefined' && typeof sessionStorage !== 'undefined') {
      const key = 'netprep-sim-check'
      localStorage.setItem(key, '1')
      localStorage.removeItem(key)
      sessionStorage.setItem(key, '1')
      sessionStorage.removeItem(key)
      facts.storageWritable = true
    }
  } catch {
    facts.storageWritable = false
  }

  // Layout engine probe: the exam workspace needs CSS grid and flexbox.
  try {
    if (typeof document !== 'undefined' && typeof CSS !== 'undefined' && CSS.supports) {
      facts.modernLayout =
        CSS.supports('display', 'grid') && CSS.supports('display', 'flex')
    }
  } catch {
    facts.modernLayout = false
  }

  // Server-clock probe: compare the Date header of a HEAD request against
  // the local clock. Round-trip latency bounds the achievable precision, so
  // only gross drift matters. A failed probe leaves skew null — reported as
  // a non-blocking warning because the countdown is server-controlled.
  if (typeof fetch !== 'undefined') {
    try {
      const startedAt = Date.now()
      const response = await fetch('/api/health', {
        method: 'HEAD',
        cache: 'no-store',
      })
      const dateHeader = response.headers.get('date')
      if (dateHeader) {
        const serverMs = Date.parse(dateHeader)
        if (Number.isFinite(serverMs)) {
          const roundTripMs = Date.now() - startedAt
          // Assume the header was generated half-way through the round trip.
          const localMid = startedAt + roundTripMs / 2
          const skewMs = localMid - serverMs
          // Ignore sub-second noise.
          facts.clockSkewSec = Math.round(skewMs / 1000)
        }
      }
    } catch {
      // Connectivity failures surface in the online check; keep skew null.
    }
    facts.clockProbed = true
  }

  return facts
}

/** Pure decision table over the probed facts. */
export function evaluateSystemChecks(facts: CbtSystemCheckFacts): CbtSystemCheckReport {
  const checks: CbtSystemCheckResult[] = []

  // Viewport ---------------------------------------------------------------
  if (
    facts.viewportWidth >= RECOMMENDED_VIEWPORT.width &&
    facts.viewportHeight >= RECOMMENDED_VIEWPORT.height
  ) {
    checks.push({
      id: 'viewport',
      label: 'Screen size',
      status: 'pass',
      detail: `Workspace ${facts.viewportWidth}×${facts.viewportHeight} — recommended size or larger`,
      required: true,
    })
  } else if (
    facts.viewportWidth >= MINIMUM_VIEWPORT.width &&
    facts.viewportHeight >= MINIMUM_VIEWPORT.height
  ) {
    checks.push({
      id: 'viewport',
      label: 'Screen size',
      status: 'warn',
      detail: `Workspace ${facts.viewportWidth}×${facts.viewportHeight} — usable, but ${RECOMMENDED_VIEWPORT.width}×${RECOMMENDED_VIEWPORT.height} or larger is recommended for the exam-centre layout`,
      required: true,
    })
  } else {
    checks.push({
      id: 'viewport',
      label: 'Screen size',
      status: 'fail',
      detail: `Workspace ${facts.viewportWidth}×${facts.viewportHeight} is too small for the exam workspace; enlarge the window or switch to a larger screen`,
      required: true,
    })
  }

  // Connectivity -----------------------------------------------------------
  checks.push(
    facts.online
      ? {
          id: 'connectivity',
          label: 'Internet connection',
          status: 'pass',
          detail: 'Online — responses will save to the server as you work',
          required: true,
        }
      : {
          id: 'connectivity',
          label: 'Internet connection',
          status: 'fail',
          detail:
            'No connection detected. The examination saves every response server-side and needs the network; reconnect and re-run the check',
          required: true,
        },
  )

  // Cookies ----------------------------------------------------------------
  checks.push(
    facts.cookiesEnabled
      ? {
          id: 'cookies',
          label: 'Browser cookies',
          status: 'pass',
          detail: 'Cookies are enabled — session sign-in will work',
          required: true,
        }
      : {
          id: 'cookies',
          label: 'Browser cookies',
          status: 'fail',
          detail:
            'Cookies are blocked. CS Prep needs cookies to keep you signed in during the paper',
          required: true,
        },
  )

  // Storage ----------------------------------------------------------------
  checks.push(
    facts.storageWritable
      ? {
          id: 'storage',
          label: 'Browser storage',
          status: 'pass',
          detail: 'Local storage is available — autosave acknowledgements and the multi-tab guard are active',
          required: true,
        }
      : {
          id: 'storage',
          label: 'Browser storage',
          status: 'fail',
          detail:
            'Local storage is blocked (private mode or an over-restrictive setting). The exam workspace cannot run',
          required: true,
        },
  )

  // Clock sync ---------------------------------------------------------------
  if (!facts.clockProbed) {
    checks.push({
      id: 'clock-sync',
      label: 'Server clock',
      status: 'warn',
      detail: 'Still comparing your clock with the server…',
      required: false,
    })
  } else if (facts.clockSkewSec === null) {
    checks.push({
      id: 'clock-sync',
      label: 'Server clock',
      status: 'warn',
      detail:
        'Your clock could not be compared with the server. This does not affect the paper: the countdown is controlled by the server clock',
      required: false,
    })
  } else if (Math.abs(facts.clockSkewSec) > CLOCK_SKEW_WARN_SEC) {
    checks.push({
      id: 'clock-sync',
      label: 'Server clock',
      status: 'warn',
      detail: `Your device clock is about ${Math.abs(facts.clockSkewSec)} seconds ${facts.clockSkewSec > 0 ? 'ahead of' : 'behind'} the server. The paper timer follows the server clock regardless`,
      required: false,
    })
  } else {
    checks.push({
      id: 'clock-sync',
      label: 'Server clock',
      status: 'pass',
      detail: `Your clock agrees with the server within ${CLOCK_SKEW_WARN_SEC} seconds`,
      required: false,
    })
  }

  // Layout engine ----------------------------------------------------------
  checks.push(
    facts.modernLayout
      ? {
          id: 'browser',
          label: 'Browser support',
          status: 'pass',
          detail: 'Your browser supports the modern layout the exam workspace uses',
          required: false,
        }
      : {
          id: 'browser',
          label: 'Browser support',
          status: 'warn',
          detail:
            'Your browser may be outdated. The exam workspace may render imperfectly; a current Chrome, Firefox, Edge or Safari is recommended',
          required: false,
        },
  )

  return {
    checks,
    canStart: checks.every((check) => check.status !== 'fail'),
    pending: !facts.clockProbed,
  }
}

/**
 * Prompt 22 verification: accessibility and inclusive CBT design.
 *
 * Run: bun scripts/verify-cbt-accessibility.ts
 *
 * Verifies against the live database and the shipped sources, without a
 * browser:
 *
 *  1. Contrast contract — every foreground/background pair of the CBT runner
 *     and its high-contrast scheme passes WCAG AA (4.5:1 text, 3:1 non-text).
 *  2. Keyboard navigation — the shortcut resolver maps digits/arrows/letters
 *     to actions, refuses to hijack text entry, suspends behind modals,
 *     respects modifier keys and honours the frozen interface configuration.
 *  3. Text resizing — the display-settings ladder reaches 200% (WCAG 1.4.4)
 *     and clamps malformed / out-of-range persisted values.
 *  4. Authorized compensatory time (server-authoritative):
 *       - starting an attempt never creates a CandidateAccommodation row
 *         (no automatic assignment);
 *       - an active percent grant extends durationSec by the granted
 *         percentage, capped at the profile's maxPercent;
 *       - the applied grants are snapshotted to ExamAttempt.accommodationApplied
 *         and exposed on the attempt payload for the runner's notice;
 *       - a minutes-kind grant is ignored by a percent-basis policy;
 *       - scribe / screen-reader grants never change timing;
 *       - a revoked grant stops applying;
 *       - a profile whose policy does not support compensatory time grants
 *         nothing even when an active grant exists.
 *  5. Static interface contracts — reduced-motion and focus-visible baselines,
 *     the KaTeX MathML guarantee, error alert roles, the skip link, the
 *     polite live region and the shortcut reference are all wired.
 *
 * Every synthetic attempt and accommodation row is deleted at the end, so the
 * script is safe to run against the development database.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { db } from '../src/lib/db'
import {
  parseAppliedAccommodation,
  resolveCompensatoryTime,
  startAttempt,
} from '../src/lib/cbt/attempt'
import { EXAM_PROFILES } from '../src/lib/exam/profiles'
import type { ExamProfile } from '../src/lib/exam/types'
import {
  auditContrastContract,
  contrastRatio,
} from '../src/lib/cbt/contrast'
import {
  CBT_FONT_STEPS,
  normalizeDisplaySettings,
  stepFont,
} from '../src/lib/cbt/display-settings'
import {
  CBT_SHORTCUT_HELP,
  isTextEntryTarget,
  resolveCbtShortcut,
  type CbtShortcutContext,
} from '../src/lib/cbt/keyboard'

// The suite starts several live attempts under one test user; the Prompt 19
// session-concurrency rule is orthogonal to what is verified here, so lift
// it for this run only (same approach as the interface suite).
process.env.CBT_SESSION_CONCURRENCY ??= '0'

const USER_ID = 'cbt-accessibility-verification'
const UGC_PROFILE_CODE = 'UGC-NET-DEC-2026-P1'
const CANDIDATE = {
  name: 'Accessibility Verification Candidate',
  id: 'NETP-2026-000000',
}

let passed = 0

function check(condition: boolean, message: string): void {
  passed += 1
  if (!condition) throw new Error(message)
  console.log(`  PASS  ${message}`)
}

const FULL_CTX: CbtShortcutContext = {
  optionCount: 4,
  responseType: 'single',
  canPrevious: true,
  canNext: true,
  allowReviewMarking: true,
  canAnswer: true,
  modalOpen: false,
}

function key(
  k: string,
  overrides: Partial<CbtShortcutContext> = {},
  event: Record<string, unknown> = {},
) {
  return resolveCbtShortcut(
    { key: k, target: null, ...event },
    { ...FULL_CTX, ...overrides },
  )
}

async function cleanup(): Promise<void> {
  await db.examAttempt.deleteMany({ where: { userId: USER_ID } })
  await db.candidateAccommodation.deleteMany({ where: { userId: USER_ID } })
}

function ugcProfile(): ExamProfile {
  const profile = EXAM_PROFILES.find((entry) => entry.code === UGC_PROFILE_CODE)
  if (!profile) {
    throw new Error(`Shipped profile ${UGC_PROFILE_CODE} not found`)
  }
  return profile
}

/**
 * `startAttempt` resumes an existing in-progress attempt for the same user
 * + profile, so the suite deletes each finished-with attempt before starting
 * the next one.
 */
async function discardAttempt(attemptId: string): Promise<void> {
  await db.examAttempt.delete({ where: { id: attemptId } })
}

async function grantAccommodation(input: {
  kind: string
  value: number
  profileFamily: string | null
  status?: string
}): Promise<string> {
  const row = await db.candidateAccommodation.create({
    data: {
      userId: USER_ID,
      kind: input.kind,
      value: input.value,
      profileFamily: input.profileFamily,
      status: input.status ?? 'active',
      grantedById: 'cbt-verification-admin',
      reason: 'Prompt 22 accessibility verification (synthetic)',
    },
  })
  return row.id
}

// ---------------------------------------------------------------------------
// 1. Contrast contract
// ---------------------------------------------------------------------------

async function verifyContrastContract(): Promise<void> {
  console.log('\n[1/5] WCAG contrast contract (runner + high-contrast scheme)')
  const rows = auditContrastContract(true)
  check(rows.length >= 25, `the contrast contract covers ${rows.length} pairs`)
  const weakest = rows
    .filter((row) => row.required === 4.5)
    .reduce((min, row) => Math.min(min, row.ratio), Infinity)
  check(weakest >= 4.5, `the weakest text pair still meets AA (${weakest}:1)`)
  // Known anchors keep the math honest against accidental reimplementation.
  check(
    Math.abs(contrastRatio('#000000', '#ffffff') - 21) < 0.01,
    'contrast math: black/white is 21:1',
  )
  check(
    Math.abs(contrastRatio('#ffffff', '#ffffff') - 1) < 0.001,
    'contrast math: identical colours are 1:1',
  )
}

// ---------------------------------------------------------------------------
// 2. Keyboard navigation
// ---------------------------------------------------------------------------

async function verifyKeyboardNavigation(): Promise<void> {
  console.log('\n[2/5] Keyboard navigation resolver')

  check(
    key('?').action === 'shortcuts-help',
    "'?' opens the shortcut reference",
  )
  check(
    key('?', { modalOpen: true }).action === 'shortcuts-help',
    "'?' still works while a modal surface is open",
  )
  check(
    key('ArrowRight')?.action === 'next' && key('n')?.action === 'next',
    'arrow-right / N move to the next question',
  )
  check(
    key('ArrowLeft')?.action === 'previous' && key('P')?.action === 'previous',
    'arrow-left / P move to the previous question',
  )
  check(
    key('ArrowLeft', { canPrevious: false }) === null,
    'backward movement is refused when the configuration forbids it',
  )
  check(
    key('ArrowRight', { canNext: false }) === null,
    'forward movement is refused on the last question',
  )
  check(
    key('m')?.action === 'mark-toggle',
    'M toggles the review mark',
  )
  check(
    key('m', { allowReviewMarking: false }) === null,
    'M is refused when review marking is disabled',
  )
  check(key('c')?.action === 'clear-response', 'C clears the response')
  check(
    key('c', { canAnswer: false }) === null,
    'answering keys are refused while the answer is locked',
  )
  check(key('s')?.action === 'save-next', 'S saves and moves on')

  const option = key('3')
  check(
    option?.action === 'select-option' && option.optionIndex === 2,
    'digit keys select the numbered option (1-based key, 0-based index)',
  )
  check(
    key('5') === null,
    'a digit beyond the option count is ignored',
  )
  check(
    key('2', { responseType: 'numeric' }) === null,
    'digit keys never type into numerical-answer questions',
  )
  check(
    key('1', {
      responseType: 'single',
    }, { target: { tagName: 'INPUT' } }) === null,
    'keystrokes aimed at a text field are never hijacked',
  )
  check(
    isTextEntryTarget({ tagName: 'textarea' }) &&
      isTextEntryTarget({ tagName: 'span', isContentEditable: true }) &&
      !isTextEntryTarget({ tagName: 'BUTTON' }),
    'text-entry detection covers inputs, textareas and contenteditable',
  )
  check(
    key('n', FULL_CTX, { ctrlKey: true }) === null &&
      key('n', FULL_CTX, { metaKey: true }) === null &&
      key('n', FULL_CTX, { altKey: true }) === null,
    'modifier combinations stay with the browser / assistive technology',
  )
  check(
    key('n', { modalOpen: true }) === null,
    'movement shortcuts suspend while a dialog or the palette is open',
  )
  check(
    CBT_SHORTCUT_HELP.length >= 7,
    `the shortcut reference documents ${CBT_SHORTCUT_HELP.length} actions`,
  )
  const documented = new Set(CBT_SHORTCUT_HELP.map((entry) => entry.action))
  check(
    documented.has('Select option') &&
      documented.has('Save & next') &&
      documented.has('Mark for review'),
    'the reference covers selecting, saving and review marking',
  )
}

// ---------------------------------------------------------------------------
// 3. Text resizing
// ---------------------------------------------------------------------------

async function verifyTextResizing(): Promise<void> {
  console.log('\n[3/5] Text resizing ladder (WCAG 1.4.4)')

  const top = stepFont(
    { fontStepIndex: CBT_FONT_STEPS.length - 1, highContrast: false },
    'increase',
  )
  check(
    top.fontStepIndex === CBT_FONT_STEPS.length - 1,
    'A+ clamps at the top of the ladder',
  )
  const bottom = stepFont({ fontStepIndex: 0, highContrast: false }, 'decrease')
  check(bottom.fontStepIndex === 0, 'A− clamps at the bottom of the ladder')
  check(
    CBT_FONT_STEPS[CBT_FONT_STEPS.length - 1] === 2,
    'the ladder reaches 200% — the WCAG 1.4.4 target',
  )
  check(
    normalizeDisplaySettings({ fontStepIndex: 99, highContrast: true })
      .fontStepIndex === 1,
    'a corrupt persisted step index falls back to 100%',
  )
  check(
    normalizeDisplaySettings('garbage').fontStepIndex === 1 &&
      normalizeDisplaySettings(null).highContrast === false,
    'a corrupt persisted blob resets to the defaults',
  )
}

// ---------------------------------------------------------------------------
// 4. Authorized compensatory time
// ---------------------------------------------------------------------------

async function verifyCompensatoryTime(): Promise<void> {
  console.log('\n[4/5] Authorized compensatory time (server-authoritative)')

  const profile = ugcProfile()
  const baseSec = profile.durationMinutes * 60
  const policy = profile.accessibility?.compensatoryTime
  check(
    policy?.supported === true &&
      policy.basis === 'percent' &&
      policy.maxPercent === 20,
    'the UGC profile declares a percent-basis compensatory policy capped at 20%',
  )

  const grantsBefore = await db.candidateAccommodation.count({
    where: { userId: USER_ID },
  })
  check(grantsBefore === 0, 'the candidate starts with no accommodation grants')

  // --- No grant: the clock equals the base duration exactly.
  const plain = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE_CODE,
  })
  check(
    plain.attempt.durationSec === baseSec,
    'without a grant, durationSec equals the profile duration exactly',
  )
  check(
    plain.attempt.accommodation === null,
    'without a grant, the payload reports no applied accommodation',
  )
  const plainRow = await db.examAttempt.findUnique({
    where: { id: plain.attempt.id },
    select: { accommodationApplied: true },
  })
  check(plainRow?.accommodationApplied === null, 'no accommodation snapshot is written without a grant')
  const grantsAfterStart = await db.candidateAccommodation.count({
    where: { userId: USER_ID },
  })
  check(
    grantsAfterStart === 0,
    'starting an attempt never creates an accommodation row (no automatic assignment)',
  )
  await discardAttempt(plain.attempt.id)

  // --- Active 20% grant: +20%, snapshotted and exposed.
  const pctGrantId = await grantAccommodation({
    kind: 'compensatory_time_pct',
    value: 20,
    profileFamily: 'UGC_NET',
  })
  const accommodated = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE_CODE,
  })
  const expectedExtra = Math.round((baseSec * 20) / 100)
  check(
    accommodated.attempt.durationSec === baseSec + expectedExtra,
    `an active 20% grant extends the clock by ${expectedExtra}s`,
  )
  check(
    accommodated.attempt.accommodation?.compensatorySec === expectedExtra,
    'the payload exposes the applied compensatory seconds',
  )
  check(
    accommodated.attempt.accommodation?.grants.length === 1 &&
      accommodated.attempt.accommodation.grants[0].kind ===
        'compensatory_time_pct',
    'the payload lists the grant that produced the extra time',
  )
  const accommodatedRow = await db.examAttempt.findUnique({
    where: { id: accommodated.attempt.id },
    select: { accommodationApplied: true },
  })
  const snapshot = parseAppliedAccommodation(accommodatedRow?.accommodationApplied)
  check(
    snapshot?.compensatorySec === expectedExtra && snapshot.grants.length === 1,
    'the applied grants are snapshotted into ExamAttempt.accommodationApplied',
  )
  await discardAttempt(accommodated.attempt.id)

  // --- The policy cap: a 50% grant is capped at 20%.
  await db.candidateAccommodation.update({
    where: { id: pctGrantId },
    data: { value: 50 },
  })
  const capped = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE_CODE,
  })
  check(
    capped.attempt.durationSec === baseSec + expectedExtra,
    'a 50% grant is capped at the profile maxPercent (20%)',
  )
  await discardAttempt(capped.attempt.id)

  // --- Wrong-kind grants: minutes and scribe never affect a percent policy.
  await db.candidateAccommodation.update({
    where: { id: pctGrantId },
    data: { status: 'revoked' },
  })
  const minutesGrantId = await grantAccommodation({
    kind: 'compensatory_time_min',
    value: 30,
    profileFamily: null,
  })
  const scribeGrantId = await grantAccommodation({
    kind: 'scribe',
    value: 1,
    profileFamily: null,
  })
  const unaffected = await startAttempt({
    userId: USER_ID,
    candidate: CANDIDATE,
    profileCode: UGC_PROFILE_CODE,
  })
  check(
    unaffected.attempt.durationSec === baseSec,
    'minutes-kind and scribe grants never change a percent-basis clock',
  )
  await discardAttempt(unaffected.attempt.id)

  // --- Unsupported policy: an active grant grants nothing.
  const resolution = await resolveCompensatoryTime(
    {
      ...profile,
      accessibility: {
        ...profile.accessibility!,
        compensatoryTime: {
          supported: false,
          basis: 'percent',
          maxPercent: null,
          requiresApproval: true,
        },
      },
    },
    USER_ID,
  )
  check(
    resolution.compensatorySec === 0 && resolution.grants.length === 0,
    'a profile whose policy is unsupported grants no compensatory time',
  )

  // --- Snapshot parser hardening.
  check(
    parseAppliedAccommodation(null) === null &&
      parseAppliedAccommodation('garbage' as never) === null &&
      parseAppliedAccommodation([] as never) === null,
    'the snapshot parser rejects null and malformed values',
  )

  await db.candidateAccommodation.deleteMany({
    where: { id: { in: [minutesGrantId, scribeGrantId] } },
  })
}

// ---------------------------------------------------------------------------
// 5. Static interface contracts
// ---------------------------------------------------------------------------

async function verifyStaticContracts(): Promise<void> {
  console.log('\n[5/5] Static interface contracts (sources)')

  const read = (relative: string): string =>
    readFileSync(join(process.cwd(), relative), 'utf8')

  const globals = read('src/app/globals.css')
  check(globals.includes('@media (prefers-reduced-motion: reduce)'), 'reduced-motion preference is honoured globally')
  check(
    globals.includes('*:focus-visible:not([class*="focus-visible:ring"])'),
    'a global visible-focus baseline covers elements without their own ring',
  )
  check(
    globals.includes('.cbt-option:has(input:focus-visible)'),
    'keyboard focus on an answer option moves the indicator to the label',
  )

  const markdown = read('src/components/shared/markdown.tsx')
  check(
    markdown.includes("output: 'htmlAndMathml'"),
    'KaTeX is pinned to ship MathML alongside the visual formula (screen-reader math)',
  )

  const runner = read('src/components/views/exam-runner-view.tsx')
  check(runner.includes('role="alert"'), 'submission and expiry errors use role=alert')
  check(runner.includes('Skip to question'), 'a skip link bypasses the runner header')
  check(
    runner.includes('aria-live="polite"') &&
      runner.includes('setAnnouncement('),
    'polite live announcements accompany question moves and option picks',
  )
  check(
    runner.includes('CBT_SHORTCUT_HELP') &&
      runner.includes('resolveCbtShortcut'),
    'the runner wires the keyboard layer and the shortcut reference dialog',
  )
  check(
    runner.includes('cbt-question-area') &&
      runner.includes('compensatory time'),
    'the question area is a skip-link target and the accommodation notice is rendered',
  )

  const palette = read('src/components/cbt/palette.tsx')
  check(
    palette.includes('focus-visible:ring-2') && palette.includes('aria-current'),
    'palette cells keep their focus ring and current-question state',
  )

  const questionContent = read('src/components/cbt/question-content.tsx')
  check(
    questionContent.includes("role={multiple ? 'group' : 'radiogroup'}") &&
      questionContent.includes('aria-describedby'),
    'question controls expose radiogroup/group semantics with described hints',
  )
  check(
    questionContent.includes("lang={showingHindi ? 'hi' : undefined}"),
    'Hindi-delivered question content is marked with lang=hi (WCAG 3.1.2)',
  )
}

async function main(): Promise<void> {
  await cleanup()
  await verifyContrastContract()
  await verifyKeyboardNavigation()
  await verifyTextResizing()
  await verifyCompensatoryTime()
  await verifyStaticContracts()
  await cleanup()
  console.log(
    `\nAll ${passed} CBT accessibility checks passed against the live database.\n`,
  )
}

main()
  .catch((error) => {
    console.error(`\nFAILED after ${passed} checks:`, error)
    process.exitCode = 1
    return cleanup()
  })
  .then(() => db.$disconnect())

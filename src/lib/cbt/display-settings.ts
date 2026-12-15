/**
 * Candidate display settings for the CBT runner (Prompt 6).
 *
 * NTA-style interfaces let candidates adjust the question text size, and the
 * platform accessibility policy (every shipped profile) announces
 * `fontScalingAvailable` / `highContrastAvailable`. The runner offers both
 * when — and only when — the frozen paper's navigation block enables them.
 *
 * Font scaling uses the standardized CSS `zoom` property on the question
 * area: it rescales the whole rendered question (prose, code, tables,
 * options) proportionally, the way a zoom control behaves on the official
 * interfaces. High contrast swaps the runner palette to a dark, WCAG-AAA
 * contrast scheme.
 *
 * Both settings persist per exam family in localStorage so they survive
 * refreshes without being attached to any candidate identity.
 */

export interface CbtDisplaySettings {
  /** Index into CBT_FONT_STEPS. */
  fontStepIndex: number
  highContrast: boolean
}

/**
 * Zoom factors offered by the A− / A+ controls. The ladder reaches 2.0 so a
 * candidate can double the question size in-app (WCAG 1.4.4 resize text:
 * 200% without loss of content); the browser zoom covers everything else.
 */
export const CBT_FONT_STEPS = [0.85, 1, 1.15, 1.3, 1.5, 2] as const

export const DEFAULT_DISPLAY_SETTINGS: CbtDisplaySettings = {
  fontStepIndex: 1,
  highContrast: false,
}

const STORAGE_PREFIX = 'cbt-display:'

export function normalizeDisplaySettings(
  value: unknown,
): CbtDisplaySettings {
  if (!value || typeof value !== 'object') return { ...DEFAULT_DISPLAY_SETTINGS }
  const raw = value as Partial<CbtDisplaySettings>
  const fontStepIndex =
    typeof raw.fontStepIndex === 'number' &&
    Number.isInteger(raw.fontStepIndex) &&
    raw.fontStepIndex >= 0 &&
    raw.fontStepIndex < CBT_FONT_STEPS.length
      ? raw.fontStepIndex
      : DEFAULT_DISPLAY_SETTINGS.fontStepIndex
  return {
    fontStepIndex,
    highContrast: raw.highContrast === true,
  }
}

/** Zoom factor for a settings state. */
export function fontScaleFor(settings: CbtDisplaySettings): number {
  return CBT_FONT_STEPS[settings.fontStepIndex] ?? 1
}

export function loadDisplaySettings(
  profileFamily: string,
): CbtDisplaySettings {
  if (typeof window === 'undefined') return { ...DEFAULT_DISPLAY_SETTINGS }
  try {
    const stored = window.localStorage.getItem(
      `${STORAGE_PREFIX}${profileFamily}`,
    )
    if (stored === null) return { ...DEFAULT_DISPLAY_SETTINGS }
    return normalizeDisplaySettings(JSON.parse(stored))
  } catch {
    return { ...DEFAULT_DISPLAY_SETTINGS }
  }
}

export function persistDisplaySettings(
  profileFamily: string,
  settings: CbtDisplaySettings,
): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${profileFamily}`,
      JSON.stringify(settings),
    )
  } catch {
    // Private-mode storage failures are non-fatal: settings stay for this
    // session only.
  }
}

/** Step the font size up or down, clamped to the offered range. */
export function stepFont(
  settings: CbtDisplaySettings,
  direction: 'increase' | 'decrease',
): CbtDisplaySettings {
  const next =
    direction === 'increase' ? settings.fontStepIndex + 1 : settings.fontStepIndex - 1
  return {
    ...settings,
    fontStepIndex: Math.min(
      CBT_FONT_STEPS.length - 1,
      Math.max(0, next),
    ),
  }
}

/** Toggle the high-contrast scheme. */
export function toggleHighContrast(settings: CbtDisplaySettings): CbtDisplaySettings {
  return { ...settings, highContrast: !settings.highContrast }
}

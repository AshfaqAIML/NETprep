'use client'

/**
 * A− / A+ font-size and high-contrast controls for the CBT runner
 * (Prompt 6). Rendered only when the frozen paper's accessibility display
 * capabilities allow them; disabled states explain themselves so candidates
 * are never confused by a greyed control.
 */

import * as React from 'react'
import { Contrast, Type } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  CBT_FONT_STEPS,
  fontScaleFor,
  loadDisplaySettings,
  persistDisplaySettings,
  stepFont,
  toggleHighContrast,
  type CbtDisplaySettings,
} from '@/lib/cbt/display-settings'

export function CbtDisplaySettingsControl({
  settings,
  onChange,
  fontScaling,
  highContrast,
  className,
}: {
  settings: CbtDisplaySettings
  onChange: (next: CbtDisplaySettings) => void
  fontScaling: boolean
  highContrast: boolean
  className?: string
}) {
  const scaleLabel = `${Math.round(fontScaleFor(settings) * 100)}%`

  return (
    <div
      className={cn(
        'flex items-center border border-slate-300 bg-slate-50 text-slate-700',
        className,
      )}
      role="group"
      aria-label="Display settings"
    >
      <div
        className={cn(
          'flex items-center gap-0.5 px-1.5 py-1',
          !fontScaling && 'cursor-not-allowed opacity-40',
        )}
        title={
          fontScaling
            ? 'Question text size'
            : 'This examination does not offer font scaling'
        }
      >
        <Type className="h-3.5 w-3.5" aria-hidden="true" />
        <button
          type="button"
          disabled={!fontScaling}
          onClick={() => onChange(stepFont(settings, 'decrease'))}
          aria-label="Decrease question text size"
          className="h-7 w-7 border border-slate-400 bg-white text-xs font-bold text-slate-800 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed"
        >
          A−
        </button>
        <span className="w-9 text-center text-[10px] font-semibold tabular-nums">
          {fontScaling ? scaleLabel : '—'}
        </span>
        <button
          type="button"
          disabled={!fontScaling}
          onClick={() => onChange(stepFont(settings, 'increase'))}
          aria-label="Increase question text size"
          className="h-7 w-7 border border-slate-400 bg-white text-xs font-bold text-slate-800 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed"
        >
          A+
        </button>
      </div>

      <button
        type="button"
        disabled={!highContrast}
        onClick={() => onChange(toggleHighContrast(settings))}
        aria-pressed={settings.highContrast}
        title={
          highContrast
            ? 'High-contrast display'
            : 'This examination does not offer a high-contrast display'
        }
        className={cn(
          'flex h-8 w-8 items-center justify-center border-l border-slate-300 hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900',
          settings.highContrast ? 'bg-slate-900 text-white' : 'text-slate-700',
          !highContrast && 'cursor-not-allowed opacity-40',
        )}
        aria-label="Toggle high-contrast display"
      >
        <Contrast className="h-4 w-4" />
      </button>
    </div>
  )
}

/** Convenience hook for the runner: state + persistence in one place. */
export function useCbtDisplaySettings(
  profileFamily: string | undefined,
): {
  settings: CbtDisplaySettings
  update: (next: CbtDisplaySettings) => void
} {
  const [settings, setSettings] = React.useState<CbtDisplaySettings>({
    fontStepIndex: 1,
    highContrast: false,
  })

  React.useEffect(() => {
    if (!profileFamily) return
    setSettings(loadDisplaySettings(profileFamily))
  }, [profileFamily])

  const update = React.useCallback(
    (next: CbtDisplaySettings) => {
      setSettings(next)
      if (profileFamily) {
        persistDisplaySettings(profileFamily, next)
      }
    },
    [profileFamily],
  )

  return { settings, update }
}

export { CBT_FONT_STEPS, fontScaleFor }

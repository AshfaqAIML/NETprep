'use client'

/**
 * Virtual scientific calculator panel (register rule GC-14: GATE provides a
 * virtual scientific calculator on screen). Rendered only when the frozen
 * paper navigation configures `calculator: 'virtual'`; every evaluation runs
 * through the safe `calculator-engine` (no eval, no Function constructor).
 */

import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  evaluateCalculator,
  formatCalculatorValue,
  type CalcAngleMode,
} from '@/lib/cbt/calculator-engine'

interface CalcKey {
  label: string
  /** Text inserted into the expression. */
  insert?: string
  /** Special action keys. */
  action?: 'equals' | 'clear' | 'back' | 'inverse' | 'one-over-x'
  /** Superscript-styled label. */
  sup?: string
  className?: string
}

const SCI_ROW_1: CalcKey[] = [
  { label: 'sin', insert: 'sin(' },
  { label: 'cos', insert: 'cos(' },
  { label: 'tan', insert: 'tan(' },
  { label: 'sin', sup: '-1', insert: 'asin(' },
  { label: 'cos', sup: '-1', insert: 'acos(' },
  { label: 'tan', sup: '-1', insert: 'atan(' },
]

const SCI_ROW_2: CalcKey[] = [
  { label: 'ln', insert: 'ln(' },
  { label: 'log', insert: 'log(' },
  { label: 'e', sup: 'x', insert: 'exp(' },
  { label: '10', sup: 'x', insert: 'tenpow(' },
  { label: 'π', insert: 'pi' },
  { label: 'e', insert: 'e' },
]

const SCI_ROW_3: CalcKey[] = [
  { label: 'x', sup: 'y', insert: '^' },
  { label: 'x', sup: '2', insert: '^2' },
  { label: '√', insert: 'sqrt(' },
  { label: '1/x', action: 'one-over-x' },
  { label: 'n!', insert: '!' },
  { label: '%', insert: '%' },
]

const PAD: CalcKey[][] = [
  [
    { label: 'C', action: 'clear', className: 'text-red-800' },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: '←', action: 'back' },
    { label: '÷', insert: '/' },
  ],
  [
    { label: '7', insert: '7' },
    { label: '8', insert: '8' },
    { label: '9', insert: '9' },
    { label: '%', insert: '%' },
    { label: '×', insert: '*' },
  ],
  [
    { label: '4', insert: '4' },
    { label: '5', insert: '5' },
    { label: '6', insert: '6' },
    { label: '−', insert: '-' },
    { label: '+', insert: '+' },
  ],
  [
    { label: '1', insert: '1' },
    { label: '2', insert: '2' },
    { label: '3', insert: '3' },
    { label: '0', insert: '0' },
    { label: '.', insert: '.' },
  ],
]

function KeyLabel({ keyDef }: { keyDef: CalcKey }) {
  if (keyDef.sup) {
    return (
      <span className="inline-flex items-baseline gap-0.5">
        <span>{keyDef.label}</span>
        <span className="text-[9px] font-bold">{keyDef.sup}</span>
      </span>
    )
  }
  return <span>{keyDef.label}</span>
}

export function CbtCalculator({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [expression, setExpression] = React.useState('')
  const [result, setResult] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [mode, setMode] = React.useState<CalcAngleMode>('deg')
  const panelRef = React.useRef<HTMLDivElement | null>(null)

  // The calculator is mouse/touch driven like the official on-screen one;
  // keyboard text entry is intentionally not wired to the display.
  const press = React.useCallback((keyDef: CalcKey) => {
    setError(null)

    if (keyDef.action === 'clear') {
      setExpression('')
      setResult(null)
      return
    }
    if (keyDef.action === 'back') {
      setExpression((current) => {
        // Remove a whole function name if the tail matches one.
        const tails = [
          'asin(',
          'acos(',
          'atan(',
          'sin(',
          'cos(',
          'tan(',
          'sqrt(',
          'tenpow(',
          'exp(',
          'log(',
          'ln(',
          'pi',
        ]
        for (const tail of tails) {
          if (current.endsWith(tail)) return current.slice(0, -tail.length)
        }
        return current.slice(0, -1)
      })
      return
    }
    if (keyDef.action === 'one-over-x') {
      setExpression((current) =>
        current.trim() === '' ? current : `1/(${current})`,
      )
      return
    }
    if (keyDef.action === 'equals') {
      setExpression((current) => {
        if (current.trim() === '') return current
        const evaluated = evaluateCalculator(current, mode)
        if (evaluated.ok) {
          const formatted = formatCalculatorValue(evaluated.value)
          setResult(formatted)
          return formatted
        }
        setError(evaluated.error)
        return current
      })
      return
    }
    if (keyDef.insert) {
      setExpression((current) => current + keyDef.insert)
    }
  }, [mode])

  React.useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(event.target as Node)
      ) {
        // Clicks outside the panel close it; the candidate can reopen it
        // from the header at any time.
        onClose()
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Virtual scientific calculator"
      className="fixed bottom-0 left-0 z-50 w-full border-t-2 border-slate-900 bg-white text-slate-900 shadow-2xl sm:bottom-3 sm:left-3 sm:w-[320px] sm:border-2"
    >
      <div className="flex items-center justify-between border-b border-slate-300 bg-slate-100 px-3 py-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
          Virtual Calculator
        </span>
        <div className="flex items-center gap-1.5">
          <div className="flex border border-slate-400 bg-white text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setMode('deg')}
              aria-pressed={mode === 'deg'}
              className={cn(
                'px-2 py-0.5',
                mode === 'deg' ? 'bg-slate-900 text-white' : 'text-slate-700',
              )}
            >
              DEG
            </button>
            <button
              type="button"
              onClick={() => setMode('rad')}
              aria-pressed={mode === 'rad'}
              className={cn(
                'px-2 py-0.5',
                mode === 'rad' ? 'bg-slate-900 text-white' : 'text-slate-700',
              )}
            >
              RAD
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calculator"
            className="border border-slate-400 bg-white p-0.5 text-slate-700 hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="border-b border-slate-300 bg-white px-3 py-2">
        <div
          className="min-h-[22px] break-all text-right font-mono text-sm text-slate-900"
          aria-live="polite"
        >
          {expression || '0'}
        </div>
        <div
          className={cn(
            'mt-0.5 break-all text-right font-mono text-base font-bold',
            error ? 'text-red-700 text-sm' : 'text-slate-900',
          )}
        >
          {error ? error : result !== null ? `= ${result}` : ''}
        </div>
      </div>

      <div className="grid grid-cols-6 gap-px bg-slate-300 p-px text-[12px] font-semibold">
        {[...SCI_ROW_1, ...SCI_ROW_2, ...SCI_ROW_3].map((keyDef, index) => (
          <button
            key={`${keyDef.label}-${keyDef.sup ?? ''}-${index}`}
            type="button"
            onClick={() => press(keyDef)}
            className={cn(
              'min-h-9 bg-slate-100 py-1.5 text-slate-800 outline-none transition-colors hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-slate-900',
              keyDef.className,
            )}
          >
            <KeyLabel keyDef={keyDef} />
          </button>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-px bg-slate-300 p-px text-[15px] font-semibold">
        {PAD.flat().map((keyDef, index) => (
          <button
            key={`${keyDef.label}-${index}`}
            type="button"
            onClick={() => press(keyDef)}
            className={cn(
              'min-h-10 bg-slate-50 py-1.5 text-slate-900 outline-none transition-colors hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-slate-900',
              keyDef.className,
            )}
          >
            <KeyLabel keyDef={keyDef} />
          </button>
        ))}
        <button
          type="button"
          onClick={() => press({ label: '=', action: 'equals' })}
          className="col-span-5 min-h-10 bg-slate-900 py-2 text-white outline-none transition-colors hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          =
        </button>
      </div>
    </div>
  )
}

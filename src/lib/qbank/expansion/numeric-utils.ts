/** Shared rounding helper for the numeric templates (2-decimal money math). */
export function roundTo2(value: number): number {
  return Math.round(value * 100) / 100
}

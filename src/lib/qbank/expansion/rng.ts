/**
 * Deterministic seeded RNG for the expansion engines (Prompt 13).
 *
 * Every candidate carries its seed, so a batch can be regenerated or retried
 * with identical or fresh parameters as the reviewer chooses. mulberry32 is
 * small, fast and reproducible across runtimes.
 */

export interface SeededRandom {
  /** Raw float in [0, 1). */
  next(): number
  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number
  /** Pick one element. */
  pick<T>(items: readonly T[]): T
  /** In-place Fisher-Yates with the seeded stream. */
  shuffle<T>(items: T[]): T[]
}

export function hashString(value: string): number {
  let h = 2166136261 >>> 0
  for (let index = 0; index < value.length; index += 1) {
    h ^= value.charCodeAt(index)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mulberry32(seed: number) {
  let a = seed >>> 0
  const next = (): number => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng: SeededRandom = {
    next,
    int(min: number, max: number): number {
      if (max < min) throw new Error(`rng.int: max (${max}) < min (${min})`)
      return min + Math.floor(next() * (max - min + 1))
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error('rng.pick: empty list')
      return items[Math.floor(next() * items.length)] as T
    },
    shuffle<T>(items: T[]): T[] {
      for (let i = items.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1))
        const tmp = items[i] as T
        items[i] = items[j] as T
        items[j] = tmp
      }
      return items
    },
  }
  return rng
}

/** Round to a fixed number of decimals, returning an exact number. */
export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** Render a number for display without trailing float noise. */
export function formatNumber(value: number, decimals = 2): string {
  return value.toFixed(decimals)
}

/** Money in the Indian exam convention ("Rs. 1204.50"). */
export function formatMoney(value: number): string {
  return `Rs. ${value.toFixed(2)}`
}

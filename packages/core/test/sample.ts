import { readFileSync } from 'node:fs'
import { FILES, loadIsms, type Model } from '@soacut/core'

export const files = (): Record<string, string> =>
  Object.fromEntries(
    FILES.map((f) => [
      `${f}.yaml`,
      readFileSync(new URL(`../../../examples/baydar/${f}.yaml`, import.meta.url), 'utf8'),
    ]),
  )
export const baydar = (): Model => loadIsms(files()).model!
export const AT = '2027-01-15'
/** Random numbers from 0 to 1, the same ones in every run, so a failure can be repeated. */
export function randoms(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

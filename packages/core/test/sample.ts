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

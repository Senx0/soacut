import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { GUIDE } from '../src/guide.ts'
import { strings } from '../src/strings.ts'

it('Arabic counts agree with their noun', () => {
  const s = strings('ar')
  expect(s.trial.on(1, 2)).toBe('وضع التجربة: استثناء واحد وإصلاحان. ملفاتك لم تتغير.')
  expect([1, 2, 5, 20].map((n) => s.results.claims(n).match(/في (.*?)\./)![1])).toEqual([
    'موضع واحد',
    'موضعين',
    '5 مواضع',
    '20 موضعاً',
  ])
  expect([1, 2, 5, 45, 540].map(s.records.minutes)).toEqual([
    'دقيقة واحدة',
    'دقيقتان',
    '5 دقائق',
    '45 دقيقة',
    '540 دقيقة',
  ])
  expect(s.results.heldNote(2)).toContain('ضابطان. إذا سقطا معاً انفتح')
})
it('both languages hold the same keys and no text is empty', () => {
  const walk = (value: unknown): unknown =>
    typeof value === 'function'
      ? 'function'
      : typeof value === 'string'
        ? value.trim()
          ? 'text'
          : 'EMPTY'
        : Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, walk(v)]))
  expect(walk(strings('ar'))).toEqual(walk(strings('en')))
  expect(JSON.stringify(walk(strings('ar')))).not.toContain('EMPTY')
})
it('no component holds a sentence of its own, they are all in strings.ts and guide.ts', () => {
  const src = fileURLToPath(new URL('../src/', import.meta.url))
  const outside = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !['strings.ts', 'guide.ts'].includes(f))
    .filter((f) => /[\u0621-\u064A]{2}/.test(readFileSync(src + f, 'utf8')))
  expect(outside).toEqual([])
})
it('the guide has fifteen complete steps', () => {
  expect(GUIDE).toHaveLength(15)
  for (const step of GUIDE)
    for (const text of [step.title, step.action, step.output, step.done])
      expect(Object.values(text as object).every((v) => v.trim())).toBe(true)
})

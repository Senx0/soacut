import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { FILES } from '../packages/core/src/load.ts'
import { strings } from '../packages/web/src/strings.ts'

export { expect }
export const s = strings('ar')
/** The seven files of the fictional company. */
export const sample = () =>
  Object.fromEntries(FILES.map((f) => [`${f}.yaml`, readFileSync(`examples/baydar/${f}.yaml`, 'utf8')])) as Record<
    string,
    string
  >

/** Every test also fails on an error in the console, or on any request that leaves the site. */
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const wrong: string[] = []
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && wrong.push(m.text()))
    page.on('pageerror', (e) => wrong.push(String(e)))
    page.on('request', (r) => {
      if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) wrong.push(`request to ${r.url()}`)
    })
    await use(page)
    expect(wrong).toEqual([])
  },
})

export const target = (page: Page, name: string) => page.locator('.target', { hasText: name })
export async function expectTargets(page: Page, expected: [name: string, status: string][]) {
  await expect(page.locator('.target b')).toHaveText(expected.map(([name]) => name))
  await expect(page.locator('.target .status')).toHaveText(expected.map(([, status]) => status))
}
export const REAL: [string, string][] = [
  ['مستودع الكود', 'مفتوح'],
  ['نظام الرواتب', 'مفتوح'],
  ['بيانات العملاء', 'غير مثبت'],
  ['النسخ الاحتياطية', 'مغلق'],
]

/** Nothing is wider than the screen, even a very narrow one, and nothing breaks the accessibility rules. */
export async function expectFit(page: Page) {
  await expect(page.locator('h1')).toBeVisible()
  for (const width of [320, page.viewportSize()!.width]) {
    await page.setViewportSize({ width, height: 780 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  }
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
}

/**
 * Reads the page while the browser lays it out on A4. The page is told that this is paper, but not how wide it is.
 * Sometimes the page is told first, and sometimes this is. So it reads again whenever the page changes, and the last time counts.
 */
export async function onPaper(page: Page) {
  await page.evaluate(() => {
    const print = matchMedia('print')
    const read = () => {
      if (!print.matches) return
      const box = (x: Element) => x.getBoundingClientRect(),
        shown = (css: string) => [...document.querySelectorAll(css)].filter((x) => x.checkVisibility()),
        within = (x: Element, y: Element) => box(x).left > box(y).left - 1 && box(x).right < box(y).right + 1
      const line = shown('.walls-line path[d^="M"]:not(.walls-stop)').flatMap((x) => {
        const path = x as SVGPathElement,
          { left, top } = box(path.parentElement!)
        return Array.from({ length: path.getTotalLength() }, (_, i) => {
          const { x, y } = path.getPointAtLength(i)
          return [left + x, top + y] as const
        })
      })
      const paper = {
        text: document.body.innerText,
        buttons: shown('.button:not(.offers *), .menu, .segments, .check, nav, summary').map((x) => x.textContent),
        cut: shown('.table-box table, .map-node').filter((x) => {
          const frame = x.closest('.table-box, .map-box')!
          return !within(x, frame) || !within(frame, document.documentElement)
        }).length,
        missing: shown('.map:empty').length + (line.length ? 0 : shown('.walls').length),
        wallsUnderTheLine: shown('.walls-long, .walls-short').filter((wall) => {
          const { left, right, top, bottom } = box(wall)
          return line.some(([x, y]) => x > left + 1 && x < right - 1 && y > top + 1 && y < bottom - 1)
        }).length,
      }
      Object.assign(window, { paper })
    }
    const watch = new MutationObserver(read)
    const stop = () => {
      watch.disconnect()
      print.removeEventListener('change', read)
    }
    watch.observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
    print.addEventListener('change', read)
    addEventListener('afterprint', stop, { once: true })
    Object.assign(window, { paper: undefined })
  })
  await page.pdf({ format: 'A4', margin: { top: '1cm', right: '1cm', bottom: '1cm', left: '1cm' } })
  return page.evaluate(() => (window as unknown as { paper: { text: string } }).paper)
}

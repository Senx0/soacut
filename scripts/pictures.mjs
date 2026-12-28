// Opens the built site and draws the terminal menu. images.mjs and look.mjs take their pictures with it.
// CHROME=/path/to/chrome uses a browser you already have.
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const SITE = 'packages/web/dist'
if (!existsSync(join(SITE, 'index.html'))) throw new Error('The site is not built. Run: npm run build')
export const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})

/** Opens a page of the built site. Whatever goes wrong on it is added to `problems`. */
export async function openSite({ lang, page: name = '', width, height, scale = 1, problems = [] }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' })
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  await page.route('**', (route) => {
    const url = new URL(route.request().url())
    if (url.host === 'soacut.test')
      return route.fulfill({ path: join(SITE, url.pathname === '/' ? 'index.html' : url.pathname) })
    if (!url.host) return route.continue() // blob: and data:
    problems.push(`asks for ${url.href}, but the site must send nothing anywhere`)
    return route.abort()
  })
  await page.goto(`http://soacut.test/?lang=${lang}#/${name}`)
  await page.locator('main h1').first().waitFor()
  if (await page.locator('.walls').count()) await page.locator('.walls-solid[d^="M"]').waitFor({ state: 'attached' })
  await page.evaluate(() => document.fonts.ready)
  return page
}

/** Starts a company from the first template, goes to one of its pages, and opens the first record there. */
export async function fillIn(view, address) {
  await view.locator('.choice .button.main').first().click()
  await view.locator('.steps').waitFor()
  await view.evaluate((x) => void (location.hash = x), `#/${address}`)
  if (address === 'company') return view.locator('.walls-solid[d^="M"]').waitFor({ state: 'attached' })
  await view.locator(`.steps [aria-current][href="#/${address}"]`).waitFor()
  const first = view.locator('.record button[aria-expanded=false]').first()
  if (await first.count()) await first.click()
}

const bundle = join(process.cwd(), 'node_modules/.cache/soacut-home.mjs')
await build({
  stdin: {
    contents: `export { home } from './packages/cli/src/home/home.ts'
      export { openCompany } from './packages/core/src/formats/company.ts'
      export { emptyTables, readyTables } from './packages/core/src/index.ts'
      export { save } from './packages/core/src/formats/index.ts'`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  external: ['yaml', 'fflate'],
  outfile: bundle,
})
const { emptyTables, home, openCompany, readyTables, save } = await import(pathToFileURL(bundle).href)

/** A made-up computer for the pictures: two files on the desktop, one ready to read and one with its cells still empty. */
function computer(lang) {
  const desktop = 'C:\\Users\\Sara\\Desktop',
    make = (tables, path) => [path, save(tables, 'xlsx', 'x', lang, 'terminal').bytes],
    files = new Map([
      make(readyTables('clinic', lang), `${desktop}\\${lang === 'ar' ? 'سجلات العيادة' : 'clinic records'}.xlsx`),
      make(emptyTables(lang), `${desktop}\\${lang === 'ar' ? 'شركة جديدة' : 'new company'}.xlsx`),
    ]),
    entries = [...files.keys()].map((path, i) => ({
      path,
      name: path.slice(desktop.length + 1),
      changed: Date.now() - i * 86_400_000,
    }))
  return {
    settings: { lang },
    save() {},
    example: () => JSON.parse(readFileSync(join(SITE, 'isms.json'), 'utf8')),
    read: ([path]) => ({
      ...openCompany([{ path: path.replaceAll('\\', '/'), bytes: files.get(path) }], lang),
      from: [path],
      base: '',
      path,
    }),
    locate: (typed) => ({ source: [typed], there: files.has(typed) }),
    newest: () => ({ companies: true, files: entries.map((x) => ({ ...x, place: 'desktop' })) }),
    companiesIn: (files) => files,
    places: () => ['desktop', 'downloads', 'documents'].map((place) => ({ place, path: desktop })),
    inside: () => ({ files: entries, folders: [] }),
    shown: (path) => path,
    keep: (name, bytes) => (files.set(`${desktop}\\${name}`, bytes), `${desktop}\\${name}`),
    launch() {},
    stamp: () => '',
    serve: async () => ({ url: 'http://localhost:4173', close() {} }),
  }
}

/**
 * Presses the keys in the real menu, on a window that only remembers what was drawn, and draws the page it ends on.
 * `height` is how many lines to draw: fewer cuts the page, more fills it up. Without it the page keeps its own height.
 * Letters that the fonts of this computer draw wider than a cell come out cut, and are added to `problems`.
 */
export async function drawTerminal({ lang, keys = [], columns, rows, height, path, problems = [] }) {
  const left = [...keys]
  let head = [],
    lines = []
  const window = {
    columns,
    rows,
    depth: 24,
    turns: false,
    letters: 'signs',
    show: (top, tail, blank) => {
      head = top
      lines = [...top, ...tail, blank]
    },
    update: (tail, blank) => (lines = [...head, ...tail, blank]),
    over() {},
    watch() {},
    key: async (limit) => (limit === undefined ? (left.shift() ?? 'stop') : null),
  }
  await home(window, computer(lang))
  if (height) lines = Array.from({ length: height }, (_, i) => lines[i] ?? lines.at(-1))
  const page = await browser.newPage({ viewport: { width: columns * 10, height: 700 }, deviceScaleFactor: 2 })
  await page.setContent('<style>body{margin:0}canvas{display:block}</style><canvas></canvas>')
  const cut = await page.evaluate(
    ([lines, columns]) => {
      // Cell by cell, the way a terminal draws. Blocks are filled by hand, so no gaps show between them.
      const [wide, tall, scale] = [10, 20, 2],
        canvas = document.querySelector('canvas'),
        c = canvas.getContext('2d')
      canvas.width = columns * wide * scale
      canvas.height = lines.length * tall * scale
      canvas.style.width = `${columns * wide}px`
      c.scale(scale, scale)
      // Menlo and Consolas have no Arabic. Courier New does, with every letter the same width, so none is cut.
      const face = '"DejaVu Sans Mono", Menlo, Consolas, "Courier New", monospace'
      c.font = `100px ${face}`
      const size = (wide / c.measureText('M').width) * 100
      const cut = new Set()
      const blocks = { '█': [0, 0, 1, 1], '▀': [0, 0, 1, 0.5], '▄': [0, 0.5, 1, 0.5], '▌': [0, 0, 0.5, 1] }
      lines.forEach((line, y) => {
        let [x, fg, bg, bold] = [0, '#fff', '#000', false]
        const fill = (color, left, top, width, height) => {
          c.fillStyle = color
          c.fillRect(left * wide, top * tall, width * wide + 0.5, height * tall + 0.5)
        }
        for (const [, codes, end, char] of line.matchAll(/\x1b\[([\d;]*)([mK])|(.)/gu)) {
          if (end === 'K') fill(bg, x, y, columns - x, 1)
          else if (end) {
            const rgb = (kind) =>
              codes
                .match(new RegExp(`${kind};2;(\\d+);(\\d+);(\\d+)`))
                ?.slice(1)
                .join()
            if (codes === '0') bold = false
            if (/^1(;|$)/.test(codes)) bold = true
            if (rgb(38)) fg = `rgb(${rgb(38)})`
            if (rgb(48)) bg = `rgb(${rgb(48)})`
          } else {
            fill(bg, x, y, 1, 1)
            const block = blocks[char]
            if (block) fill(fg, x + block[0], y + block[1], block[2], block[3])
            else if (char !== ' ') {
              c.font = `${bold ? 'bold ' : ''}${size}px ${face}`
              c.fillStyle = fg
              c.fillText(char, x * wide, y * tall + tall * 0.76)
              if (c.measureText(char).width > wide * 1.2) cut.add(char)
            }
            x++
          }
        }
      })
      return [...cut].join(' ')
    },
    [lines, columns],
  )
  if (cut) problems.push(`no font here fits these letters in a cell: ${cut}`)
  const png = await page.locator('canvas').screenshot({ path })
  await page.close()
  return png
}

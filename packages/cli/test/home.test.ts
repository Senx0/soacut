import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { OWNER } from '@soacut/core'
import { describe, expect, it } from 'vitest'
import { files } from '../../core/test/sample.ts'
import { createFolder, holdsIsms, readFolder } from '../src/folder.ts'
import { visual } from '../src/home/arabic.ts'
import { home, type World } from '../src/home/home.ts'
import { cells, type Depth } from '../src/home/look.ts'
import type { Settings } from '../src/home/settings.ts'
import type { Key, Screen } from '../src/home/terminal.ts'
const plain = (line: string) => line.replace(/\x1b\[[0-9;]*[mK]/g, '')
/** A window without a terminal: it presses the given keys and keeps every page it is asked to draw. */
class Window implements Screen {
  readonly depth: Depth = 1
  readonly turns: boolean | null = false
  readonly pages: string[][] = []
  private readonly keys: Key[]
  private head: string[] = []
  constructor(
    keys: Key[],
    public columns = 80,
    public rows = 24,
  ) {
    this.keys = [...keys]
  }
  show(head: string[], tail: string[]) {
    this.head = head
    this.update(tail)
  }
  update(tail: string[]) {
    this.pages.push([...this.head, ...tail].map((x) => plain(x).trimEnd()))
  }
  over() {}
  key(limit?: number): Promise<Key | null> {
    return Promise.resolve(limit === undefined ? (this.keys.shift() ?? 'stop') : null)
  }
  /** The last page drawn. The keys end with a stop, so this is the page the keys led to. */
  get page(): string {
    return this.pages.at(-1)!.join('\n')
  }
}
function fakeWorld(settings: Settings = { lang: 'en' }, over: Partial<World> = {}): World & { log: string[] } {
  const log: string[] = []
  return {
    log,
    settings,
    save: (s) => void log.push(`saved ${JSON.stringify(s)}`),
    read: files,
    check: () => 'ready',
    nearby: () => [],
    vacant: () => '/work/isms',
    create: () => {},
    locate: (typed) => typed,
    shown: (folder) => folder.replace('/work/', ''),
    serve: () => Promise.resolve({ url: 'http://localhost:4173', close: () => void log.push('closed') }),
    ...over,
  }
}
/** Presses the keys and gives back the page they lead to. */
async function press(keys: Key[], world: World = fakeWorld(), window = new Window(keys)) {
  await home(window, world)
  return window.page
}
const down = (n: number): Key[] => Array<Key>(n).fill('down')
const type = (text: string): Key[] => [...text].map((c) => ({ text: c }))

describe('the home screen', () => {
  it('opens with the name, the company, its headline, and the choices, inside the common window', async () => {
    const window = new Window([])
    await home(window, fakeWorld())
    expect(window.page).toContain('Baydar Retail (fictional)')
    expect(window.page).toContain('The SoA says 100% implemented. The path is open to 2 targets.')
    expect(window.page).toContain('► See the result')
    expect(window.page).toContain('█████████')
    expect(window.pages[0]!.length).toBeLessThanOrEqual(24)
  })
  it.each(['en', 'ar'] as const)('says whose project it is in %s, also when a folder is gone', async (lang) => {
    const window = new Window([]),
      lost = fakeWorld({ lang, folder: '/work/isms' }, { check: () => 'missing' })
    await home(window, lost)
    expect(window.page).toContain('isms')
    expect(window.page.split('\n').find((line) => line.includes(OWNER.linkedin))).toContain(OWNER.name)
    expect(window.pages[0]!.length).toBeLessThanOrEqual(24)
  })
  it('result, target, path, fix: four times Enter', async () => {
    expect(await press(['enter'])).toMatch(/► {2}OPEN {7}Code repository +Takes one change to close/)
    const path = await press(['enter', 'down', 'enter'])
    expect(path).toContain('OPEN   Payroll system')
    expect(path).toMatch(/█████ {2}█ {3}A\.8\.5 Secure authentication +√ Implemented/)
    expect(path).toContain('Contractor VPN is excepted by EX-01 until 2027-03-31')
    const fixes = await press(['enter', 'down', 'enter', 'enter'])
    expect(fixes).toContain('► Apply A.8.5 to Contractor VPN and close EX-01')
    const effect = await press(['enter', 'down', 'enter', 'enter', 'enter'])
    expect(effect).toMatch(/Payroll system +OPEN {2}→ {2}CLOSED/)
    expect(effect).toContain('exceptions.yaml, line 1')
  })
  it('a closed target shows the wall that holds, and the five questions behind it', async () => {
    const closed = await press(['enter', ...down(3), 'enter'])
    expect(closed).toContain('CLOSED   Backups')
    expect(closed).toContain('Its weakest path is held by one control.')
    const questions = await press(['enter', ...down(3), 'enter', 'enter', ...down(2), 'enter'])
    expect(questions).toContain('3. Is it free of open exceptions, or properly compensated?')
    expect(questions).toContain('Substitute control')
    expect(questions).toContain('Where it is written: exceptions.yaml')
  })
  it('closing every target, and the records that need attention', async () => {
    expect(await press(['enter', ...down(4), 'enter'])).toContain('It takes 2 changes together')
    const follow = await press(['enter', ...down(5), 'enter'])
    expect(follow).toContain('R-02 Payroll tampering')
    expect(follow).toContain('EX-06 (A.8.24) ran out on 2026-12-31 and was never closed')
  })
  it('an exception: the example opens a path, its substitute keeps it closed, and the record is ready', async () => {
    const start: Key[] = ['down', 'enter', 'enter', 'enter']
    const verdict = await press(start)
    expect(verdict).toContain('Exception for A.8.16 Monitoring on Backups')
    expect(verdict).toContain('This exception opens the path to Backups.')
    const safe = await press([...start, 'enter'])
    expect(safe).toContain('Exception for A.8.16 Monitoring on Backups, with A.8.2 Privileged access')
    expect(safe).toContain('This exception opens no path to any target.')
    const record = await press([...start, 'enter', 'down', 'enter'])
    expect(record).toContain('control: A.8.16')
    expect(record).toContain('compensating: [A.8.2]')
    expect(await press([...start, 'down', 'enter'])).toContain('A.8.16 does not hold')
  })
  it('typing narrows a long list, and says when nothing is left', async () => {
    const found = await press(['down', 'enter', ...type('segreg')])
    expect(found).toContain('► A.8.22 Network segregation')
    expect(found).not.toContain('A.8.5')
    expect(await press(['down', 'enter', ...type('zzz')])).toContain('Nothing matches')
    expect(await press(['down', 'enter', ...type('zzz'), 'back'])).toContain('A.8.16 Monitoring')
  })
  it('dates, words, and the website, which stops when its page closes', async () => {
    expect(await press([...down(2), 'enter'])).toContain('2027-05-01  evidence EV-12 expired, exception EX-04 ran out')
    expect(await press([...down(5), 'enter'])).toContain('Statement of Applicability')
    const world = fakeWorld()
    expect(await press([...down(3), 'enter'], world)).toContain('http://localhost:4173')
    expect(world.log).toEqual(['closed'])
  })
  it('Esc goes one step back, Q leaves, and Ctrl+C leaves even where letters are typed', async () => {
    expect(await press(['enter', 'enter', 'back'])).toContain('Pick a target to see its path')
    expect(await press(['enter', 'back', 'back', 'back'])).toContain('► See the result')
    const window = new Window([{ text: 'q' }, 'enter', 'enter'])
    await home(window, fakeWorld())
    expect(window.pages).toHaveLength(1)
    expect(await press(['down', 'enter', { text: 'q' }])).toContain('> q')
  })
  it('the first run asks for the language and remembers it', async () => {
    const world = fakeWorld({})
    const page = await press(['down', 'enter'], world)
    expect(world.log[0]).toBe('saved {"lang":"ar","hold":false}')
    expect(page).toContain(visual('والطريق مفتوح إلى هدفين.', true))
    // The choices start at the right edge, and the arrow points at them.
    expect(page.split('\n').find((line) => line.includes('◄'))).toMatch(/◄$/)
  })
  it('a terminal that does not say how it draws Arabic gets both ways to choose from', async () => {
    const window = Object.assign(new Window([]), { turns: null })
    await home(window, fakeWorld({}))
    expect(window.page).toContain(visual('العربية', false))
    expect(window.page.replaceAll('\u200E', '')).toContain('ﺍﻟﻌﺮﺑﻴﺔ')
  })
  it('no page holds a sentence of its own, they are all in texts.ts', () => {
    const src = fileURLToPath(new URL('../src/home/', import.meta.url))
    const outside = readdirSync(src)
      .filter((f) => f !== 'texts.ts')
      .filter((f) => /['"`][^'"`\n]*[\u0621-\u064A]{3}/.test(readFileSync(src + f, 'utf8')))
    expect(outside).toEqual([])
  })
})

describe('your own company', () => {
  /** A real folder, so the pages read and write real files. */
  function realFolder() {
    const folder = join(mkdtempSync(join(tmpdir(), 'soacut-')), 'isms')
    const world = fakeWorld(
      { lang: 'en' },
      {
        vacant: () => folder,
        create: createFolder,
        check: (f) => (holdsIsms(f) ? 'ready' : 'missing'),
        read: (f) => (f ? readFolder(f) : files()),
        shown: () => 'isms',
      },
    )
    return { folder, world }
  }
  const own: Key[] = [...down(4), 'enter']
  it('starts one in a folder, opens it, and gives the same answer as a command', async () => {
    const { folder, world } = realFolder()
    expect(await press([...own, 'enter'], world)).toContain('Open its seven files in any text editor')
    expect(readFileSync(join(folder, 'org.yaml'), 'utf8')).toContain('name:')
    world.settings = { lang: 'en', folder }
    expect(await press(['enter'], world)).toContain('The same as a command: soacut check isms')
  })
  it('an error shows its file and line, and the page goes away once it is fixed', async () => {
    const { folder, world } = realFolder()
    createFolder(folder, 'en')
    const file = join(folder, 'assets.yaml'),
      good = readFileSync(file, 'utf8')
    writeFileSync(file, good.replace('owner:', 'ownr:'))
    world.settings = { lang: 'en', folder }
    const window = new Window(['enter'])
    const original = window.key.bind(window)
    window.key = (limit) => {
      writeFileSync(file, good) // the user fixes the file, then chooses "Read the files again"
      return original(limit)
    }
    await home(window, world)
    expect(window.pages[0]!.join('\n')).toMatch(/assets\.yaml, line \d+/)
    expect(window.page).toContain('► See the result')
  })
  it('a folder that is not there is said so, and one that went away does not stop the tool', async () => {
    const { world } = realFolder()
    expect(await press([...own, 'down', 'enter', ...type('/nowhere'), 'enter'], world)).toContain(
      'There is no folder here',
    )
    world.settings = { lang: 'en', folder: '/gone' }
    expect(await press([], world)).toContain('so this is the fictional company')
  })
})

/** Presses keys at random, always the same ones, so a failure can be repeated. */
function* randomKeys(seed: number): Generator<Key> {
  const keys: Key[] = [
    'down',
    'down',
    'down',
    'up',
    'enter',
    'enter',
    'enter',
    'back',
    'last',
    'erase',
    { text: '8' },
    'resize',
  ]
  for (let n = seed; ;) {
    n = (n * 1103515245 + 12345) % 2147483648
    yield keys[Math.floor((n / 2147483648) * keys.length)]!
  }
}
it.each([
  ['en', 80, 24, 1],
  ['ar', 80, 24, 2],
  ['en', 40, 16, 3],
  ['ar', 120, 40, 4],
] as const)('no page is wider than the window or shows a hole, %s in %i by %i', async (lang, columns, rows, seed) => {
  let left = 300
  for (let round = 0; left > 0; round++) {
    const source = randomKeys(seed * 1000 + round),
      window = new Window([], columns, rows)
    window.key = (limit) =>
      Promise.resolve(limit !== undefined ? null : left-- > 0 ? (source.next().value as Key) : 'stop')
    await home(window, fakeWorld({ lang }))
    for (const page of window.pages)
      for (const line of page) {
        expect(cells(line)).toBeLessThan(columns)
        expect(line).not.toMatch(/undefined|null|NaN|\[object/)
      }
  }
})

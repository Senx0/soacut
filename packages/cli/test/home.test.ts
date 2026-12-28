import { emptyTables, OWNER, READY_KEYS, readyTables, tablesOf, type Tables } from '@soacut/core'
import { save } from '@soacut/core/formats'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { files, randoms } from '../../core/test/sample.ts'
import { companiesIn, inside, keep, stamp } from '../src/computer.ts'
import { createFolder } from '../src/folder.ts'
import { visual } from '../src/home/arabic.ts'
import { home, type World } from '../src/home/home.ts'
import { cells, type Depth } from '../src/home/look.ts'
import type { Settings } from '../src/home/settings.ts'
import type { Key, Screen } from '../src/home/terminal.ts'
import { locate, readSource, statOf, type Source } from '../src/source.ts'
const plain = (line: string) => line.replace(/\x1b\[[0-9;]*[mK]/g, '')
/** A key, or something the user does outside this window before pressing the next one, such as saving a file. */
type Step = Key | (() => void)
/** A window without a terminal: it presses the given keys and keeps every page it is asked to draw. */
class Window implements Screen {
  readonly depth: Depth = 1
  readonly turns: boolean | null = false
  readonly letters = 'signs'
  readonly pages: string[][] = []
  private readonly steps: Step[]
  private head: string[] = []
  private look: (() => string) | null = null
  private seen = ''
  constructor(
    steps: Step[],
    public columns = 80,
    public rows = 24,
  ) {
    this.steps = [...steps]
  }
  show(head: string[], tail: string[]) {
    this.head = head
    this.update(tail)
  }
  update(tail: string[]) {
    this.pages.push([...this.head, ...tail].map((x) => plain(x).trimEnd()))
  }
  over() {}
  watch(look: (() => string) | null) {
    this.look = look
    this.seen = look?.() ?? ''
  }
  key(limit?: number): Promise<Key | null> {
    if (limit !== undefined) return Promise.resolve(null)
    const now = this.look?.() ?? ''
    if (now !== this.seen) {
      this.seen = now
      return Promise.resolve('changed')
    }
    const step = this.steps.shift() ?? 'stop'
    if (typeof step !== 'function') return Promise.resolve(step)
    step()
    return this.key()
  }
  /** The last page drawn. The keys end with a stop, so this is the page the keys led to. */
  get page(): string {
    return this.pages.at(-1)!.join('\n')
  }
}
interface Fake extends World {
  log: string[]
  /** A real folder on this computer that plays the part of the desktop. */
  desktop: string
}
function fakeWorld(settings: Settings = { lang: 'en' }, over: Partial<World> = {}): Fake {
  const log: string[] = [],
    desktop = join(mkdtempSync(join(tmpdir(), 'soacut-')), 'desktop')
  mkdirSync(desktop)
  return {
    log,
    desktop,
    settings,
    save: (s) => void log.push(`saved ${JSON.stringify(s)}`),
    example: files,
    read: readSource,
    locate: (typed) => {
      const source = locate(typed)
      return { source, there: source.every(statOf) }
    },
    newest: () => {
      const files = inside(desktop)!.files.map((x) => ({ ...x, place: 'desktop' as const })),
        found = companiesIn(files)
      return { companies: found.length > 0, files: found.length ? found : files }
    },
    places: () => [{ place: 'desktop', path: desktop }],
    inside,
    companiesIn,
    shown: basename,
    keep: (name, bytes) => keep(desktop, name, bytes),
    launch: (path) => void log.push(`opened ${basename(path)}`),
    stamp,
    serve: (source) => {
      log.push(`served ${source ? source.map((x) => basename(x)).join() : 'the example'}`)
      return Promise.resolve({ url: 'http://localhost:4173', close: () => void log.push('closed') })
    },
    ...over,
  }
}
/** Presses the keys and gives back the page they lead to. */
async function press(steps: Step[], world: World = fakeWorld(), source?: Source) {
  const window = new Window(steps)
  await home(window, world, source)
  return window.page
}
const down = (n: number): Key[] => Array<Key>(n).fill('down')
const type = (text: string): Key[] => [...text].map((c) => ({ text: c }))
/** From the first page to the result of the fictional company, and to the tools behind it. */
const example: Key[] = ['down', 'enter'],
  tools: Key[] = [...example, ...down(7), 'enter']

describe('the first page', () => {
  it.each(['en', 'ar'] as const)(
    'says what the tool is and how to use it, inside the common window, %s',
    async (lang) => {
      const window = new Window([])
      await home(window, fakeWorld({ lang }))
      expect(window.pages[0]!.length).toBeLessThanOrEqual(24)
      expect(window.page).toContain('█████████')
      expect(window.page.split('\n').find((line) => line.includes(OWNER.linkedin))).toContain(OWNER.name)
      if (lang === 'ar') return
      expect(window.page).toMatch(/1\. Fill in .*\n +2\. Give it to SOACUT.*\n +3\. See if a path/)
      expect(window.page).toContain('► Test your company')
    },
  )
  it('explains the idea, the three results, the keys, and the words', async () => {
    const how = await press([...down(2), 'enter'])
    expect(how).toContain('Picture your company as a building')
    expect(how).toMatch(/OPEN +An attacker has a path[\s\S]*UNPROVEN[\s\S]*CLOSED/)
    expect(how).toMatch(/Enter +open the green choice/)
    expect(await press([...down(2), 'enter', 'enter'])).toContain('Statement of Applicability')
  })
  it('Esc goes one step back, Q leaves, and Ctrl+C leaves even where letters are typed', async () => {
    expect(await press([...example, 'enter', 'back'])).toContain('Pick a target to see')
    expect(await press([...example, 'back', 'back', 'back'])).toContain('► See an example') // the choice it came from
    const window = new Window([{ text: 'q' }, 'enter', 'enter'])
    await home(window, fakeWorld())
    expect(window.pages).toHaveLength(1)
    expect(await press([...tools, 'enter', { text: 'q' }])).toContain('> q')
  })
  it('the first run asks for the language and remembers it', async () => {
    const world = fakeWorld({})
    const page = await press(['down', 'enter'], world)
    expect(world.log[0]).toBe('saved {"lang":"ar","hold":false}')
    expect(page).toContain(visual('اختبر شركتك', true))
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

describe('a result', () => {
  it('target, path, fix, and what to write: five times Enter', async () => {
    const result = await press(example)
    expect(result).toContain('On paper, 100% of controls are in place. The path is open to 2 targets.')
    expect(result).toMatch(/► {2}OPEN {7}Code repository +Takes one change to close/)
    expect(result.split('\n').length).toBeLessThanOrEqual(24)
    const path = await press([...example, 'down', 'enter'])
    expect(path).toContain('OPEN   Payroll system')
    expect(path).toMatch(/█████ {2}█ {3}A\.8\.5 Secure authentication +√ Implemented/)
    expect(path).toContain('Contractor VPN is excepted by EX-01 until 2027-03-31')
    const fixes = await press([...example, 'down', 'enter', 'enter'])
    expect(fixes).toContain('► Apply A.8.5 to Contractor VPN and close EX-01')
    const effect = await press([...example, 'down', 'enter', 'enter', 'enter'])
    expect(effect).toMatch(/Payroll system +OPEN {2}→ {2}CLOSED/)
    const write = await press([...example, 'down', 'enter', 'enter', 'enter', 'enter'])
    expect(write).toMatch(/1\. The table “Exceptions”, EX-01\n +Closed on +2027-01-15/)
    expect(write).toMatch(/2\. The table “Evidence”, a new row\n +Control it proves +A\.8\.5 Secure authentication/)
  })
  it('a closed target shows the wall that holds, and the five questions behind it', async () => {
    const closed = await press([...example, ...down(3), 'enter'])
    expect(closed).toContain('CLOSED   Backups')
    expect(closed).toContain('Its weakest path is held by one control.')
    const questions = await press([...example, ...down(3), 'enter', 'enter', ...down(2), 'enter'])
    expect(questions).toContain('3. Is it free of open exceptions, or properly compensated?')
    expect(questions).toContain('Substitute control')
  })
  it('closing every target, and the records that need attention', async () => {
    expect(await press([...example, ...down(4), 'enter'])).toContain('It takes 2 changes together')
    const follow = await press([...example, ...down(5), 'enter'])
    expect(follow).toContain('R-02 Payroll tampering')
    expect(follow).toContain('EX-06 (A.8.24) ran out on 2026-12-31 and was never closed')
  })
  it('a time to measure comes with the most it may be, for each control its own', async () => {
    // The third way to close every target: a control to apply, then a response to speed up.
    const page = await press([...example, ...down(4), 'enter', ...down(2), 'enter', 'enter'])
    expect(page).toMatch(/Measured response[^\n]* +The time you measured, 60 at most/)
  })
  it('the report is a Word file on the desktop, and a second one does not touch the first', async () => {
    const world = fakeWorld(),
      report: Key[] = [...example, ...down(6), 'enter']
    expect(await press([...report, 'enter'], world)).toContain('soacut-report-2027-01-15.docx')
    expect(world.log).toEqual(['opened soacut-report-2027-01-15.docx'])
    expect(await press(report, world)).toContain('soacut-report-2027-01-15-2.docx')
    expect(readdirSync(world.desktop)).toHaveLength(2)
  })
  it('says so when the computer does not let it write', async () => {
    const world = fakeWorld(undefined, {
      keep: () => {
        throw new Error('EACCES: permission denied')
      },
    })
    expect(await press([...example, ...down(6), 'enter'], world)).toContain('could not be saved: EACCES')
  })
  it('an exception: the example opens a path, its substitute keeps it closed, and the record is ready', async () => {
    const start: Key[] = [...tools, 'enter', 'enter', 'enter']
    const verdict = await press(start)
    expect(verdict).toContain('Exception for A.8.16 Monitoring on Backups')
    expect(verdict).toContain('This exception opens the path to Backups.')
    const safe = await press([...start, 'enter'])
    expect(safe).toContain('Exception for A.8.16 Monitoring on Backups, with A.8.2 Privileged access')
    expect(safe).toContain('This exception opens no path to any target.')
    const record = await press([...start, 'enter', 'down', 'enter'])
    expect(record).toMatch(/Excepted control +A\.8\.16 Monitoring/)
    expect(record).toMatch(/Substitute controls +A\.8\.2/)
    expect(await press([...start, 'down', 'enter'])).toContain('A.8.16 does not hold')
  })
  it('typing narrows a long list, and says when nothing is left', async () => {
    const list: Key[] = [...tools, 'enter'],
      found = await press([...list, ...type('segreg')])
    expect(found).toContain('► A.8.22 Network segregation')
    expect(found).not.toContain('A.8.5')
    expect(await press([...list, ...type('zzz')])).toContain('Nothing matches')
    expect(await press([...list, ...type('zzz'), 'back'])).toContain('A.8.16 Monitoring')
  })
  it('dates, and the website, which stops when its page closes', async () => {
    expect(await press([...tools, 'down', 'enter'])).toContain(
      '2027-05-01  evidence EV-12 expired, exception EX-04 ran out',
    )
    const world = fakeWorld()
    expect(await press([...tools, ...down(2), 'enter'], world)).toContain('http://localhost:4173')
    expect(world.log).toEqual(['served the example', 'closed'])
  })
})

describe('your own company', () => {
  const put = (world: Fake, name: string, tables: Tables) => {
    const path = join(world.desktop, name)
    writeFileSync(path, save(tables, 'xlsx', 'x', 'en', 'terminal').bytes)
    return path
  }
  const own: Key[] = ['enter', 'enter'], // Test your company, yes I have a file
    none: Key[] = ['enter', 'down', 'enter'] // Test your company, no give me one

  it('a file on the desktop is the first choice, opens with one Enter, and is remembered', async () => {
    const world = fakeWorld()
    put(world, 'my clinic.xlsx', readyTables('clinic', 'en'))
    writeFileSync(
      join(world.desktop, 'letter.docx'),
      save({ ...emptyTables('en') }, 'csv', 'x', 'en', 'terminal').bytes,
    )
    utimesSync(join(world.desktop, 'my clinic.xlsx'), 1e9, 1e9) // the letter is newer, but holds no company
    const find = await press(own, world)
    expect(find).toMatch(/Files with the records of a company\n +► my clinic\.xlsx +Desktop, 2001-09-09/)
    expect(find).not.toContain('letter')
    expect(await press([...own, 'enter'], world)).toMatch(/From: my clinic\.xlsx[\s\S]*OPEN/)
    expect(world.log[0]).toMatch(/^saved \{"lang":"en","open":\[".*my clinic\.xlsx"\]\}$/)
    // Back on the first page, that company is the first choice.
    expect(await press([...own, 'enter', 'back'], world)).toMatch(/► Open your company +Your clinic: 2 open/)
  })
  it('a folder is read as a whole, also from the folder above it', async () => {
    const world = fakeWorld()
    mkdirSync(join(world.desktop, 'work'))
    renameSync(put(world, 'a.xlsx', readyTables('shop', 'en')), join(world.desktop, 'work/a.xlsx'))
    // Desktop, then the folder in it, then "Read this whole folder"
    const steps: Key[] = [...own, 'enter']
    expect(await press(steps, world)).toMatch(/Folders\n +work/)
    expect(await press([...steps, 'down', 'enter', 'up', 'enter'], world)).toContain('From: a.xlsx')
    expect(await press([...steps, 'enter'], world)).toContain('From: a.xlsx')
  })
  it('a file dragged into the window opens from any page, and a word that is not a path does nothing', async () => {
    const world = fakeWorld(),
      path = put(world, 'my shop.xlsx', readyTables('shop', 'en'))
    for (const before of [[], example, [...down(2), 'enter'], [...tools, 'enter'], own] as Key[][]) {
      expect(await press([...before, { text: `"${path}"` }], world)).toContain('From: my shop.xlsx')
      world.settings = { lang: 'en' }
    }
    expect(await press([{ text: '/nowhere/at/all.xlsx' }], world)).toContain('Test your company')
    expect(await press([{ text: 'hello there' }], world)).toContain('Test your company')
  })
  it('a typed path that leads nowhere is said, and can be corrected', async () => {
    const world = fakeWorld(),
      typed: Step[] = [...own, ...down(1), 'enter', ...type(join(world.desktop, 'nope.xlsx')), 'enter']
    expect(await press(typed, world)).toContain('There is nothing here:')
    put(world, 'yes.xlsx', readyTables('shop', 'en'))
    const steps: Step[] = [...own, ...down(2), 'enter', ...type(join(world.desktop, 'yes.xlsx')), 'enter']
    expect(await press(steps, world)).toContain('From: yes.xlsx')
  })
  it('mistakes are listed with their table and row, and the result appears once the file is saved without them', async () => {
    const world = fakeWorld(),
      good = readyTables('clinic', 'en'),
      bad = { ...good, connections: good.connections.map((r, i) => (i ? r : { ...r, to: 'the vault' })) },
      path = put(world, 'clinic.xlsx', bad)
    const page = await press([], world, [path])
    expect(page).toContain('One thing to fix in your file, then the result appears')
    expect(page).toMatch(/1\. Connections, row \d+/)
    expect(page).toContain('► Open the file      clinic.xlsx')
    const fixed = await press(['enter', () => void put(world, 'clinic.xlsx', good)], world, [path])
    expect(world.log).toContain('opened clinic.xlsx')
    expect(fixed).toContain('Pick a target to see')
  })
  it('a ready file lands on the desktop, and its result appears once it is saved', async () => {
    const world = fakeWorld()
    const made = await press([...none, 'enter'], world)
    expect(made).toContain('The file is ready')
    expect(made).toContain('► Open the file now')
    const file = join(world.desktop, `soacut-${READY_KEYS[0]}.xlsx`)
    expect(existsSync(file)).toBe(true)
    rmSync(file)
    // A person needs seconds to save. The clock of a Linux disk stands still for some milliseconds, so the time is set.
    const saveIt = () => {
      const later = Date.now() / 1000 + 5
      writeFileSync(file, readFileSync(file))
      utimesSync(file, later, later)
    }
    const saved = await press([...none, 'enter', 'enter', saveIt], world)
    expect(world.log).toContain(`opened ${basename(file)}`)
    expect(saved).toContain('Pick a target to see')
    expect(saved).toContain('Mark the ones you have in “Controls”') // nothing is claimed for the user
    // The empty template is a list of what to write first, not a result.
    const blank = await press([...none, ...down(READY_KEYS.length), 'enter', 'down', 'enter'], world)
    expect(blank).toMatch(/things to fix in your file, then the result appears/)
  })
  it('the written changes really close the path: from the page that says them, through the file, to the result', async () => {
    const world = fakeWorld(),
      tables = tablesOf(files()),
      path = put(world, 'baydar.xlsx', tables)
    const closed: Tables = {
      ...tables,
      exceptions: tables.exceptions.map((r) => (r['id'] === 'EX-01' ? { ...r, closed_on: '2027-01-15' } : r)),
      evidence: [
        ...tables.evidence,
        {
          id: 'EV-90',
          control: 'A.8.5',
          assets: 'vpn-contractors',
          type: 'report',
          result: 'pass',
          collected_on: '2027-01-15',
          valid_until: '2028-01-15',
          location: 'folder',
        },
      ],
    }
    const steps: Key[] = ['down', 'enter', 'enter', 'enter', 'enter'],
      write = await press(steps, world, [path])
    expect(write).toMatch(/1\. Exceptions, row \d+, EX-01\n +Closed on +2027-01-15/)
    const after = await press([...steps, () => void put(world, 'baydar.xlsx', closed)], world, [path])
    expect(after).toMatch(/CLOSED +Payroll system/)
  })
  it('the seven files say what to write as lines of YAML', async () => {
    const world = fakeWorld(),
      folder = join(world.desktop, 'isms')
    createFolder(folder, 'en')
    const steps: Key[] = ['enter', 'enter', 'enter', 'enter'],
      page = await press(steps, world, [folder])
    expect(page).toMatch(/1\. [\w.]+\.yaml/)
    expect(page).toMatch(/- id: EV-\d+\n {4}control: A\.\d/)
  })
  it('two companies in one folder are offered one by one, and mean nothing together', async () => {
    const world = fakeWorld()
    put(world, 'one.xlsx', readyTables('shop', 'en'))
    put(world, 'two.xlsx', readyTables('clinic', 'en'))
    const page = await press([], world, [world.desktop])
    expect(page).toContain('There is more than one company here')
    expect(page).toMatch(/one\.xlsx[\s\S]*two\.xlsx/)
    expect(await press(['down', 'enter'], world, [world.desktop])).toContain('From: two.xlsx')
  })
  it('what cannot be read is said in one sentence, with a way on', async () => {
    const world = fakeWorld(),
      file = (name: string, text: string) => {
        writeFileSync(join(world.desktop, name), text)
        return join(world.desktop, name)
      }
    expect(await press([], world, [file('letter.pdf', '%PDF')])).toContain('This format cannot be read: letter.pdf')
    expect(await press([], world, [file('list.csv', 'a,b\n1,2')])).toContain('does not have the tables of the records')
    expect(await press([], world, [file('x.xlsx', 'not a workbook')])).toContain('is damaged or incomplete: x.xlsx')
    expect(await press([], world, [join(world.desktop, 'gone.xlsx')])).toContain('There is nothing here: gone.xlsx')
    const again = await press(['enter'], world, [file('empty.xlsx', '')])
    expect(again).toContain('The file is empty: empty.xlsx')
    expect(again).toContain('► Try again')
  })
  it('a file that was looked at while it was being saved is read again by itself', async () => {
    const world = fakeWorld(),
      path = put(world, 'shop.xlsx', readyTables('shop', 'en')),
      whole = readFileSync(path),
      half = () => writeFileSync(path, whole.subarray(0, 3000)),
      all = () => writeFileSync(path, whole)
    expect(await press([half], world, [path])).toContain('is damaged or incomplete: shop.xlsx')
    expect(await press([all], world, [path])).toContain('Pick a target to see')
    expect(await press([() => rmSync(path), all], world, [path])).toContain('Pick a target to see')
  })
  it('a file that goes away does not stop the tool', async () => {
    const world = fakeWorld(),
      path = put(world, 'shop.xlsx', readyTables('shop', 'en'))
    expect(await press([() => rmSync(path)], world, [path])).toContain('There is nothing here: shop.xlsx')
    world.settings = { lang: 'en', open: [path] }
    expect(await press([], world)).toContain('shop.xlsx: its file is no longer there')
  })
  it('the website opens on the same company', async () => {
    const world = fakeWorld(),
      path = put(world, 'shop.xlsx', readyTables('shop', 'en')),
      steps: Step[] = ['last', 'up', 'enter', ...down(2), 'enter']
    expect(await press(steps, world, [path])).toContain('The website is running')
    expect(world.log).toContain('served shop.xlsx')
  })
})

/** Presses keys at random, always the same ones, so a failure can be repeated. */
function* randomKeys(seed: number, texts: string[]): Generator<Key> {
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
    ...texts.map((text) => ({ text })),
  ]
  for (const next = randoms(seed); ;) yield keys[Math.floor(next() * keys.length)]!
}
it.each([
  ['en', 80, 24, 1],
  ['ar', 80, 24, 2],
  ['en', 40, 16, 3],
  ['ar', 120, 40, 4],
] as const)('no page is wider than the window or shows a hole, %s in %i by %i', async (lang, columns, rows, seed) => {
  const world = fakeWorld({ lang }),
    put = (name: string, bytes: Uint8Array | string) => writeFileSync(join(world.desktop, name), bytes),
    xlsx = (tables: Tables) => save(tables, 'xlsx', 'x', lang, 'terminal').bytes
  put('shop.xlsx', xlsx(readyTables('shop', lang)))
  put('empty.xlsx', xlsx(emptyTables(lang)))
  put('other.csv', 'a,b\n1,2')
  mkdirSync(join(world.desktop, 'inside'))
  let left = 300
  const pages = new Set<string>()
  for (let round = 0; left > 0; round++) {
    const source = randomKeys(seed * 1000 + round, [join(world.desktop, 'shop.xlsx')]),
      window = new Window([], columns, rows)
    window.key = (limit) =>
      Promise.resolve(limit !== undefined ? null : left-- > 0 ? (source.next().value as Key) : 'stop')
    await home(window, world)
    for (const page of window.pages) {
      pages.add(page.slice(0, 4).join())
      for (const line of page) {
        expect(cells(line)).toBeLessThan(columns)
        expect(line).not.toMatch(/undefined|null|NaN|\[object/)
      }
    }
  }
  expect(pages.size).toBeGreaterThan(8) // it went to many different pages
})

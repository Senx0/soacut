import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFolder } from '../src/folder.ts'
import { layout, shape, stretches, visual } from '../src/home/arabic.ts'
import { banner, bannerSize } from '../src/home/banner.ts'
import { cells, column, fit, Paper, wrap } from '../src/home/look.ts'
import { lettersFor, readKeys, Terminal, turnsArabic, type Key } from '../src/home/terminal.ts'
import { realWorld } from '../src/home/world.ts'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)),
  TOOL = join(ROOT, 'packages/cli/dist/soacut.mjs'),
  SITE = join(ROOT, 'packages/cli/dist/web')
const plain = (line: string) => line.replace(/\x1b\[[0-9;]*[mK]/g, '')

describe('Arabic in a terminal', () => {
  it('letters join, and lam with alef is one letter', () => {
    expect(shape('بيت')).toBe('ﺑﻴﺖ')
    expect(shape('دار')).toBe('ﺩﺍﺭ')
    expect(shape('لا بلا')).toBe('ﻻ ﺑﻼ')
    expect(shape('مطبّقاً')).toBe('ﻣﻄﺒﻘﺎ')
    expect(shape('الـSoA')).toBe('ﺍﻟـSoA')
    expect([cells('مطبّق'), cells('لا'), cells('A.8.5')]).toEqual([4, 1, 5])
  })
  // Read from right to left, the way the eye does. n() gives back the plain letters.
  const n = (text: string) => text.normalize('NFKC')
  it('codes, dates, percentages, and names keep their own direction', () => {
    expect(n(visual('حتى 2027-03-31 بـ EX-01', true))).toBe(n('EX-01 ـﺑ 2027-03-31 ﻰﺘﺣ'))
    expect(visual('يقول 100%', true)).toMatch(/^100% /)
    expect(visual('إلى Finance Manager اليوم', true)).toContain('Finance Manager')
    expect(visual('مكانه: \u2066~/My files/isms\u2069', true)).toMatch(/^~\/My files\/isms :/)
    expect(visual('  Baydar Retail (fictional) ', true)).toBe(' Baydar Retail (fictional)  ')
    // A number or a bracket after a Latin word belongs to it, and a number in Arabic digits is never turned around.
    expect(visual('سجلات الـISO 27001 مفتوحة', true)).toContain(' ISO 27001')
    expect(visual('EX-06 (A.8.24) انتهت مدته', true)).toMatch(/ EX-06 \(A\.8\.24\)$/)
    expect(visual('بقي ٢٥ يوماً', true)).toContain(' ٢٥ ')
  })
  it('a folder path keeps its order, also with an Arabic name in it, and on the next line', () => {
    expect(visual('مكانه: \u2066~/شركتي/isms\u2069', true)).toMatch(/^~\/ﻲﺘﻛﺮﺷ\/isms :/)
    expect(wrap('الأمر: \u2066soacut check شركتي/isms\u2069', 20)).toEqual([
      'الأمر: \u2066soacut check\u2069',
      '\u2066شركتي/isms\u2069',
    ])
  })
  it('brackets turn around with their words, and English around them stays', () => {
    expect(visual('شركة (وهمية)', true)).toMatch(/^\(.*\) /)
    expect(visual('See «بيدر» now.', false)).toMatch(/^See «.*» now\.$/)
    expect(visual('Plain (English) text', false)).toBe('Plain (English) text')
  })
  it('for terminals inside other programs, no two joined letters share a colour, or they would be turned around', () => {
    const line = (letters?: 'apart') => new Paper(20, 24, true, false, letters).line(['دار (A)']),
      blue = (text: string) => [...text.matchAll(/38;2;255;255;(\d+)/g)].map((m) => m[1])
    expect(blue(line('apart'))).toEqual(['255', '254', '255', '254'])
    expect(blue(line())).toEqual(['255'])
    expect(plain(line('apart'))).toBe(plain(line()))
  })
  it('for terminals that turn Arabic around, words stay as they are read', () => {
    const runs = layout('مستثنى حتى 2027-03-31', true)
    expect(runs.map((r) => r.text)).toEqual(['2027-03-31 ', 'ﻣﺴﺘﺜﻨﻰ ﺣﺘﻰ'])
    expect(runs.map((r) => r.arabic)).toEqual([false, true])
    expect(plain(new Paper(40, 24, true, true).line(['مستثنى حتى 2027-03-31']))).toContain('ﻣﺴﺘﺜﻨﻰ ﺣﺘﻰ')
  })
  it('for windows that join letters by themselves, only lam with alef is a sign, with the letters that join it', () => {
    const typed = (text: string) => visual(text, true, true)
    expect(typed('ملف عندك (اسحبه)')).toBe('(هبحسا) كدنع فلم')
    expect(typed('أولاً بلا 3 سجلات')).toBe('تﻼﺠﺳ 3 ﻼﺑ ﻻوأ')
    expect(typed('إصلاح السجلات')).toBe('تﻼجسلا حﻼصإ') // seen and sad would cover the letter before them
    expect(plain(new Paper(40, 24, true, false, 'typed').line(['ملف جاهز']))).toContain('زهاج فلم')
    // Words are painted one by one, but a sign needs a typed letter beside it.
    expect(stretches(typed('ملف جاهز  (بلا اسم)'))).toEqual(['(مسا ﻼﺑ)  ', 'زهاج ', 'فلم'])
    expect(stretches(typed('لا يصمد'))).toEqual(['دمصي ﻻ'])
    expect(stretches(typed('الصف 65، ثم 7'))).toEqual(['7 ', 'مث ،65 ', 'فصلا'])
    // When there is none, the word is drawn once more at its place, with a mark that nobody sees on the empty cell after it.
    const alone = new Paper(20, 1, true, false, 'typed').line(['هل؟', '  ', 'لا'])
    expect(alone).toBe('            ﻻ  ؟له  \x1b[K\x1b[13Gﻻ\u061C')
  })
  it('knows the terminals that say who they are', () => {
    expect(turnsArabic({ KONSOLE_VERSION: '230805' })).toBe(true)
    expect(turnsArabic({ VTE_VERSION: '7600' })).toBe(false)
    expect(turnsArabic({ TERM_PROGRAM: 'vscode' })).toBe(false)
    expect(turnsArabic({ VTE_VERSION: '7600', TMUX: '/tmp/x' })).toBeNull()
    // Of these, only the windows of Windows join letters by themselves.
    expect([lettersFor({}, 'win32'), lettersFor({ WT_SESSION: 'x' }, 'linux')]).toEqual(['typed', 'typed'])
    expect(lettersFor({ TERM_PROGRAM: 'vscode', WT_SESSION: 'x' }, 'win32')).toBe('apart') // an editor opened from there
    expect([lettersFor({ TERM_PROGRAM: 'mintty' }, 'win32'), lettersFor({}, 'linux')]).toEqual(['apart', 'signs'])
  })
})

describe('lines', () => {
  it('fit, column, and wrap keep to their room', () => {
    expect(fit('Payroll system', 8)).toBe('Payroll…')
    expect(column('A', 3)).toBe('A  ')
    expect(wrap('one two three', 7)).toEqual(['one two', 'three'])
  })
  it('a line fills the window except its last cell, from the right in Arabic', () => {
    expect(cells(plain(new Paper(80, 24).line(['Hello'])))).toBe(79)
    expect(plain(new Paper(80, 24, true).line(['Hello']))).toMatch(/ Hello {2}$/)
    expect(cells(plain(new Paper(30, 24).line(['x'.repeat(99)])))).toBe(29)
  })
  it('colours follow the terminal: all of them, 256, 16, or none', () => {
    const line = (depth: 1 | 4 | 8 | 24) => new Paper(40, depth).line([['x', { fg: 'path' }]])
    expect(line(24)).toContain('38;2;255;107;61')
    expect(line(8)).toContain('38;5;202')
    expect(line(4)).toContain('\x1b[91;40mx')
    expect(line(1)).not.toMatch(/\x1b\[[0-9;]*m/)
  })
})

describe('the wordmark', () => {
  it('reads SOACUT, with its shadow', () => {
    expect(banner('small', 56, 1).map((x) => plain(x).trimEnd())).toEqual([
      '',
      ' ▄█████▄  ▄█████▄  ▄█████▄  ▄█████▄  ██░  ██░ ███████░',
      ' ██▄▄▄▄░░ ██░░░██░ ██░░░██░ ██░░░▀▀░ ██░  ██░  ░███░░░',
      '  ▀▀▀▀██░ ██░  ██░ ███████░ ██░  ▄▄  ██░  ██░   ███░',
      ' ▀█████▀░ ▀█████▀░ ██░░░██░ ▀█████▀░ ▀█████▀░   ███░',
      '   ░░░░░    ░░░░░   ░░   ░░   ░░░░░    ░░░░░     ░░░',
      '',
    ])
  })
  it('every row is as wide as asked, in every size and colour depth', () => {
    for (const [size, width] of [
      ['big', 100],
      ['medium', 79],
      ['small', 60],
    ] as const)
      for (const depth of [1, 4, 8, 24] as const)
        for (const row of banner(size, width, depth, 20)) expect(cells(plain(row))).toBe(width)
  })
  it('leaves room for the menu', () => {
    expect([bannerSize(120, 30), bannerSize(80, 24), bannerSize(60, 24), bannerSize(40, 24)]).toEqual([
      'big',
      'medium',
      'small',
      null,
    ])
  })
})

it('keys: arrows in both ways terminals send them, several at once, and letters', () => {
  expect(readKeys('\x1b[A\x1bOB\r\x1b')).toEqual(['up', 'down', 'enter', 'back'])
  expect(readKeys('ab\x7f')).toEqual([{ text: 'ab' }, 'erase'])
  expect(readKeys('\x1b[1;5C\x1b[200~')).toEqual([])
  expect(readKeys('شبكة')).toEqual([{ text: 'شبكة' }])
  expect(readKeys('\x03')).toEqual(['stop'])
})

describe('a window', () => {
  /** The real window on a made-up keyboard and screen. What it draws is not looked at here. */
  function window() {
    const { stdin, stdout } = process
    if (!stdin.isTTY) stdin.setRawMode = () => stdin
    vi.spyOn(stdin, 'resume').mockReturnValue(stdin)
    vi.spyOn(stdin, 'pause').mockReturnValue(stdin)
    vi.spyOn(stdin, 'setEncoding').mockReturnValue(stdin)
    vi.spyOn(stdout, 'write').mockReturnValue(true)
    const screen = new Terminal()
    return { screen, send: (text: string) => stdin.emit('data', text) }
  }
  let open: ReturnType<typeof window> | undefined
  const start = () => (open = window())
  afterEach(() => {
    open?.screen.close()
    open = undefined
    vi.restoreAllMocks()
  })
  /** The keys that arrive, until nothing comes for a moment. */
  async function heard(screen: Terminal): Promise<Key[]> {
    const keys: Key[] = []
    for (let key = await screen.key(150); key; key = await screen.key(150)) keys.push(key)
    return keys
  }
  it('a path that is dragged in arrives as one text, however the terminal cuts it up', async () => {
    const { screen, send } = start()
    send('"C:\\My files')
    send('\\clinic.xlsx"')
    expect(await heard(screen)).toEqual([{ text: '"C:\\My files\\clinic.xlsx"' }])
    // A pasted line often ends with a line break. It is no answer to the page that comes next.
    send('/work/clinic.xlsx\r')
    expect(await heard(screen)).toEqual([{ text: '/work/clinic.xlsx' }])
    send('\r')
    send('a')
    send('\r')
    expect(await heard(screen)).toEqual(['enter', { text: 'a' }, 'enter'])
  })
  it('says once that a watched file changed, when the program that saves it is done', async () => {
    const { screen } = start()
    let now = 'a'
    screen.watch(() => now)
    now = 'b'
    expect(await screen.key(3000)).toBe('changed')
    expect(await screen.key(1000)).toBeNull()
    screen.watch(null)
    now = 'c'
    expect(await screen.key(1000)).toBeNull()
  })
})

describe('what the menu remembers and where it looks', () => {
  const start = process.cwd(),
    { APPDATA, XDG_CONFIG_HOME } = process.env
  let base: string
  beforeEach(() => {
    base = realpathSync(mkdtempSync(join(tmpdir(), 'soacut-')))
    process.env.APPDATA = process.env.XDG_CONFIG_HOME = join(base, 'settings')
    process.chdir(base)
  })
  afterEach(() => {
    process.chdir(start)
    for (const [name, value] of Object.entries({ APPDATA, XDG_CONFIG_HOME }))
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
  })
  it('the language and the company opened last', () => {
    expect(realWorld(SITE).settings).toEqual({})
    const settings = { lang: 'ar' as const, hold: true, open: [join(base, 'x.xlsx')] }
    realWorld(SITE).save(settings)
    expect(realWorld(SITE).settings).toEqual(settings)
    expect(realWorld(SITE, 'en').settings.lang).toBe('en')
  })
  it('a folder from an earlier version, and a file of settings that is broken', () => {
    const file = join(base, 'settings/soacut/settings.json')
    mkdirSync(join(base, 'settings/soacut'), { recursive: true })
    writeFileSync(file, '{ "lang": "en", "hold": false, "folder": "/work/isms" }')
    expect(realWorld(SITE).settings).toEqual({ lang: 'en', open: ['/work/isms'] })
    writeFileSync(file, '{ "lang": "fr", "open": [7] }')
    expect(realWorld(SITE).settings).toEqual({})
    writeFileSync(file, '{ "la')
    expect(realWorld(SITE).settings).toEqual({})
  })
  it('a company in the folder where the tool starts comes first', () => {
    realWorld(SITE).save({ lang: 'en', open: ['/work/other'] })
    createFolder(join(base, 'isms'), 'en')
    expect(realWorld(SITE).settings.open).toEqual([join(base, 'isms')])
    expect(realWorld(SITE).places().at(-1)).toEqual({ place: 'here', path: base })
  })
  it('paths are short where they can be, and whole where they lead out of this folder', () => {
    const world = realWorld(SITE)
    expect(world.shown(join(base, 'a/b.xlsx'))).toBe('a/b.xlsx')
    expect(world.shown(join(tmpdir(), 'b.xlsx'))).toBe(join(tmpdir(), 'b.xlsx'))
    writeFileSync(join(base, 'my file.xlsx'), 'x')
    expect(world.locate('"my file.xlsx"')).toEqual({ source: [join(base, 'my file.xlsx')], there: true })
    expect(world.locate('nope.xlsx')).toEqual({ source: [join(base, 'nope.xlsx')], there: false })
    expect(Object.keys(world.example())).toContain('org.yaml')
  })
})

// script(1) gives the tool a real terminal. It is part of every Linux, and works differently elsewhere.
it.runIf(process.platform === 'linux' && existsSync('/usr/bin/script'))(
  'in a real terminal',
  () => {
    const home = mkdtempSync(join(tmpdir(), 'soacut-')),
      { NO_COLOR: _none, FORCE_COLOR: _force, ...env } = process.env
    const run = spawnSync('script', ['-qec', `"${process.execPath}" "${TOOL}"`, '/dev/null'], {
      input: '\r\x1b[B\rq', // English, the example, quit
      encoding: 'utf8',
      env: { ...env, CI: '', TERM: 'xterm-256color', COLORTERM: 'truecolor', XDG_CONFIG_HOME: home },
      cwd: home,
      timeout: 20_000,
    })
    expect(run.status).toBe(0)
    const said = plain(run.stdout)
    expect(said).toContain('Choose your language')
    expect(said).toContain('Pick a target to see')
    expect(run.stdout).toContain('\x1b[?25l') // the cursor hides
    expect(run.stdout.lastIndexOf('\x1b[?25h')).toBeGreaterThan(run.stdout.lastIndexOf('\x1b[?25l')) // and comes back
  },
  30_000,
)

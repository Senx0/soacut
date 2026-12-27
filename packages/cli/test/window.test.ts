import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { layout, shape, visual } from '../src/home/arabic.ts'
import { banner, bannerSize } from '../src/home/banner.ts'
import { cells, column, fit, Paper, wrap } from '../src/home/look.ts'
import { readKeys, turnsArabic } from '../src/home/terminal.ts'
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
  it('for terminals that turn Arabic around, words stay as they are read', () => {
    const runs = layout('مستثنى حتى 2027-03-31', true)
    expect(runs.map((r) => r.text)).toEqual(['2027-03-31 ', 'ﻣﺴﺘﺜﻨﻰ ﺣﺘﻰ'])
    expect(runs.map((r) => r.arabic)).toEqual([false, true])
    expect(plain(new Paper(40, 24, true, true).line(['مستثنى حتى 2027-03-31']))).toContain('ﻣﺴﺘﺜﻨﻰ ﺣﺘﻰ')
  })
  it('knows the terminals that say who they are', () => {
    expect(turnsArabic({ KONSOLE_VERSION: '230805' })).toBe(true)
    expect(turnsArabic({ VTE_VERSION: '7600' })).toBe(false)
    expect(turnsArabic({ TERM_PROGRAM: 'vscode' })).toBe(false)
    expect(turnsArabic({ VTE_VERSION: '7600', TMUX: '/tmp/x' })).toBeNull()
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

describe('folders', () => {
  const start = process.cwd()
  afterEach(() => process.chdir(start))
  it('finds companies near here, names a new one, and reads a path the way it is typed or dragged in', () => {
    const base = realpathSync(mkdtempSync(join(tmpdir(), 'soacut-')))
    process.chdir(base)
    const world = realWorld(SITE)
    expect(world.vacant()).toBe(join(base, 'isms'))
    world.create(world.vacant(), 'en')
    expect(world.vacant()).toBe(join(base, 'isms-2'))
    mkdirSync(join(base, 'other company'))
    writeFileSync(join(base, 'other company', 'org.yaml'), 'name: X')
    expect(world.nearby()).toEqual([join(base, 'isms'), join(base, 'other company')])
    expect(world.shown(join(base, 'isms'))).toBe('isms')
    expect(world.locate(` '${join(base, 'other company')}' `)).toBe(join(base, 'other company'))
    expect(world.locate('other company/org.yaml')).toBe(join(base, 'other company'))
    expect(world.locate('~/isms')).toBe(join(homedir(), 'isms'))
    if (process.platform !== 'win32') expect(world.locate('other\\ company ')).toBe(join(base, 'other company'))
    expect([world.check(join(base, 'isms')), world.check(base), world.check('/nowhere')]).toEqual([
      'ready',
      'empty',
      'missing',
    ])
    expect(Object.keys(world.read(null))).toContain('org.yaml')
    expect(realWorld(SITE).settings.folder).toBe(join(base, 'isms')) // the company in this folder comes first
  })
})

// script(1) gives the tool a real terminal. It is part of every Linux, and works differently elsewhere.
it.runIf(process.platform === 'linux' && existsSync('/usr/bin/script'))(
  'in a real terminal',
  () => {
    const home = mkdtempSync(join(tmpdir(), 'soacut-')),
      { NO_COLOR: _none, FORCE_COLOR: _force, ...env } = process.env
    const run = spawnSync('script', ['-qec', `"${process.execPath}" "${TOOL}"`, '/dev/null'], {
      input: '\r\rq', // English, the result, quit
      encoding: 'utf8',
      env: { ...env, CI: '', TERM: 'xterm-256color', COLORTERM: 'truecolor', XDG_CONFIG_HOME: home },
      cwd: home,
      timeout: 20_000,
    })
    expect(run.status).toBe(0)
    const said = plain(run.stdout)
    expect(said).toContain('Choose your language')
    expect(said).toContain('Pick a target to see its path')
    expect(run.stdout).toContain('\x1b[?25l') // the cursor hides
    expect(run.stdout.lastIndexOf('\x1b[?25h')).toBeGreaterThan(run.stdout.lastIndexOf('\x1b[?25l')) // and comes back
  },
  30_000,
)

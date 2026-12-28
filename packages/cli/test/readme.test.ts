import { CATALOG, FILES, GLOSSARY, OWNER, SHAPE } from '@soacut/core'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { PAGES } from '../../web/src/route.ts'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)),
  read = (file: string) => readFileSync(join(ROOT, file), 'utf8').replaceAll('\r\n', '\n'),
  README = read('README.md')
/** The code blocks of one kind, in order. */
const blocks = (kind: string) =>
  [...README.matchAll(new RegExp('```' + kind + '\\n([\\s\\S]*?)```', 'g'))].map((m) => m[1]!)
/** An empty place with the fictional company in it, like the project folder of a new user. */
const place = () => {
  const dir = mkdtempSync(join(tmpdir(), 'soacut-'))
  cpSync(join(ROOT, 'examples'), join(dir, 'examples'), { recursive: true })
  return dir
}
const { FORCE_COLOR: _color, GITHUB_STEP_SUMMARY: _summary, ...env } = process.env
/** Runs a line such as "soacut check examples/baydar" and returns what it prints. */
const run = (dir: string, line: string) =>
  spawnSync(process.execPath, [join(ROOT, 'packages/cli/dist/soacut.mjs'), ...line.trim().split(' ').slice(1)], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...env, NO_COLOR: '1' },
  }).stdout.replaceAll('\r\n', '\n')
/** What an example shows, as a pattern. A line with three dots stands for the lines that it leaves out. */
const pattern = (shown: string) =>
  new RegExp(
    '^' +
      shown
        .trimEnd()
        .split('\n')
        .map((line) => (line === '...' ? '(?:.*\\n)*?' : line.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&') + '\\n'))
        .join('') +
      '$',
  )

describe('the README', () => {
  it.each(blocks('console').map((block, i) => [block.split('\n')[0]!, i, block] as const))(
    'shows what really comes out: %s',
    (_name, _i, block) => {
      const dir = place()
      for (const example of block.split(/^\$ /m).slice(1)) {
        const [line, ...shown] = example.split('\n')
        expect(run(dir, line!)).toMatch(pattern(shown.join('\n')))
      }
    },
  )
  it('the two edits turn the target from open to unproven to closed', () => {
    const dir = place(),
      [control, evidence] = blocks('yaml')
    const status = () => /^(OPEN|UNPROVEN|CLOSED) /m.exec(run(dir, 'soacut check my-company --at 2027-01-15'))?.[1]
    const edit = (file: string, from: RegExp, to: string) => {
      const path = join(dir, 'my-company', file),
        text = readFileSync(path, 'utf8')
      expect(text).toMatch(from)
      writeFileSync(
        path,
        text.replace(from, () => to),
      )
    }
    run(dir, 'soacut init my-company')
    expect(status()).toBe('OPEN')
    edit('controls.yaml', /^- \{ id: A\.8\.5,.*\n/m, control!)
    expect(status()).toBe('UNPROVEN')
    edit('evidence.yaml', /^\[\]\n/m, evidence!)
    expect(status()).toBe('CLOSED')
  })
  it('names every command and every option of the help, and no others', () => {
    const help = run(ROOT, 'soacut --help'),
      options = (text: string) => [...new Set(text.match(/(?<![\w-])--[a-z][\w-]*/g))].sort()
    expect(options(README)).toEqual([...options(help), '--help', '--version'].sort())
    const commands = [...help.matchAll(/^ {2}([a-z]+) {2,}/gm)].map((m) => m[1])
    expect(commands).toHaveLength(8)
    for (const command of commands) expect(README).toMatch(new RegExp(`^\\| \`soacut ${command}[ \`]`, 'm'))
  })
  it.each(FILES)('lists every field of %s.yaml, and which ones are required', (key) => {
    const section = README.split(`**\`${key}.yaml\`**`)[1]!.split(/\n\*\*|<\/details>/)[0]!,
      rows = [...section.matchAll(/^\| (`.+?) \| (.+?) \| .*\|$/gm)]
    expect(
      Object.fromEntries(
        rows.flatMap(([, names, required]) => [...names!.matchAll(/\w+/g)].map(([name]) => [name, required === 'yes'])),
      ),
    ).toEqual(Object.fromEntries(Object.keys(SHAPE[key]).map((name) => [name.replace('?', ''), !name.endsWith('?')])))
    for (const values of Object.values(SHAPE[key]))
      if (typeof values !== 'string') for (const value of values) expect(section).toContain(`\`${value}\``)
  })
  it('explains the words as the tool does', () => {
    for (const [word, meaning] of GLOSSARY) expect(README).toContain(`| **${word.en}** | ${meaning.en} |`)
  })
  it('says whose project it is, as the tool and the licence do', () => {
    expect(read('LICENSE')).toContain(`Copyright (c) ${OWNER.since} ${OWNER.name}\n`)
    for (const file of ['README.md', 'README.ar.md'])
      expect(read(file)).toContain(`[${OWNER.name}](https://github.com/${OWNER.name}) ([LinkedIn](${OWNER.linkedin}))`)
  })
  it('shows the address of the website before the first chapter, and links to pages that it has', () => {
    const { repository } = JSON.parse(read('package.json')) as { repository: string },
      [owner, name] = repository.replace('github:', '').split('/'),
      site = `https://${owner!.toLowerCase()}.github.io/${name}`
    for (const file of ['README.md', 'README.ar.md']) {
      expect(read(file).split(/^## /m)[0]).toContain(`>${site}</a></h3>`)
      const pages = [...read(file).matchAll(/github\.io\/[^)"]*#\/([^)"]*)/g)].map((m) => m[1]!)
      expect(pages.length).toBeGreaterThan(2)
      expect(pages.filter((page) => !PAGES.some((x) => x === page))).toEqual([])
    }
  })
  it('counts the controls that can stop an attacker as the catalogue does', () => {
    const count = (guard: string | null) => CATALOG.filter((c) => c.guard === guard).length
    expect(README).toContain(
      `of the ${CATALOG.length} controls in Annex A, the list at the end of ISO/IEC 27001, ${count('block')} count as able to block, ${count('detect')} detect`,
    )
  })
  it.each(['README.md', 'README.ar.md', 'CONTRIBUTING.md', 'SECURITY.md'])(
    '%s: every link, picture, and npm command exists',
    (file) => {
      const text = read(file)
      const anchors = (of: string) =>
        [...read(of).matchAll(/^#+ (.+)$/gm)].map((m) =>
          m[1]!
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s_-]/gu, '')
            .replaceAll(' ', '-'),
        )
      const links = [...text.matchAll(/(?:\]\(|(?:href|src|srcset)=")([^)"\s]+)/g)].map((m) => m[1]!)
      expect(
        links.filter((link) => {
          if (/^https?:/.test(link)) return false
          const [path, anchor] = link.split('#')
          return !existsSync(join(ROOT, path || file)) || (anchor && !anchors(path || file).includes(anchor))
        }),
      ).toEqual([])
      const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
      expect(
        [...text.matchAll(/npm run (?:-s )?([\w-]+)/g)].map((m) => m[1]!).filter((name) => !scripts[name]),
      ).toEqual([])
    },
  )
})

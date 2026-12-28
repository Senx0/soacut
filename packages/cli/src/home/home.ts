import { basename, dirname } from 'node:path'
import {
  analyze,
  cellText,
  diff,
  editsFor,
  editYaml,
  emptyTables,
  exampleTrial,
  exceptionYaml,
  forecast,
  GLOSSARY,
  judgeException,
  markdownReport,
  messages,
  nextId,
  openExceptionOn,
  QUESTIONS,
  READY_KEYS,
  readyTables,
  readyWords,
  say,
  SHEETS,
  tablesOf,
  today,
  trialAssets,
  trialControls,
  type Analysis,
  type Control,
  type Fix,
  type FixPlan,
  type GuardResult,
  type Lang,
  type Messages,
  type ReadyKey,
  type Row as Cells,
  type SheetKey,
  type Status,
  type Tables,
  type TargetResult,
  type Trial,
} from '@soacut/core'
import { openFiles, placeOf, type Company as Opened, type Written } from '@soacut/core/company'
import { reportFile, save } from '@soacut/core/formats'
import type { Entry, Inside, Newest, Place } from '../computer.ts'
import type { Read, Source } from '../source.ts'
import { Asker, LEAVE } from './ask.ts'
import {
  badge,
  changeLine,
  drawBars,
  drawClaims,
  drawPath,
  nameWidth,
  signature,
  strip,
  type Option,
  type Row,
} from './draw.ts'
import { cells, column, fit, Paper, type Piece } from './look.ts'
import type { Settings } from './settings.ts'
import type { Screen } from './terminal.ts'
import { LANGUAGE } from './texts.ts'

/** Everything the menu needs from outside: files, folders, and the website. */
export interface World {
  settings: Settings
  save: (settings: Settings) => void
  /** The seven files of the fictional company. */
  example: () => Record<string, string>
  read: (source: Source, lang: Lang) => Read
  /** What was typed or dragged in, as full paths, and whether there is something at every one of them. */
  locate: (typed: string) => { source: Source; there: boolean }
  /** The files that the user most likely means, and the folders where people keep their files. */
  newest: () => Newest
  places: () => { place: Place | 'here'; path: string }[]
  inside: (folder: string) => Inside | null
  /** The ones of these files that hold a company. */
  companiesIn: (files: Entry[]) => Entry[]
  /** A short way to write a path. */
  shown: (path: string) => string
  /** Saves a new file where the user finds it, and gives back its full path. */
  keep: (name: string, bytes: Uint8Array) => string
  /** Opens a file or a folder with its own program. */
  launch: (path: string) => void
  /** Another text once one of these files has changed. */
  stamp: (paths: Source) => string
  /** Opens the website on a company. null is the fictional one. */
  serve: (source: Source | null, lang: Lang) => Promise<{ url: string; close: () => void }>
}

/** The company on screen, read and analysed again for every page, so a change in its file shows at once. */
interface Company extends Opened {
  /** null for the fictional company, which has no file on this computer. */
  source: Source | null
  from: string[]
  at: string
  now: Analysis
  t: Messages
}
/** The company on screen can no longer be read, because someone changed its file. */
class Stuck extends Error {}
/** Its file was saved while a page that said what to change was open, so the result is what comes next. */
class Changed extends Error {}
/** A file or a folder was dragged into the window, from whatever page it was on. */
class Dropped extends Error {
  constructor(readonly source: Source) {
    super()
  }
}
/** Warnings that say that something in the user's files is not part of the result. */
const NOT_READ = ['UNREAD_COLUMN', 'MISSING_TABLE', 'FILE_NOT_READ']
/** A path reads from the left in both languages. */
const ltr = (text: string): string => `\u2066${text}\u2069`

/** The screen that opens with `soacut` alone. One question on every page, answered with the arrow keys and Enter. */
export async function home(screen: Screen, world: World, source?: Source): Promise<void> {
  try {
    await new Home(screen, world).run(source)
  } catch (e) {
    if (e !== LEAVE) throw e
  }
}

class Home extends Asker {
  constructor(
    screen: Screen,
    private readonly world: World,
  ) {
    super(screen, world.settings)
  }

  async run(first?: Source): Promise<never> {
    let source = first,
      start = 0
    for (;;) {
      try {
        if (!this.settings.lang) await this.language()
        else if (source) {
          const given = source
          source = undefined
          start = 0
          await this.show(given)
        } else start = await this.first(start)
      } catch (e) {
        if (!(e instanceof Dropped)) throw e
        source = e.source
      }
    }
  }
  /** A path that arrives all at once is a file or a folder that was dragged into the window. */
  protected override dropped(text: string): void {
    if (!/^(& )?["']?(~?[\\/]|[a-z]:[\\/]|file:).{2}/i.test(text.trim())) return
    const { source, there } = this.world.locate(text)
    if (there) throw new Dropped(source)
  }

  // ---------- The company ----------

  private remember(source: Source): void {
    if (JSON.stringify(source) === JSON.stringify(this.settings.open)) return
    this.set({ ...this.settings, open: [...source] })
    this.world.save(this.settings)
  }
  private company(source: Source | null): Company {
    const read = source ? this.world.read(source, this.lang) : { ...openFiles(this.world.example()), from: [] }
    if (!read.ok) throw new Stuck()
    const at = read.model.org.as_of ?? today()
    return { ...read, source, at, now: analyze(read.model, { at }), t: messages(read.model, this.lang) }
  }
  /** Where a record is written, in the words of the file it came from. */
  private place = (from: string[], x: Written): string => placeOf(x, this.lang, from.length > 1)
  /** What to open for these records: the one file they are all in, or else the folder. */
  private fileOf(from: string[], records: (Written | undefined)[]): string {
    const [first, ...others] = new Set(records.map((r) => from.find((x) => basename(x) === basename(r?.file ?? ''))))
    return from.length === 1 ? from[0]! : first && !others.length ? first : dirname(from[0]!)
  }
  private openRow = (from: string[], file: string) => ({
    value: 'open' as const,
    label: from.includes(file) ? this.x.problems.open : this.x.problems.openFolder,
    note: basename(file),
  })
  /** Where the company on screen was read from, in one line. */
  private origin({ source, from }: Company): string {
    const { x, world } = this,
      [first = ''] = from
    if (!source) return x.result.example
    if (from.length > 1) return x.result.files(from.length, world.shown(dirname(first)))
    const path = world.shown(first)
    return x.result.from(cells(path) > 60 ? basename(first) : path)
  }
  /** The top of a page about a company: the bar, then a title. */
  private top(paper: Paper, c: Company, title = '', ...more: Piece[]): string[] {
    return [
      strip(paper, say(c.model.org.name, this.lang), this.x.asOf(c.at)),
      paper.line(),
      ...(more.length
        ? [paper.line([[title, { bold: true }], ...more])]
        : title
          ? paper.text(title, { bold: true })
          : []),
      ...(title ? [paper.line()] : []),
    ]
  }
  /** The top of a page that is not about a company. */
  private plain = (paper: Paper, title: string, about = ''): string[] => [
    paper.line(),
    ...paper.text(title, { bold: true }),
    paper.line(),
    ...(about ? [...paper.text(about, { fg: 'soft' }), paper.line()] : []),
  ]
  private numbered = (paper: Paper, steps: string[]): string[] =>
    steps.flatMap((s, i) => paper.text(s, {}, [`${i + 1}. `, { fg: 'holds', bold: true }]))

  // ---------- The first page, and how to use the tool ----------

  /** The user's own company in one line: its name and how it stands, or what is wrong with its file. */
  private mine(source: Source): string {
    const { x, world, lang } = this,
      read = world.read(source, lang)
    if (!read.ok) return `${fit(basename(source[0]!), 26)}: ${read.reason === 'missing' ? x.home.gone : x.home.toFix}`
    const { model } = read,
      { targets } = analyze(model, { at: model.org.as_of ?? today(), plans: false }),
      count = (status: Status) => targets.filter((r) => r.status === status).length
    return `${fit(say(model.org.name, lang), 26)}: ${x.home.counts(count('open'), count('unproven'), count('closed'))}`
  }
  /** Gives back which choice to mark when the user comes back to it. */
  private async first(start: number): Promise<number> {
    const { x } = this,
      { open } = this.settings
    const answer = await this.pick({
      top: true,
      shine: true,
      start,
      rows: [
        ...(open ? [{ value: 'mine' as const, label: x.home.mine, note: this.mine(open) }] : []),
        { value: 'own' as const, label: open ? x.home.testOther : x.home.test, note: x.home.testNote },
        { value: 'example' as const, label: x.home.example, note: x.home.exampleNote },
        { value: 'how' as const, label: x.home.how, note: x.home.howNote },
        { value: 'language' as const, label: x.home.language, note: x.home.languageNote },
        { value: 'quit' as const, label: x.home.quit },
      ],
      head: (paper) => {
        const pad = ' '.repeat(Math.max(0, Math.floor((paper.room - cells(x.tagline)) / 2)))
        return [
          ...this.wordmark(paper),
          ...(cells(x.tagline) <= paper.room ? [paper.line([pad, [x.tagline, { fg: 'soft' }]])] : []),
          ...signature(paper, this.lang),
          paper.line(),
          ...this.numbered(paper, x.home.steps),
          paper.line(),
        ]
      },
    })
    const { chosen } = this
    if (answer === 'mine') await this.show(open!)
    else if (answer === 'own') {
      if (await this.own()) return 0 // the first choice is that company now
    } else if (answer === 'example') await this.result(null)
    else if (answer === 'how') await this.how()
    else if (answer === 'language') await this.language()
    else throw LEAVE
    return chosen
  }
  /** The idea, what the three words of a result mean, and the keys. */
  private async how(): Promise<void> {
    const { x } = this,
      { how } = x,
      { t } = this.company(null)
    const answer = await this.pick({
      rows: [{ value: 'words', label: how.words, note: how.wordsNote }],
      head: (paper) => {
        const states = ['open', 'unproven', 'closed'] as const,
          width = Math.max(...states.map((k) => cells(t.status(k)))) + 4,
          key = (name: string, does: string): Piece[] => [
            [column(name, 7), { fg: 'holds', bold: true }],
            column(does, Math.floor(paper.room / 2) - 7),
          ]
        return [
          ...this.plain(paper, x.home.how),
          ...how.idea.flatMap((s) => paper.text(s)),
          paper.line(),
          ...paper.text(how.result, { fg: 'soft' }),
          ...states.map((k) => paper.line([badge(paper, t, k), ' '.repeat(width - cells(t.status(k)) - 2), how[k]])),
          paper.line(),
          ...paper.text(how.keys, { fg: 'soft' }),
          paper.line([...key('↑ ↓', how.key.move), ...key('Enter', how.key.choose)]),
          paper.line([...key('Esc', how.key.back), ...key('Q', how.key.quit)]),
          paper.line(),
          ...paper.text(how.private, { fg: 'soft' }),
          paper.line(),
        ]
      },
    })
    if (!answer) return
    await this.words()
    return this.how()
  }
  private async words(): Promise<void> {
    const { x, lang } = this,
      width = Math.max(...GLOSSARY.map(([word]) => cells(word[lang]))) + 3
    await this.pick({
      rows: [],
      head: (paper) => [
        ...this.plain(paper, x.how.words),
        ...GLOSSARY.flatMap(([word, meaning]) =>
          paper.text(meaning[lang], {}, [column(word[lang], width), { fg: 'holds', bold: true }]),
        ),
        paper.line(),
      ],
    })
  }

  // ---------- Giving it a company ----------

  /** From "do you have a file?" to a result. True when a company was opened on the way. */
  private async own(): Promise<boolean> {
    const { x } = this
    for (let start = 0; ;) {
      const answer = await this.pick({
        start,
        ask: x.own.ask,
        rows: [
          { value: 'yes', label: x.own.yes, note: x.own.yesNote },
          { value: 'no', label: x.own.no, note: x.own.noNote },
        ],
        head: (paper) => this.plain(paper, x.own.title, x.how.private),
      })
      if (!answer) return false
      start = this.chosen
      if (answer === 'no') {
        if (await this.make()) return true
        continue
      }
      const source = await this.find()
      if (source) {
        await this.show(source)
        return true
      }
    }
  }
  /** A company of the user: its result, or what stands in the way of one until that is gone. */
  private async show(first: Source): Promise<void> {
    let source: Source | undefined = first
    while (source) {
      const read: Read = this.world.read(source, this.lang)
      if (read.ok || read.reason === 'problems') this.remember(source)
      try {
        if (read.ok) return await this.result(source)
        source = await this.stuck(source, read)
      } catch (e) {
        if (!(e instanceof Stuck)) throw e
      }
    }
  }
  /** When a file was changed: today, yesterday, or on a date. */
  private when(changed: number): string {
    const day = (ms: number) => new Date(ms).toLocaleDateString('en-CA') // 2027-01-31, in the time of this computer
    if (!changed) return ''
    return day(changed) === day(Date.now())
      ? this.x.where.today
      : day(changed) === day(Date.now() - 86_400_000)
        ? this.x.where.yesterday
        : day(changed)
  }
  /** Where is it? The newest files, the usual folders, or a typed path. */
  private async find(): Promise<Source | undefined> {
    const { x, world } = this,
      comma = this.lang === 'ar' ? '، ' : ', '
    for (let start = 0; ;) {
      const { companies, files: newest } = world.newest()
      const answer = await this.pick<{ open: string } | { look: string } | 'type'>({
        start,
        rows: [
          ...(newest.length ? [{ heading: companies ? x.where.companies : x.where.newest }] : []),
          ...newest.map((f) => ({
            value: { open: f.path },
            label: fit(f.name, 40),
            note: [x.where.place[f.place], this.when(f.changed)].filter(Boolean).join(comma),
          })),
          ...(newest.length ? [{ heading: x.where.look }] : []),
          ...world.places().map(({ place, path }) => ({
            value: { look: path },
            label: x.where.place[place],
            ...(place === 'here' ? { note: fit(basename(path) || path, 30) } : {}),
          })),
          { value: 'type', label: x.where.type },
        ],
        head: (paper) => this.plain(paper, x.where.title, x.where.drag),
      })
      if (!answer) return undefined
      start = this.chosen
      const source =
        answer === 'type' ? await this.typedPath() : 'open' in answer ? [answer.open] : await this.browse(answer.look)
      if (source) return source
    }
  }
  private async typedPath(): Promise<Source | undefined> {
    const { x, world } = this
    for (let typed = '', note = ''; ;) {
      const text = await this.type(
        (paper) => [
          ...this.plain(paper, x.where.type),
          ...(note ? [...paper.text(note, { fg: 'doubt' }), paper.line()] : []),
        ],
        { ask: x.where.typeAsk, enter: x.where.typeKey, typed },
      )
      if (text === undefined) return undefined
      if (!text.trim()) continue
      const { source, there } = world.locate(text)
      if (there) return source
      typed = text
      note = x.cannot.missing(source.join(' '))
    }
  }
  /** Walks through folders. Going back takes the way the user came. */
  private async browse(first: string): Promise<Source | undefined> {
    const { x, world } = this,
      comma = this.lang === 'ar' ? '، ' : ', ',
      trail = [first]
    while (trail.length) {
      const folder = trail.at(-1)!,
        up = dirname(folder),
        usual = world.places().find((k) => k.place !== 'here' && k.path === folder),
        here = world.inside(folder),
        { files, folders } = here ?? { files: [], folders: [] },
        some = files.length + folders.length > 0,
        companies = new Set(world.companiesIn(files).map((f) => f.path))
      const answer = await this.pick<{ open: string } | { look: string }>({
        search: some,
        start: files.findIndex((f) => companies.has(f.path)) + 1, // or the whole folder
        rows: [
          ...(some ? [{ value: { open: folder }, label: x.where.whole, note: x.where.wholeNote }] : []),
          ...(files.length ? [{ heading: x.where.files }] : []),
          ...files.map((f) => ({
            value: { open: f.path },
            label: fit(f.name, 40),
            note: [this.when(f.changed), companies.has(f.path) ? x.where.holds : ''].filter(Boolean).join(comma),
          })),
          ...(folders.length ? [{ heading: x.where.folders }] : []),
          ...folders.map((f) => ({ value: { look: f.path }, label: fit(f.name, 46) })),
          ...(some ? [{ heading: '' }] : []),
          ...(up === folder ? [] : [{ value: { look: up }, label: x.where.up, note: fit(basename(up) || up, 24) }]),
        ],
        head: (paper) => [
          ...this.plain(paper, usual ? x.where.place[usual.place] : fit(basename(folder) || folder, paper.room)),
          ...(files.length ? [] : [...paper.text(here ? x.where.none : x.where.closed, { fg: 'doubt' }), paper.line()]),
        ],
      })
      if (!answer) trail.pop()
      else if ('open' in answer) return [answer.open]
      else trail.push(answer.look)
    }
    return undefined
  }
  /** Why there is no result yet, and what to do about it. Gives back what to read next. */
  private async stuck(source: Source, read: Extract<Read, { ok: false }>): Promise<Source | undefined> {
    const { x, world } = this
    if (read.reason === 'problems') return this.problems(source, read)
    if (read.reason === 'several')
      return this.pick({
        ask: x.several.ask,
        rows: read.choices.map((files) => ({
          value: files,
          label: fit(ltr(world.shown(files[0]!)), 60),
          ...(files.length > 1 ? { note: x.several.more(files.length - 1) } : {}),
        })),
        head: (paper) => this.plain(paper, x.several.title, ltr(world.shown(read.path))),
      })
    const passing = ['missing', 'empty', 'locked'].includes(read.reason)
    for (let start = 0; ;) {
      const answer = await this.pick({
        start,
        // A file that was looked at while it was being saved is read again once that is over.
        live: { look: () => world.stamp([...source, read.path]), value: 'again' as const },
        rows: [
          ...(passing ? [{ value: 'again' as const, label: x.stuck.again }] : []),
          { value: 'other' as const, label: x.stuck.other },
          { value: 'make' as const, label: x.stuck.make, note: x.own.noNote },
        ],
        head: (paper) => [
          ...this.plain(paper, x.stuck.title),
          ...paper.text(x.cannot[read.reason](world.shown(read.path)), { fg: 'doubt' }),
          paper.line(),
        ],
      })
      if (!answer) return undefined
      start = this.chosen
      if (answer === 'again') return source
      if (answer === 'make') {
        if (await this.make()) return undefined
        continue
      }
      const other = await this.find()
      if (other) return other
    }
  }
  /** What to fix, each with its table and row. The page goes away by itself once the file is saved without mistakes. */
  private async problems(
    source: Source,
    { problems, from }: Extract<Read, { reason: 'problems' }>,
  ): Promise<Source | undefined> {
    const { x, lang, world } = this,
      errors = problems.filter((p) => p.severity === 'error'),
      file = this.fileOf(from, errors.slice(0, 1))
    for (let start = 0; ;) {
      const answer = await this.pick({
        start,
        live: { look: () => world.stamp([...source, ...from]), value: 'again' },
        rows: [
          this.openRow(from, file),
          { value: 'again', label: x.problems.again },
          { value: 'other', label: x.stuck.other },
        ],
        head: (paper) => {
          const top = this.plain(paper, x.problems.title(errors.length), x.problems.how),
            room = this.screen.rows - top.length - 8, // the choices, the keys, and the line about the others
            list = errors.map((p, i) => [
              ...paper.text(this.place(from, p), { fg: 'doubt', bold: true }, `${i + 1}. `),
              ...paper.text(p.message[lang], {}, '   '),
            ])
          let shown = 0
          for (let used = 0; shown < list.length; shown++) {
            used += list[shown]!.length
            if (shown && used > room) break
          }
          return [
            ...top,
            ...list.slice(0, shown).flat(),
            ...(shown < list.length ? paper.text(x.problems.more(list.length - shown), { fg: 'soft' }) : []),
            paper.line(),
          ]
        },
      })
      if (!answer) return undefined
      start = this.chosen
      if (answer === 'again') return source
      if (answer === 'open') world.launch(file)
      else {
        const other = await this.find()
        if (other) return other
      }
    }
  }
  /** A ready Excel file on the desktop, and what to do with it. True when one was made. */
  private async make(): Promise<boolean> {
    const { x, lang, world } = this
    const kind = await this.pick<ReadyKey | 'blank' | 'sample'>({
      ask: x.make.ask,
      rows: [
        ...READY_KEYS.map((k) => ({ value: k, label: readyWords(k).title[lang], note: readyWords(k).about[lang] })),
        { heading: '' },
        { value: 'blank', label: x.make.blank, note: x.make.blankNote },
        { value: 'sample', label: x.make.sample, note: x.make.sampleNote },
      ],
      head: (paper) => this.plain(paper, x.make.title, x.make.intro),
    })
    if (!kind) return false
    const path = await this.saved(`soacut-${kind}.xlsx`, () => {
      const tables =
        kind === 'blank' ? emptyTables(lang) : kind === 'sample' ? tablesOf(world.example()) : readyTables(kind, lang)
      return save(tables, 'xlsx', 'soacut', lang, 'terminal').bytes
    })
    if (!path) return false
    this.remember([path])
    for (let start = 0; ;) {
      const answer = await this.pick({
        start,
        live: { look: () => world.stamp([path]), value: 'show' },
        rows: [
          { value: 'open', label: x.make.open },
          { value: 'show', label: x.make.show },
        ],
        head: (paper) => [
          ...this.plain(paper, x.make.done),
          ...this.plate(paper, path),
          ...this.numbered(paper, x.make.steps),
          paper.line(),
        ],
      })
      if (answer === 'show') await this.show([path])
      if (answer !== 'open') return true
      world.launch(path)
      start = 1
    }
  }
  /** The name of a new file, and where it is. */
  private plate = (paper: Paper, path: string): string[] => [
    paper.line([[` ${fit(basename(path), paper.room - 2)} `, { bg: 'soft', fg: 'ink', bold: true }]]),
    ...paper.text(ltr(path), { fg: 'soft' }),
    paper.line(),
  ]
  /** Writes a new file. When the computer does not allow it, that is said, and there is no path. */
  private async saved(name: string, bytes: () => Uint8Array): Promise<string | undefined> {
    try {
      return this.world.keep(name, bytes())
    } catch (e) {
      const { failed } = this.x.make
      await this.pick({ rows: [], head: (paper) => this.plain(paper, failed((e as Error).message)) })
      return undefined
    }
  }

  // ---------- The result, one path, and how to close it ----------

  private async result(source: Source | null): Promise<void> {
    for (let start = 0; ;) {
      const c = this.company(source),
        { x, world } = this,
        { t, now, from } = c,
        count = (status: Status) => now.targets.filter((r) => r.status === status).length,
        follow = this.unmatched(c).length + now.notes.length + c.warnings.length,
        controls = c.tables || !source ? SHEETS.controls.title[this.lang] : SHEETS.controls.file
      const rows: Row<string>[] = [
        ...now.targets.map((r) => ({
          value: r.asset,
          label: t.node(r.asset),
          status: r.status,
          note: r.isolated ? x.result.isolated : r.status === 'closed' ? t.heldBy(r.margin!) : t.cutBy(r.fix_all!.size),
        })),
        { heading: '' },
        ...(now.fix_all && now.targets.length > 1
          ? [{ value: '*all', label: x.result.closeAll, note: t.cutBy(now.fix_all.size) }]
          : []),
        ...(follow ? [{ value: '*follow', label: x.result.follow, note: String(follow) }] : []),
        { value: '*report', label: x.result.report, note: x.result.reportNote },
        { value: '*tools', label: x.result.tools, note: x.result.toolsNote },
      ]
      const answer = await this.pick({
        t,
        start,
        ask: x.result.ask,
        rows,
        ...(source ? { live: { look: () => world.stamp([...source, ...from]), value: '*again' } } : {}),
        head: (paper) => [
          ...this.top(paper, c, `${x.result.says(now.soa.percent)} ${t.truth(count('open'), count('unproven'))}`),
          ...(now.claims.total
            ? [...paper.text(x.result.claims(now.claims.total), { fg: 'soft' }), ...drawClaims(paper, x, now.claims)]
            : []),
          ...paper.text(this.origin(c), { fg: 'faint' }),
          ...(c.warnings.some((w) => NOT_READ.includes(w.code)) ? paper.text(x.result.partly, { fg: 'doubt' }) : []),
          // The ready files start this way, and it is up to the user to say what they have.
          ...(now.soa.implemented ? [] : paper.text(x.result.nothingApplied(controls), { fg: 'doubt' })),
          paper.line(),
        ],
      })
      if (answer === undefined) return
      start = this.chosen
      try {
        if (answer === '*all') await this.fixes(c, null)
        else if (answer === '*follow') await this.follow(c)
        else if (answer === '*report') await this.report(c)
        else if (answer === '*tools') await this.tools(source)
        else if (answer !== '*again') await this.target(source, answer)
      } catch (e) {
        if (!(e instanceof Changed)) throw e
      }
    }
  }
  /** Risks whose written score does not agree with the paths. */
  private unmatched = (c: Company) => c.now.risks.filter((r) => r.claim !== 'supported')
  private async follow(c: Company): Promise<void> {
    const { x, lang } = this,
      { t, now, model, warnings, from } = c
    await this.pick({
      rows: [],
      head: (paper) => {
        const part = (title: string, lines: string[]) =>
          lines.length ? [...paper.text(title, { fg: 'doubt' }), ...lines, paper.line()] : []
        return [
          ...this.top(paper, c, x.result.follow),
          ...part(
            x.result.risks,
            this.unmatched(c).flatMap((r) => [
              ...paper.text(`${r.risk} ${say(model.risks.find((k) => k.id === r.risk)!.title, lang)}`, { bold: true }),
              ...paper.text(t.claim(r), { fg: 'soft' }),
            ]),
          ),
          ...part(
            x.result.notes,
            now.notes.flatMap((n) => paper.text(t.note(n))),
          ),
          ...part(
            x.result.warnings,
            warnings.flatMap((w) => [
              ...paper.text(this.place(from, w), { bold: true }),
              ...paper.text(w.message[lang], { fg: 'soft' }),
            ]),
          ),
        ]
      },
    })
  }
  /** The report as a Word file on the desktop. */
  private async report(c: Company): Promise<void> {
    const { x, lang, world } = this,
      path = await this.saved(`soacut-report-${c.at}.docx`, () =>
        reportFile(markdownReport(c.model, c.now, lang), lang),
      )
    if (!path) return
    for (let start = 0; ; start = 1) {
      const answer = await this.pick({
        start,
        rows: [{ value: 'open', label: x.report.open }],
        head: (paper) => [...this.top(paper, c, x.report.done), ...this.plate(paper, path)],
      })
      if (!answer) return
      world.launch(path)
    }
  }
  private async target(source: Source | null, asset: string): Promise<void> {
    for (let start = 0; ;) {
      const c = this.company(source),
        { x } = this,
        r = c.now.targets.find((k) => k.asset === asset)
      if (!r) return // its record was removed while the page was open
      const answer = await this.pick({
        start,
        rows: [
          ...(r.fix_all ? [{ value: 'close' as const, label: x.path.close }] : []),
          ...(r.path.some((s) => s.guards.length) ? [{ value: 'why' as const, label: x.path.why }] : []),
        ],
        head: (paper) => this.pathPage(paper, c, r),
      })
      if (!answer) return
      start = this.chosen
      if (answer === 'close') await this.fixes(c, r)
      else await this.why(c, r)
    }
  }
  private pathPage(paper: Paper, c: Company, r: TargetResult): string[] {
    const { x } = this
    return [
      ...this.top(paper, c),
      paper.line([badge(paper, c.t, r.status), [`  ${c.t.node(r.asset)}`, { bold: true }]]),
      paper.line(),
      ...(r.isolated
        ? paper.text(x.result.isolatedNote)
        : [...paper.text(x.path.reading, { fg: 'faint' }), ...drawPath(paper, c.t, x, c.model, r.path)]),
      ...(r.status === 'closed' && !r.isolated ? [paper.line(), ...paper.text(x.path.held(r.margin!))] : []),
      paper.line(),
    ]
  }
  /** The five questions about any control on the path. */
  private async why(c: Company, r: TargetResult): Promise<void> {
    const { x } = this,
      { t } = c,
      guards = r.path.flatMap((s) => s.guards)
    for (let start = 0; ;) {
      const g = await this.pick({
        start,
        ask: x.path.whyAsk,
        rows: guards.map((k) => ({ value: k, label: `${k.control} ${t.control(k.control)}`, note: t.node(k.asset) })),
        head: (paper) => this.top(paper, c, x.path.why),
      })
      if (!g) return
      start = this.chosen
      const written = c.source ? c.where[g.refs[0] ?? g.control] : undefined
      await this.pick({
        rows: [],
        head: (paper) => [
          ...this.top(paper, c),
          ...this.questions(paper, c, g),
          ...(g.via ?? []).flatMap((v) => [
            paper.line(),
            ...paper.text(x.path.substitute, { fg: 'doubt' }),
            ...this.questions(paper, c, v),
          ]),
          ...(written ? [paper.line(), ...paper.text(x.path.record(this.place(c.from, written)), { fg: 'soft' })] : []),
          paper.line(),
        ],
      })
    }
  }
  private questions(paper: Paper, { t }: Company, g: GuardResult): string[] {
    const { x } = this,
      tint = { yes: 'holds', no: 'path', unproven: 'doubt', skipped: 'faint', not_needed: 'faint' } as const,
      width = Math.max(...Object.values(g.checks).map((a) => cells(t.answer(a)))) + 2
    return [
      ...paper.text(`${g.control} ${t.control(g.control)}`, { bold: true }),
      ...paper.text(t.node(g.asset), { fg: 'soft' }),
      paper.line(),
      ...QUESTIONS.map((q, i) =>
        paper.line([
          [`${i + 1}. `, { fg: 'faint' }],
          column(t.question(q), paper.room - width - 3),
          [`  ${t.answer(g.checks[q])}`, { fg: tint[g.checks[q]], bold: true }],
        ]),
      ),
      paper.line(),
      paper.line([
        [`${x.path.result}: `, { fg: 'soft' }],
        [
          t.level(g.level),
          { fg: { holds: 'holds', unproven: 'doubt', fails: 'path' }[g.level] as 'holds', bold: true },
        ],
      ]),
      ...paper.text(t.reason(g), {}, [`${x.path.reason}: `, { fg: 'soft' }]),
    ]
  }
  /** The smallest changes for one target, or for all of them, and what each one does. */
  private async fixes(c: Company, r: TargetResult | null): Promise<void> {
    const { x } = this,
      { t } = c,
      all = (r ? r.fix_all : c.now.fix_all)!,
      same = (plan: FixPlan) => JSON.stringify(plan.options.map((o) => o.fixes.map((f) => f.key))),
      first = r?.fix_open && same(r.fix_open) !== same(all) ? r.fix_open : null, // removing the open path takes less
      // A number such as A.8.5 says little to most people, so its name stands next to it.
      names = (fixes: Fix[]) => [...new Set(fixes.flatMap((f) => (f.control ? [t.control(f.control)] : [])))],
      options = (plan: FixPlan) =>
        plan.options.map((o): Option<Fix[]> => ({
          value: o.fixes,
          label: o.fixes.map(t.fix),
          note: names(o.fixes).join(t.pick('، ', ', ')),
        }))
    const rows: Row<Fix[]>[] = first
      ? [
          { heading: x.fixes.cutOpen(first.size) },
          ...options(first),
          { heading: x.fixes.closeFully(all.size) },
          ...options(all),
        ]
      : options(all)
    for (let start = 0; ;) {
      const picked = await this.pick({
        start,
        rows,
        ask: first
          ? x.fixes.pick
          : all.size > 1
            ? x.fixes.together(all.size)
            : all.options.length > 1
              ? x.fixes.anyOne
              : x.fixes.onlyOne,
        head: (paper) => [
          ...(r
            ? this.top(paper, c, x.path.close, [`  ${t.node(r.asset)}`, { fg: 'soft' }])
            : this.top(paper, c, x.fixes.closeAll)),
          ...(all.exact ? [] : [...paper.text(x.fixes.approximate, { fg: 'soft' }), paper.line()]),
        ],
      })
      if (!picked) return
      start = this.chosen
      await this.effect(c, picked)
    }
  }
  /** What a change would do, before anyone makes it. */
  private async effect(c: Company, fixes: Fix[]): Promise<void> {
    const { x } = this,
      { t, model, at, now } = c,
      changes = diff(now, analyze(model, { at, fixes: new Set(fixes.map((f) => f.key)), plans: false })),
      changed = changes.map((k) => k.asset),
      still = now.targets.map((r) => r.asset).filter((a) => !changed.includes(a))
    while (
      await this.pick({
        rows: [{ value: true, label: x.write.title, note: x.write.note }],
        head: (paper) => [
          ...this.top(paper, c),
          ...paper.text(x.fixes.ifDone, { fg: 'soft' }),
          ...fixes.flatMap((f) => [
            ...paper.text(t.fix(f), { bold: true }),
            ...(f.control ? paper.text(`${f.control} ${t.control(f.control)}`, { fg: 'soft' }) : []),
          ]),
          paper.line(),
          ...changes.map((k) => changeLine(paper, t, x, k, nameWidth(t, changed))),
          ...(changes.length ? [] : paper.text(x.fixes.nothing)),
          ...(still.length
            ? paper.text(x.fixes.unchanged(still.map(t.node).join(t.pick('، ', ', '))), { fg: 'soft' })
            : []),
          paper.line(),
          ...(c.source ? [...paper.text(x.fixes.trial, { fg: 'soft' }), paper.line()] : []),
        ],
      })
    )
      await this.write(c, fixes)
  }
  /** What to write in the file once the change has been made, cell by cell. Saving the file leads straight to the result. */
  private async write(c: Company, fixes: Fix[]): Promise<void> {
    const { x, world, lang } = this,
      { t, model, at, source, from } = c,
      tables = tablesOf(c.files),
      edits = editsFor(model, fixes, at),
      rows = c.tables || !source,
      // A new record goes where the others of its kind are.
      known = (sheet: SheetKey, id: string | null): Written | undefined =>
        source ? c.where[id ?? tables[sheet][0]?.['id'] ?? ''] : undefined,
      file =
        source &&
        this.fileOf(
          from,
          edits.map((e) => known(e.sheet, e.id)),
        ),
      hints = (row: Cells): Record<string, string> => ({
        guarded_by: x.write.guard,
        measured_response_minutes: x.write.measured(
          model.controls.find((k) => k.id === row['control'])?.response_target_minutes,
        ),
      })
    for (;;) {
      const answer = await this.pick({
        rows: file ? [this.openRow(from, file)] : [],
        ...(source ? { live: { look: () => world.stamp([...source, ...from]), value: 'changed' } } : {}),
        head: (paper) => [
          ...this.top(paper, c, x.write.title),
          ...paper.text(x.write.intro, { fg: 'soft' }),
          paper.line(),
          ...edits.flatMap((e, i) => {
            const { file: name, title } = SHEETS[e.sheet],
              written = known(e.sheet, e.id) ?? (rows ? { file: '', table: title[lang] } : { file: name }),
              page = this.place(from, { ...written, line: e.id && 'line' in written ? written.line : 0 }),
              what = e.id ? (e.sheet === 'controls' ? `${e.id} ${t.control(e.id)}` : e.id) : x.write.added(rows)
            return [
              ...paper.text(`${page}${t.pick('، ', ', ')}${what}`, { bold: true }, [
                `${i + 1}. `,
                { fg: 'holds', bold: true },
              ]),
              ...(rows
                ? this.cellLines(paper, e.sheet, e.cells, tables, hints(e.cells))
                : this.yamlLines(paper, [
                    ...(e.id ? [] : [`- id: ${nextId(tables, e.sheet)}`]),
                    ...editYaml(e).map((line) => `  ${line}`),
                  ])),
            ]
          }),
          paper.line(),
        ],
      })
      if (!answer) return
      if (answer === 'changed') throw new Changed()
      world.launch(file!)
    }
  }
  /** The cells of one record under their headings. One that only the user can fill in says what goes there. */
  private cellLines(
    paper: Paper,
    sheet: SheetKey,
    row: Cells,
    tables: Tables,
    hints: Record<string, string> = {},
  ): string[] {
    const { lang } = this,
      shown = SHEETS[sheet].columns.filter(
        ({ key, required }) => row[key] || (row[key] === '' && (required || key !== 'location')),
      ),
      width = Math.max(...shown.map((k) => cells(k.label[lang]))) + 3
    return shown.flatMap((k) => {
      const text = cellText(k, row, tables, lang)
      return paper.text(text || (hints[k.key] ?? k.help[lang]), text ? {} : { fg: 'doubt' }, [
        `   ${column(k.label[lang], width)}`,
        { fg: 'soft' },
      ])
    })
  }
  /** YAML is written from the left in both languages. */
  private yamlLines(paper: Paper, lines: string[]): string[] {
    const plain = new Paper(this.screen.columns, paper.depth)
    return lines.map((line) => plain.line([line]))
  }

  // ---------- More tools ----------

  private async tools(source: Source | null): Promise<void> {
    for (let start = 0; ;) {
      const c = this.company(source),
        { tools, result } = this.x
      const answer = await this.pick({
        start,
        rows: [
          { value: 'exception', label: tools.exception, note: tools.exceptionNote },
          { value: 'timeline', label: tools.timeline, note: tools.timelineNote },
          { value: 'site', label: tools.site, note: tools.siteNote },
        ],
        head: (paper) => this.top(paper, c, result.tools),
      })
      if (!answer) return
      start = this.chosen
      if (answer === 'exception') await this.exception(source)
      else if (answer === 'timeline') await this.timeline(source)
      else await this.site(c)
    }
  }
  /** Before signing an exception: which control, on which asset. */
  private async exception(source: Source | null): Promise<void> {
    let control: Control | undefined
    for (;;) {
      const c = this.company(source),
        { x } = this,
        { t, model } = c,
        list = trialControls(model),
        guarding = new Set(model.connections.flatMap((k) => k.guarded_by)),
        example = exampleTrial(model, { at: c.at }),
        option = (k: Control): Option<Control> => ({ value: k, label: `${k.id} ${t.control(k.id)}` }),
        used = list.filter((k) => guarding.has(k.id)),
        rest = list.filter((k) => !guarding.has(k.id))
      control = await this.pick({
        search: list.length > 0,
        ...(list.length ? { ask: x.exception.control } : {}),
        start: [...used, ...rest].findIndex((k) => k.id === (control?.id ?? example?.control)),
        rows: [
          ...(used.length ? [{ heading: x.exception.onMap }, ...used.map(option)] : []),
          ...(rest.length ? [{ heading: x.exception.others }, ...rest.map(option)] : []),
        ],
        head: (paper) => [
          ...this.top(paper, c, x.exception.title),
          ...paper.text(list.length ? x.exception.intro : x.exception.none, { fg: 'soft' }),
          paper.line(),
        ],
      })
      if (!control) return
      const { id } = control
      for (let start = example?.control === id ? example.asset : ''; ;) {
        const assets = trialAssets(model, control),
          asset = await this.pick({
            search: true,
            ask: x.exception.asset(`${id} ${t.control(id)}`),
            start: assets.findIndex((a) => a.id === start),
            rows: assets.map((a) => ({ value: a.id, label: t.node(a.id) })),
            head: (paper) => this.top(paper, c, x.exception.title),
          })
        if (!asset || (await this.verdict(source, { control: id, asset }))) break
        start = asset
      }
    }
  }
  /** One clear sentence first, then what to do with it. True when the user wants to try another exception. */
  private async verdict(source: Source | null, trial: Trial): Promise<boolean> {
    for (let start = 0; ;) {
      const c = this.company(source),
        { x } = this,
        { t, model, at } = c,
        name = (id: string) => `${id} ${t.control(id)}`,
        substitute = trial.compensating?.[0],
        title = x.exception.one(name(trial.control), t.node(trial.asset)),
        already = openExceptionOn(model, trial.control, trial.asset, at),
        v = already ? null : judgeException(model, trial, { at }),
        words = v && t.verdict(trial, v, at),
        risky = !substitute && (v?.outcome === 'changes' || v?.outcome === 'exposes'),
        offers = risky ? v!.substitutes.slice(0, 3) : []
      const rows: Row<string>[] = [
        ...(risky ? [{ heading: t.offer(v!.substitutes.length) }] : []),
        ...offers.map((k) => ({ value: k.id, label: x.exception.tryWith(name(k.id)) })),
        ...(risky ? [{ heading: '' }] : []),
        ...(v?.target ? [{ value: '*path', label: x.exception.seePath }] : []),
        ...(v ? [{ value: '*record', label: x.exception.record }] : []),
        { value: '*another', label: x.exception.another },
      ]
      const answer = await this.pick({
        start,
        rows,
        head: (paper) => [
          ...this.top(paper, c, substitute ? `${title}${x.exception.with(name(substitute))}` : title),
          ...(already ? paper.text(x.exception.already(already.id)) : []),
          ...(v && words
            ? [
                paper.line([badge(paper, t, v.tone)]),
                paper.line(),
                ...words.main.flatMap((s) => paper.text(s, { bold: true })),
                ...words.notes.flatMap((s) => paper.text(s, { fg: 'soft' })),
              ]
            : []),
          paper.line(),
        ],
      })
      if (!answer) return false
      if (answer === '*another') return true
      start = this.chosen
      if (answer === '*path') {
        const after = { ...c, model: v!.trialModel, t: messages(v!.trialModel, this.lang) }
        await this.pick({ rows: [], head: (paper) => this.pathPage(paper, after, v!.target!) })
      } else if (answer === '*record') await this.record(c, trial)
      else if (await this.verdict(source, { ...trial, compensating: [answer] })) return true
    }
  }
  /** The exception as the user would write it down: a row of their table, or lines for their file. */
  private async record(c: Company, trial: Trial): Promise<void> {
    const { x, lang } = this,
      yaml = exceptionYaml(c.model, trial, c.at),
      { reason, approved_by, ...known } = tablesOf({ 'exceptions.yaml': yaml }).exceptions[0]!,
      row = Object.fromEntries(Object.entries(known).filter(([, cell]) => cell)),
      rows = c.tables || !c.source
    await this.pick({
      rows: [],
      head: (paper) => [
        ...this.top(paper, c, rows ? x.exception.rowNote(SHEETS.exceptions.title[lang]) : x.exception.recordNote),
        ...(rows
          ? this.cellLines(paper, 'exceptions', { ...row, reason: '', approved_by: '' }, tablesOf(c.files))
          : this.yamlLines(paper, yaml.trimEnd().split('\n'))),
        paper.line(),
      ],
    })
  }
  private async timeline(source: Source | null): Promise<void> {
    let days: number | undefined = 180
    while (days) {
      const c = this.company(source),
        { x } = this,
        { t } = c,
        period: number = days,
        events = forecast(c.model, c.at, period),
        shown = events.filter((e) => e.changes.length),
        width = nameWidth(
          t,
          shown.flatMap((e) => e.changes.map((k) => k.asset)),
        )
      days = await this.pick({
        rows: [90, 180, 365].filter((n) => n !== period).map((n) => ({ value: n, label: x.timeline.show(n) })),
        head: (paper) => [
          ...this.top(paper, c, x.timeline.title),
          ...paper.text(x.timeline.intro, { fg: 'soft' }),
          paper.line(),
          ...drawBars(paper, t, c.now, events, period, this.screen.rows > 24 + c.now.targets.length),
          paper.line(),
          ...(shown.length ? [] : paper.text(x.timeline.nothing)),
          ...shown.flatMap((e) => [
            ...paper.text(`${e.date}  ${e.causes.map(t.cause).join(t.pick('، ', ', '))}`, { fg: 'soft' }),
            ...e.changes.map((k) => changeLine(paper, t, x, k, width)),
          ]),
          paper.line(),
        ],
      })
    }
  }
  private async site(c: Company): Promise<void> {
    const { x } = this,
      paper = this.paper()
    this.screen.show(this.top(paper, c, x.site.starting), [paper.line()], paper.line())
    let running
    try {
      running = await this.world.serve(c.source, this.lang)
    } catch (e) {
      return void (await this.pick({
        rows: [],
        head: (page) => this.top(page, c, x.site.failed((e as Error).message)),
      }))
    }
    const { url, close } = running
    try {
      await this.pick({
        rows: [],
        back: x.site.stop,
        head: (page) => [
          ...this.top(page, c, x.site.title),
          ...page.text(x.site.opened),
          page.line(),
          page.line([[` ${url} `, { bg: 'soft', fg: 'ink', bold: true }]]),
          page.line(),
          ...page.text(x.site.local, { fg: 'soft' }),
          page.line(),
        ],
      })
    } finally {
      close()
    }
  }

  // ---------- The language ----------

  /** Terminals differ in how they draw Arabic. When this one does not say, the user picks the line that reads right. */
  private async language(): Promise<void> {
    const { columns, depth, turns } = this.screen,
      { settings } = this
    const arabic = (hold: boolean, label: string): Option<Settings> => ({
      value: { lang: 'ar', hold },
      label,
      ...(hold ? { paper: new Paper(columns, depth, settings.lang === 'ar', true) } : {}),
    })
    const rows: Option<Settings>[] = [
      { value: { lang: 'en' }, label: LANGUAGE.english },
      ...(turns === null
        ? [arabic(false, LANGUAGE.arabic), arabic(true, LANGUAGE.arabicTurned)]
        : [arabic(turns, LANGUAGE.arabic)]),
    ]
    const answer = await this.pick({
      top: !settings.lang,
      shine: true,
      ask: turns === null ? LANGUAGE.askInEnglish : LANGUAGE.ask,
      start: settings.lang !== 'ar' ? 0 : settings.hold && turns === null ? 2 : 1,
      rows,
      head: (paper) => [...this.wordmark(paper), paper.line()],
    })
    if (!answer) return
    this.set({ ...settings, ...answer })
    this.world.save(this.settings)
  }
}

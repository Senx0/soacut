import {
  analyze,
  diff,
  exampleTrial,
  exceptionYaml,
  forecast,
  GLOSSARY,
  judgeException,
  loadIsms,
  messages,
  openExceptionOn,
  QUESTIONS,
  say,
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
  type Model,
  type Place,
  type Problem,
  type TargetResult,
  type Trial,
} from '@soacut/core'
import { Asker, LEAVE } from './ask.ts'
import {
  badge,
  changeLine,
  drawBars,
  drawClaims,
  drawPath,
  isOption,
  nameWidth,
  signature,
  strip,
  type Option,
  type Row,
} from './draw.ts'
import { cells, column, Paper, type Piece } from './look.ts'
import type { Settings } from './settings.ts'
import type { Screen } from './terminal.ts'
import { LANGUAGE, type Texts } from './texts.ts'

/** Everything the home screen needs from outside: files, folders, and the website. */
export interface World {
  settings: Settings
  save: (settings: Settings) => void
  /** The files of a folder, or of the fictional company. */
  read: (folder: string | null) => Record<string, string>
  /** Is there an ISMS in this folder? */
  check: (folder: string) => 'ready' | 'missing' | 'empty'
  /** Folders close to here that hold an ISMS. */
  nearby: () => string[]
  /** The name a new company folder would get, and the way to create it. */
  vacant: () => string
  create: (folder: string, lang: Lang) => void
  /** What the user typed or dragged in, as a full path. */
  locate: (typed: string) => string
  /** A short way to write a path. */
  shown: (folder: string) => string
  serve: (folder: string | null) => Promise<{ url: string; close: () => void }>
}

/** The company on screen, read and analysed again for every page, so edits to its files show at once. */
interface Company {
  folder: string | null
  model: Model
  where: Record<string, Place>
  warnings: Problem[]
  at: string
  now: Analysis
  t: Messages
}
class Broken extends Error {
  constructor(
    readonly folder: string,
    readonly problems: Problem[],
  ) {
    super('The files have errors')
  }
}

/** The screen that opens with `soacut` alone. One question on every page, answered with the arrow keys and Enter. */
export async function home(screen: Screen, world: World): Promise<void> {
  try {
    await new Home(screen, world).run()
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

  async run(): Promise<never> {
    if (!this.settings.lang) await this.language()
    let start = 0
    for (;;) {
      try {
        start = await this.first(start)
      } catch (e) {
        if (!(e instanceof Broken)) throw e
        await this.broken(e)
      }
    }
  }

  // ---------- The company ----------

  /** The folder in use, or null for the fictional company. */
  private get folder(): string | null {
    const { folder } = this.settings
    return folder && this.world.check(folder) === 'ready' ? folder : null
  }
  private open(folder: string | null): void {
    const { folder: _, ...rest } = this.settings
    this.set(folder ? { ...rest, folder } : rest)
    this.world.save(this.settings)
  }
  private company(): Company {
    const { folder } = this
    let files: Record<string, string>
    try {
      files = this.world.read(folder)
    } catch (e) {
      const { message } = e as Error // no permission to read, or the disk went away
      throw new Broken(folder ?? '', [
        { file: 'org.yaml', line: 1, code: 'NOT_READABLE', severity: 'error', message: { ar: message, en: message } },
      ])
    }
    const { model, where, problems } = loadIsms(files)
    if (!model) throw new Broken(folder ?? '', problems)
    const at = model.org.as_of ?? today()
    return { folder, model, where, warnings: problems, at, now: analyze(model, { at }), t: messages(model, this.lang) }
  }
  /** The top of a page: the bar, then a title. */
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
  /** The command that gives the same answer without the menu. Only for the user's own folder. */
  private command(paper: Paper, c: Company, text: (folder: string) => string): string[] {
    if (!c.folder) return []
    const folder = this.world.shown(c.folder)
    return [
      paper.line(),
      ...paper.text(this.x.command(`soacut ${text(folder.includes(' ') ? `"${folder}"` : folder)}`), { fg: 'faint' }),
    ]
  }

  // ---------- The first page ----------

  private async first(start: number): Promise<number> {
    const c = this.company(),
      { x } = this,
      count = (status: string) => c.now.targets.filter((r) => r.status === status).length,
      open = count('open'),
      unproven = count('unproven'),
      lost = c.folder ? undefined : this.settings.folder // the folder opened last time is gone
    const option = <T extends keyof Texts['menu']>(value: T) => ({
      value,
      label: x.menu[value][0],
      note: x.menu[value][1],
    })
    const rows = [
      option('result'),
      option('exception'),
      option('timeline'),
      option('site'),
      c.folder
        ? { value: 'own' as const, label: x.own.change, note: x.own.now(this.world.shown(c.folder)) }
        : option('own'),
      option('words'),
      option('language'),
      option('quit'),
    ]
    const answer = await this.pick({
      top: true,
      shine: true,
      start,
      rows,
      head: (paper) => {
        const date = x.asOf(c.at),
          says = c.t.says(c.now.soa.percent),
          truth = c.t.truth(open, unproven),
          tint = { fg: open ? 'path' : unproven ? 'doubt' : 'holds', bold: true } as const,
          pad = ' '.repeat(Math.max(0, Math.floor((paper.room - cells(x.tagline)) / 2))),
          signed = signature(paper, this.lang)
        return [
          ...this.wordmark(paper),
          ...(cells(x.tagline) <= paper.room ? [paper.line([pad, [x.tagline, { fg: 'soft' }]])] : []),
          ...signed,
          ...(signed.length && lost ? [] : [paper.line()]), // the common window has no line to spare for both
          paper.line([
            [`${column(say(c.model.org.name, this.lang), paper.room - cells(date) - 1)} `, { bold: true }],
            [date, { fg: 'soft' }],
          ]),
          ...(cells(`${says} ${truth}`) <= paper.room
            ? [paper.line([`${says} `, [truth, tint]])]
            : [...paper.text(says), ...paper.text(truth, tint)]),
          ...(lost ? paper.text(x.own.gone(this.world.shown(lost)), { fg: 'doubt' }) : []),
          paper.line(),
        ]
      },
    })
    if (answer === 'result') await this.result()
    else if (answer === 'exception') await this.exception()
    else if (answer === 'timeline') await this.timeline()
    else if (answer === 'site') await this.site()
    else if (answer === 'words') await this.words()
    else if (answer === 'language') await this.language()
    else if (answer === 'own') {
      if (await this.own()) return 0 // another company: start with its result
    } else throw LEAVE
    return rows.findIndex((r) => r.value === answer)
  }

  // ---------- The result, one path, and how to close it ----------

  private async result(): Promise<void> {
    let start = 0
    for (;;) {
      const c = this.company(),
        { x } = this,
        { t, now } = c,
        count = (status: string) => now.targets.filter((r) => r.status === status).length,
        follow = this.unmatched(c).length + now.notes.length + c.warnings.length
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
      ]
      const answer = await this.pick({
        t,
        start,
        ask: x.result.ask,
        rows,
        head: (paper) => [
          ...this.top(paper, c, `${t.says(now.soa.percent)} ${t.truth(count('open'), count('unproven'))}`),
          ...(now.claims.total
            ? [...paper.text(x.result.claims(now.claims.total), { fg: 'soft' }), ...drawClaims(paper, x, now.claims)]
            : []),
          ...this.command(paper, c, (folder) => `check ${folder}`),
          paper.line(),
        ],
      })
      if (answer === undefined) return
      start = rows.filter(isOption).findIndex((r) => r.value === answer)
      if (answer === '*all') await this.fixes(c, null)
      else if (answer === '*follow') await this.follow(c)
      else await this.target(answer)
    }
  }
  /** Risks whose written score does not agree with the paths. */
  private unmatched = (c: Company) => c.now.risks.filter((r) => r.claim !== 'supported')
  private async follow(c: Company): Promise<void> {
    const { x, lang } = this,
      { t, now, model, warnings } = c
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
            warnings.flatMap((w) => paper.text(`${x.place(w.file, w.line)}: ${w.message[lang]}`)),
          ),
        ]
      },
    })
  }
  private async target(asset: string): Promise<void> {
    let start = 0
    for (;;) {
      const c = this.company(),
        { x } = this,
        r = c.now.targets.find((k) => k.asset === asset)
      if (!r) return // its record was removed while the page was open
      const rows = [
        ...(r.fix_all ? [{ value: 'close' as const, label: x.path.close }] : []),
        ...(r.path.some((s) => s.guards.length) ? [{ value: 'why' as const, label: x.path.why }] : []),
      ]
      const answer = await this.pick({ start, rows, head: (paper) => this.pathPage(paper, c, r) })
      if (!answer) return
      start = rows.findIndex((k) => k.value === answer)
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
      ...(r.isolated ? paper.text(x.result.isolatedNote) : drawPath(paper, c.t, x, c.model, r.path)),
      ...(r.status === 'closed' && !r.isolated ? [paper.line(), ...paper.text(x.path.held(r.margin!))] : []),
      paper.line(),
    ]
  }
  /** The five questions about any control on the path. */
  private async why(c: Company, r: TargetResult): Promise<void> {
    const { x } = this,
      { t } = c,
      guards = r.path.flatMap((s) => s.guards)
    let start = 0
    for (;;) {
      const g = await this.pick({
        start,
        ask: x.path.whyAsk,
        rows: guards.map((k) => ({ value: k, label: `${k.control} ${t.control(k.control)}`, note: t.node(k.asset) })),
        head: (paper) => this.top(paper, c, x.path.why),
      })
      if (!g) return
      start = guards.indexOf(g)
      const place = c.where[g.refs[0] ?? g.control]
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
          ...(place
            ? [paper.line(), ...paper.text(x.path.record(x.place(place.file, place.line)), { fg: 'soft' })]
            : []),
          ...this.command(paper, c, (folder) => `explain ${g.control}@${g.asset} ${folder}`),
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
      options = (plan: FixPlan) =>
        plan.options.map((o): Option<Fix[]> => ({ value: o.fixes, label: o.fixes.map(t.fix) }))
    const rows: Row<Fix[]>[] = first
      ? [
          { heading: x.fixes.cutOpen(first.size) },
          ...options(first),
          { heading: x.fixes.closeFully(all.size) },
          ...options(all),
        ]
      : options(all)
    let start = 0
    for (;;) {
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
      start = rows.filter(isOption).findIndex((k) => k.value === picked)
      await this.effect(c, picked)
    }
  }
  private async effect(c: Company, fixes: Fix[]): Promise<void> {
    const { x } = this,
      { t, model, at, now } = c,
      changes = diff(now, analyze(model, { at, fixes: new Set(fixes.map((f) => f.key)), plans: false })),
      changed = changes.map((k) => k.asset),
      still = now.targets.map((r) => r.asset).filter((a) => !changed.includes(a)),
      places = new Set(
        fixes.flatMap((f) => {
          const place = c.where[f.refs[0] ?? f.control ?? f.connection!]
          return place ? [x.place(place.file, place.line)] : []
        }),
      )
    await this.pick({
      rows: [],
      head: (paper) => [
        ...this.top(paper, c),
        ...paper.text(x.fixes.ifDone, { fg: 'soft' }),
        ...fixes.flatMap((f) => paper.text(t.fix(f), { bold: true })),
        paper.line(),
        ...changes.map((k) => changeLine(paper, t, x, k, nameWidth(t, changed))),
        ...(changes.length ? [] : paper.text(x.fixes.nothing)),
        ...(still.length
          ? paper.text(x.fixes.unchanged(still.map(t.node).join(t.pick('، ', ', '))), { fg: 'soft' })
          : []),
        paper.line(),
        ...paper.text(x.fixes.real, { fg: 'soft' }),
        ...[...places].flatMap((p) => paper.text(p, { bold: true })),
        ...this.command(paper, c, (folder) => `try ${folder} ${fixes.map((f) => `--fix ${f.key}`).join(' ')}`),
        paper.line(),
      ],
    })
  }

  // ---------- Before signing an exception ----------

  private async exception(): Promise<void> {
    let control: Control | undefined
    for (;;) {
      const c = this.company(),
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
        if (!asset || (await this.verdict({ control: id, asset }))) break
        start = asset
      }
    }
  }
  /** One clear sentence first, then what to do with it. True when the user wants to try another exception. */
  private async verdict(trial: Trial): Promise<boolean> {
    let start = 0
    for (;;) {
      const c = this.company(),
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
          ...this.command(
            paper,
            c,
            (folder) =>
              `try ${folder} --exception ${trial.control}@${trial.asset}${substitute ? `:${substitute}` : ''}`,
          ),
          paper.line(),
        ],
      })
      if (!answer) return false
      if (answer === '*another') return true
      start = rows.filter(isOption).findIndex((r) => r.value === answer)
      if (answer === '*path') {
        const after = { ...c, model: v!.trialModel, t: messages(v!.trialModel, this.lang) }
        await this.pick({ rows: [], head: (paper) => this.pathPage(paper, after, v!.target!) })
      } else if (answer === '*record') {
        await this.pick({
          rows: [],
          head: (paper) => {
            const plain = new Paper(this.screen.columns, paper.depth) // a record is written from the left
            return [
              ...this.top(paper, c, x.exception.recordNote),
              ...exceptionYaml(model, trial, at)
                .trimEnd()
                .split('\n')
                .map((line) => plain.line([line])),
              paper.line(),
            ]
          },
        })
      } else if (await this.verdict({ ...trial, compensating: [answer] })) return true
    }
  }

  // ---------- Dates, the website, the words ----------

  private async timeline(): Promise<void> {
    let days: number | undefined = 180
    while (days) {
      const c = this.company(),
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
          ...this.command(paper, c, (folder) => `forecast ${folder} --days ${period}`),
          paper.line(),
        ],
      })
    }
  }
  private async site(): Promise<void> {
    const c = this.company(),
      { x } = this,
      paper = this.paper()
    this.screen.show(this.top(paper, c, x.site.starting), [paper.line()], paper.line())
    let running
    try {
      running = await this.world.serve(c.folder)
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
          ...this.command(page, c, (folder) => `ui ${folder}`),
          page.line(),
        ],
      })
    } finally {
      close()
    }
  }
  private async words(): Promise<void> {
    const c = this.company(),
      { x, lang } = this,
      width = Math.max(...GLOSSARY.map(([word]) => cells(word[lang]))) + 3
    await this.pick({
      rows: [],
      head: (paper) => [
        ...this.top(paper, c, x.menu.words[0]),
        ...GLOSSARY.flatMap(([word, meaning]) =>
          paper.text(meaning[lang], {}, [column(word[lang], width), { fg: 'holds', bold: true }]),
        ),
        paper.line(),
      ],
    })
  }

  // ---------- The user's own company, and the language ----------

  /** Opens or starts a company. True when another one is open now. */
  private async own(): Promise<boolean> {
    const { x, world } = this,
      bar = (paper: Paper, folder: string | null) => [strip(paper, folder ? world.shown(folder) : '', ''), paper.line()]
    for (let note = ''; ;) {
      const mine = this.folder,
        fresh = world.vacant()
      const answer = await this.pick<{ folder: string } | 'create' | 'type' | 'example'>({
        rows: [
          ...world
            .nearby()
            .filter((f) => f !== mine)
            .map((folder) => ({ value: { folder }, label: x.own.open(world.shown(folder)) })),
          { value: 'create', label: x.own.create, note: x.own.createNote(world.shown(fresh)) },
          { value: 'type', label: x.own.type, note: x.own.typeNote },
          ...(mine ? [{ value: 'example' as const, label: x.own.example }] : []),
        ],
        head: (paper) => [
          ...bar(paper, mine),
          ...paper.text(mine ? x.own.change : x.menu.own[0], { bold: true }),
          paper.line(),
          ...paper.text(x.own.intro, { fg: 'soft' }),
          paper.line(),
          ...(note ? [...paper.text(note, { fg: 'doubt', bold: true }), paper.line()] : []),
        ],
      })
      note = ''
      if (!answer) return false
      if (answer === 'example') {
        this.open(null)
        return true
      }
      if (answer === 'create') {
        try {
          world.create(fresh, this.lang)
        } catch (e) {
          note = (e as Error).message // no permission to write here
          continue
        }
        this.open(fresh)
        await this.pick({
          rows: [],
          back: x.own.next,
          head: (paper) => [
            ...bar(paper, fresh),
            ...paper.text(x.own.created(world.shown(fresh)), { bold: true }),
            ...paper.text(x.own.at(fresh), { fg: 'soft' }),
            paper.line(),
            ...x.own.steps.flatMap((s, i) => paper.text(s, {}, `${i + 1}. `)),
            paper.line(),
          ],
        })
        return true
      }
      const typed =
        answer === 'type'
          ? await this.type((paper) => [...bar(paper, null), ...paper.text(x.own.type, { bold: true }), paper.line()], {
              ask: x.own.typeAsk,
              enter: x.own.openKey,
            })
          : undefined
      if (answer === 'type' && !typed?.trim()) continue
      const folder = answer === 'type' ? world.locate(typed!) : answer.folder,
        state = world.check(folder)
      if (state === 'ready') {
        this.open(folder)
        return true
      }
      note = (state === 'missing' ? x.own.notFound : x.own.noFiles)(world.shown(folder))
    }
  }
  /** The files have errors, so there is nothing to show but the errors. */
  private async broken({ folder, problems }: Broken): Promise<void> {
    const { x, lang, world } = this,
      errors = problems.filter((p) => p.severity === 'error')
    const answer = await this.pick({
      top: true,
      rows: [
        { value: 'again', label: x.own.again },
        { value: 'own', label: x.own.change },
        { value: 'quit', label: x.menu.quit[0] },
      ],
      head: (paper) => [
        strip(paper, world.shown(folder), ''),
        paper.line(),
        ...paper.text(x.own.problems, { bold: true }),
        paper.line(),
        ...errors
          .slice(0, 8)
          .flatMap((p) => [
            ...paper.text(x.place(p.file, p.line), { fg: 'doubt', bold: true }),
            ...paper.text(p.message[lang]),
          ]),
        ...(errors.length > 8 ? paper.text(x.own.more(errors.length - 8), { fg: 'soft' }) : []),
        paper.line(),
      ],
    })
    if (answer === 'own') await this.own()
    else if (answer !== 'again') throw LEAVE
  }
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

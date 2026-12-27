import {
  analyze,
  CATALOG_BY_ID,
  diff,
  FILES,
  isCustom,
  listOf,
  nameOf,
  isOpenException,
  markdownReport,
  messages,
  SHEETS,
  textOf,
  today,
  usedControls,
  withTrialException,
  type AnalyzeOptions,
  type Column,
  type Evidence,
  type Exception,
  type Fix,
  type Lang,
  type Model,
  type Origin,
  type SheetKey,
  type Tables,
  type Trial,
  type Trouble,
} from '@soacut/core'
import type { Route, Tab } from './route.ts'
import type { Strings } from './strings.ts'

/** What is on trial. Whole fixes are kept, not only their keys, so the list can still describe them after the date changes. */
export interface TrialState {
  exceptions: Trial[]
  fixes: Fix[]
}

/**
 * Everything the screens show, worked out from the records, the address bar, and the trial.
 * base: reality, only for comparing. plan: with trial exceptions but without trial fixes, the source of every fix list,
 * so the buttons stay in place after a path closes. now: with the whole trial, what every screen draws.
 */
export function derive(model: Model, route: Route, trial: TrialState, lang: Lang) {
  const at = route.at ?? model.org.as_of ?? today()
  const entries = model.org.entry_points.map((e) => e.id)
  // The only entry point is the normal start, not a choice: naming it must not switch off the risk checks.
  const custom = [...(entries.length > 1 ? entries : []), ...model.assets.map((a) => a.id)].find(
    (id) => id === route.start,
  )
  const options: AnalyzeOptions = { at, ...(custom ? { entries: [custom] } : {}) }
  const trialModel = trial.exceptions.length ? withTrialException(model, trial.exceptions, at) : model
  const base = analyze(model, { ...options, plans: false })
  const plan = analyze(trialModel, options)
  const applied: AnalyzeOptions = { ...options, fixes: new Set(trial.fixes.map((f) => f.key)) }
  const now = trial.fixes.length ? analyze(trialModel, applied) : plan
  // Order and default come from reality, so nothing moves under the user's finger while they try things.
  const targets = base.targets.map((b) => now.targets.find((t) => t.asset === b.asset)!)
  const target = targets.find((t) => t.asset === route.target) ?? targets[0]
  return {
    at,
    options, // date and start only
    applied, // the same plus the trial fixes, for the timeline
    custom, // set only when the user moved the start of the attack
    start: custom ? [custom] : entries,
    trialModel,
    t: messages(trialModel, lang),
    base,
    plan,
    now,
    changes: diff(base, now),
    targets,
    target,
    targetPlan: plan.targets.find((t) => t.asset === target?.asset),
  }
}
export type Derived = ReturnType<typeof derive>

export const exceptionState = (e: Exception, at: string) =>
  e.approved_on > at ? 'future' : !isOpenException(e, at) ? 'closed' : e.expires_on < at ? 'overdue' : 'open'
export const evidenceState = (e: Evidence, at: string) =>
  e.collected_on > at ? 'future' : e.result === 'fail' ? 'failed' : e.valid_until < at ? 'expired' : 'valid'

/** What the front page shows of the fictional company: its longest open path, and how many single fixes would cut it. */
export function showcase(model: Model, lang: Lang) {
  const at = model.org.as_of ?? today(),
    now = analyze(model, { at }),
    target = now.targets.filter((x) => x.status === 'open').sort((a, b) => b.path.length - a.path.length)[0],
    cut = target?.fix_open
  return target
    ? { t: messages(model, lang), percent: now.soa.percent, target, fixes: cut?.size === 1 ? cut.options.length : 0 }
    : null
}
/** The report of a company as it stands, without anything on trial. */
export const plainReport = (model: Model, lang: Lang): string =>
  markdownReport(model, analyze(model, { at: model.org.as_of ?? today() }), lang)

/** The steps of filling in a company, one for each file: its tables, how many records it has, and how many cells stop the result. */
export const stepsOf = (tables: Tables, troubles: Trouble[]) =>
  FILES.map((tab) => {
    const sheets: SheetKey[] = tab === 'org' ? ['org', 'entries'] : [tab]
    return {
      tab,
      sheets,
      count: tables[tab].length,
      left: troubles.filter((x) => x.severity === 'error' && sheets.includes(x.sheet)).length,
    }
  })
export const tabOf = (sheet: SheetKey): Tab => (sheet === 'entries' ? 'org' : sheet)

/** The controls of the SoA in the order that matters while filling it in: first the ones that change the result, then the rest by theme. */
export function controlGroups(tables: Tables) {
  const place = new Map(tables.controls.map((r, i) => [r['id'] ?? '', i])),
    used = new Set(usedControls(tables))
  return {
    used: [...used].map((id) => place.get(id)!),
    rest: ([5, 6, 7, 8] as const)
      .map((theme) => ({
        theme,
        rows: tables.controls.flatMap((r, i) => (r['id']?.startsWith(`A.${theme}.`) && !used.has(r['id']) ? [i] : [])),
      }))
      .filter((x) => x.rows.length),
  }
}

/** How a record reads in a list: what it is called, and the one thing to know about it. Empty while nothing is written. */
export function recordWords(tables: Tables, sheet: SheetKey, index: number, s: Strings, lang: Lang) {
  const row = tables[sheet][index] ?? {},
    cell = (key: string) => row[key] ?? '',
    name = (id: string) => (id ? nameOf(tables, id, lang) : ''),
    names = (list: string) => (list === 'all' ? s.data.all : s.list(listOf(list).map(name))),
    control = (id: string) => (id ? `${id} ${name(id) === id ? '' : name(id)}`.trim() : ''),
    word = (words: Record<string, string>, code: string) => words[code] ?? code
  const read = (title: string, about = '') => ({ title, about })
  switch (sheet) {
    case 'org':
    case 'entries':
      return read(textOf(row, 'name', lang), textOf(row, 'description', lang))
    case 'assets':
      return read(
        textOf(row, 'name', lang),
        s.list([word(s.records.types, cell('type')), word(s.records.classifications, cell('classification'))]),
      )
    case 'connections':
      return read(
        cell('from') || cell('to') ? s.data.way(name(cell('from')) || '…', name(cell('to')) || '…') : '',
        textOf(row, 'how', lang),
      )
    case 'controls':
      return read(control(cell('id')))
    case 'exceptions':
      return read(control(cell('control')), names(cell('assets')))
    case 'evidence':
      return read(control(cell('control')), textOf(row, 'type', lang))
    case 'risks':
      return read(textOf(row, 'title', lang), name(cell('asset')))
  }
}

/** Where a problem is: the row of the file it was read from, or the table and the name of the record. */
export function troublePlace(
  x: Trouble,
  tables: Tables,
  origins: Record<SheetKey, Origin[]> | undefined,
  s: Strings,
  lang: Lang,
): string {
  const sheet = SHEETS[x.sheet].title[lang],
    origin = x.row === null ? undefined : origins?.[x.sheet][x.row]
  if (origin) return s.data.place(origin.grid, origin.line)
  const name = x.row === null || x.sheet === 'org' ? '' : recordWords(tables, x.sheet, x.row, s, lang).title
  return name ? s.data.record(sheet, name) : s.data.under(sheet)
}

/** Where a record is written, for someone who wants to change it: a line of a file or a row of a workbook. Nowhere when it was filled in here. */
export function recordPlace(
  id: string,
  from: {
    where: Record<string, { file: string; line: number }>
    bundle?: string | undefined
    tables?: Tables | undefined
    origins?: Record<SheetKey, Origin[]> | undefined
  },
  s: Strings,
): string | null {
  if (id.startsWith('TRIAL-')) return s.results.trialRecord
  if (from.tables) {
    if (!from.origins) return null
    for (const sheet of Object.keys(from.tables) as SheetKey[]) {
      const row = from.tables[sheet].findIndex((r) => r['id'] === id),
        origin = row < 0 ? undefined : from.origins[sheet][row]
      if (origin) return s.data.place(origin.grid, origin.line)
    }
    return null
  }
  const place = from.where[id]
  return place ? `${from.bundle ?? place.file}:${place.line}` : null
}

/** The cells a form asks for in one record: the usual ones, and the ones few records need. Its number is never asked for. */
export function cellsOf(tables: Tables, sheet: SheetKey, index: number): { usual: Column[]; later: Column[] } {
  const row = tables[sheet][index] ?? {},
    id = row['id'] ?? '',
    own = isCustom(id)
  const columns = SHEETS[sheet].columns.filter(({ key }) => {
    if (key === 'id') return false
    if (sheet !== 'controls') return true
    if (key === 'title' || key === 'guard') return own
    // Only a control that detects has a response to measure.
    if (key === 'response_target_minutes') return own || CATALOG_BY_ID.get(id)?.guard === 'detect' || Boolean(row[key])
    return true
  })
  return { usual: columns.filter((c) => !c.later || own), later: columns.filter((c) => c.later && !own) }
}
/** Controls to choose from: the company's own, the ones that can stop an attacker, and the ones that only organise. */
export function controlChoices(tables: Tables) {
  const ids = tables.controls.map((r) => r['id'] ?? '')
  return {
    yours: ids.filter(isCustom),
    barriers: ids.filter((id) => !isCustom(id) && CATALOG_BY_ID.get(id)?.guard !== 'none'),
    organisational: ids.filter((id) => CATALOG_BY_ID.get(id)?.guard === 'none'),
  }
}

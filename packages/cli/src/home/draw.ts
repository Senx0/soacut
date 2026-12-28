import {
  addDays,
  OWNER,
  say,
  timelineBars,
  type Analysis,
  type ForecastEvent,
  type GuardResult,
  type Lang,
  type Messages,
  type Model,
  type Status,
  type Step,
  type TargetChange,
} from '@soacut/core'
import { cells, column, fit, wrap, type Color, type Paper, type Piece } from './look.ts'
import type { Texts } from './texts.ts'

const FILL: Record<Status, Color> = { open: 'path', unproven: 'doubt', closed: 'holds' }

/** The status as a small plate. The word is always there, so colour is never the only sign. */
export const badge = (paper: Paper, t: Messages, status: Status | 'absent' | 'removed'): Piece => [
  ` ${t.status(status)} `,
  {
    bg: status in FILL ? FILL[status as Status] : 'soft',
    fg: status === 'open' && paper.depth === 4 ? 'white' : 'ink', // the red of old terminals is dark
    bold: true,
  },
]
export const arrow = (paper: Paper) => (paper.rtl ? '←' : '→')

/** The name of the tool. It reads from the left in both languages. */
export const brand = (paper: Paper): Piece[] => {
  const name: Piece[] = [
    ['SOA', { fg: 'holds', bold: true }],
    ['CUT', { fg: 'path', bold: true }],
  ]
  return paper.rtl ? name.reverse() : name
}
/** The bar on top of every page: the name of the tool, the company, and the date of the result. */
export function strip(paper: Paper, company: string, date: string): string {
  const room = paper.room - 8 - cells(date) - 2,
    name = column(company, Math.max(0, room))
  return paper.line([...brand(paper), `  ${name}  `, [date, { fg: 'soft' }]], 'strip')
}

/** The bar under the wordmark: whose project this is, and where to find them. A window too narrow for it goes without. */
export function signature(paper: Paper, lang: Lang): string[] {
  const { name, linkedin } = OWNER,
    space = (by: string) => paper.room - cells(by + name + linkedin),
    by = [`${say(OWNER.by, lang)} `, ''].find((x) => space(x) >= 2)
  if (by === undefined) return []
  // An address reads from the left in both languages.
  const address = `\u2066${linkedin}\u2069`
  return [paper.line([[by, { fg: 'soft' }], [name, { bold: true }], ' '.repeat(space(by)), address], 'strip')]
}

/** A choice in a menu, or a title between choices. */
export interface Option<T> {
  value: T
  label: string | string[] // more than one: things that are chosen together
  note?: string
  status?: Status
  /** Another paper for this choice alone, written in its own way. */
  paper?: Paper
}
export type Row<T> = Option<T> | { heading: string }
export const isOption = <T>(row: Row<T>): row is Option<T> => 'value' in row

/** The choices, with the chosen one on a green bar and what it does. Long lists show the part around it. */
export function menu<T>(paper: Paper, t: Messages | null, rows: Row<T>[], chosen: number, height: number): string[] {
  const options = rows.filter(isOption),
    plates = options.some((o) => o.status),
    plate = plates ? Math.max(...(['open', 'unproven', 'closed'] as const).map((s) => cells(t!.status(s)))) + 4 : 0,
    widest = Math.max(0, ...options.flatMap((o) => o.label).map(cells)),
    // Notes stand beside the choices when all of them fit. When they do not, the note of the chosen one stands under them.
    noted = 5 + plate + widest + Math.max(0, ...options.map((o) => cells(o.note ?? ''))) <= paper.room,
    label = noted ? widest : paper.room - 3 - plate
  const notes = noted ? [] : options.map((o) => (o.note ? wrap(o.note, paper.room - 3) : [])),
    deep = Math.max(0, ...notes.map((x) => x.length)),
    under = deep
      ? [
          paper.line(),
          ...Array.from({ length: deep }, (_, i) => paper.line(['   ', [notes[chosen]?.[i] ?? '', { fg: 'soft' }]])),
        ]
      : [],
    room = height - under.length
  const several = options.some((o) => Array.isArray(o.label) && o.label.length > 1)
  let index = -1
  const blocks = rows.map((row, at) => {
    // An empty line before a title, and between choices that hold more than one thing.
    const space = at && (!isOption(row) || several) ? [paper.line()] : []
    if (!isOption(row))
      return { index: -1, lines: [...space, ...(row.heading ? paper.text(row.heading, { fg: 'soft' }) : [])] }
    index++
    const on = index === chosen,
      ground: Color = on ? 'wall' : 'night',
      pointer = paper.rtl ? '◄' : '►',
      parts = [row.label].flat().flatMap((x) => wrap(x, label))
    const lines = parts.map((text, i) => {
      const first = i === 0,
        mark: Piece[] = !plates
          ? []
          : row.status && first
            ? [badge(paper, t!, row.status), ' '.repeat(plate - cells(t!.status(row.status)) - 2)]
            : [' '.repeat(plate)]
      const note = first && noted && row.note ? `  ${row.note}` : '',
        used = 3 + plate + label + cells(note)
      return (row.paper ?? paper).line([
        [on && first ? ` ${pointer} ` : '   ', { bg: ground, bold: true }],
        ...mark.map((m): Piece => (typeof m === 'string' ? [m, { bg: ground }] : m)),
        [column(text, label), { bg: ground, bold: on }],
        [note, { bg: ground, fg: on ? 'white' : 'soft' }],
        [' '.repeat(Math.max(0, paper.room - used)), { bg: ground }],
      ])
    })
    return { index, lines: [...space, ...lines] }
  })
  const total = blocks.reduce((n, b) => n + b.lines.length, 0)
  if (total <= room) return [...blocks.flatMap((b) => b.lines), ...under]
  // Too long for the window: grow around the chosen one until the room is used.
  const at = blocks.findIndex((b) => b.index === chosen)
  let from = at,
    to = at,
    used = blocks[at]!.lines.length
  for (;;) {
    const above = blocks[from - 1],
      below = blocks[to + 1],
      down = below && (to - at <= at - from || !above) ? below : null,
      next = down ?? above
    if (!next || used + next.lines.length > room - 1) break
    used += next.lines.length
    if (down) to++
    else from--
  }
  while (blocks[to]!.index < 0) to-- // no title without its choices
  const hidden = (list: typeof blocks) => list.filter((b) => b.index >= 0).length,
    above = hidden(blocks.slice(0, from)),
    below = hidden(blocks.slice(to + 1))
  return [
    ...blocks.slice(from, to + 1).flatMap((b) => b.lines),
    paper.line([[`   ${above ? `▲ ${above}   ` : ''}${below ? `▼ ${below}` : ''}`, { fg: 'faint' }]]),
    ...under,
  ]
}

/**
 * The path from the entry to the target. Every control is a wall with its claim written on it. Where a control does not
 * count there is a gap, and the attacker's line goes through it. The line is solid while the path is open, broken once
 * something on it is unproven, and it stops at the wall that holds.
 */
export function drawPath(paper: Paper, t: Messages, x: Texts, model: Model, path: Step[]): string[] {
  const how = new Map(model.connections.map((c) => [c.id, say(c.how, t.lang)])),
    implemented = new Set(model.controls.filter((c) => c.status === 'implemented').map((c) => c.id)),
    short = 5,
    text = short + 5,
    wall = paper.room - text
  let line: Status | 'gone' = 'open'
  const mark = (): Piece =>
      line === 'open' ? ['█', { fg: 'path' }] : line === 'unproven' ? ['▄', { fg: 'doubt' }] : ' ',
    beside = (words: string, style: Exclude<Piece, string>[1]): string[] =>
      wrap(words, wall).map((w) => paper.line([' '.repeat(short + 2), mark(), '  ', [w, style]])),
    node = (id: string): string =>
      paper.line([
        ' '.repeat(short + 2),
        line === 'gone' ? ['○', { fg: 'faint' }] : ['●', { fg: line === 'open' ? 'path' : 'doubt' }],
        '  ',
        [fit(t.node(id), wall), { bold: true, fg: line === 'gone' ? 'soft' : 'white' }],
      ])
  const guard = (g: GuardResult): string[] => {
    const holds = g.level === 'holds',
      past = line === 'gone',
      ground: Color = past ? 'strip' : holds ? 'holds' : 'wall',
      ink = { bg: ground, fg: past ? 'soft' : holds ? 'ink' : 'white' } as const,
      claim = `${implemented.has(g.control) ? '√ ' : ''}${t.soaClaim(g.control)} `,
      name = ` ${g.control} ${t.control(g.control)}`,
      claimed = cells(name) + cells(claim) + 2 <= wall
    if (holds) line = 'gone'
    else if (g.level === 'unproven' && line === 'open') line = 'unproven'
    const gap: Piece[] = holds || past ? [['     ', ink]] : ['  ', mark(), '  ']
    return [
      paper.line([
        ['█'.repeat(short), { fg: ground }],
        ...gap,
        [claimed ? column(name, wall - cells(claim)) + claim : column(name, wall), { ...ink, bold: true }],
      ]),
      ...beside(t.reason(g), { fg: past ? 'faint' : holds ? 'soft' : g.level === 'unproven' ? 'doubt' : 'why' }),
    ]
  }
  return [
    node(path[0]!.from),
    ...path.flatMap((step) => [
      ...beside(how.get(step.connection)!, { fg: 'soft' }),
      ...step.guards.flatMap(guard),
      ...(step.guards.length ? [] : beside(x.path.noControl, { fg: 'why' })),
      node(step.to),
    ]),
  ]
}

/** How one target changes, in one line. */
export function changeLine(paper: Paper, t: Messages, x: Texts, c: TargetChange, width: number): string {
  const name: Piece = [`${column(t.node(c.asset), width)}  `, { bold: true }]
  return c.from === c.to || c.kind === 'weaker'
    ? paper.line([name, [x.timeline.weaker(c.margin_from ?? 0, c.margin_to ?? 0), { fg: 'soft' }]])
    : paper.line([name, badge(paper, t, c.from), ` ${arrow(paper)} `, badge(paper, t, c.to)])
}
export const nameWidth = (t: Messages, assets: string[]): number =>
  Math.min(30, Math.max(0, ...assets.map((a) => cells(t.node(a)))))

const DAY = 86_400_000
/** One bar for each target over the period, with the months above. */
export function drawBars(
  paper: Paper,
  t: Messages,
  now: Analysis,
  events: ForecastEvent[],
  days: number,
  airy: boolean,
): string[] {
  const names = nameWidth(
      t,
      now.targets.map((x) => x.asset),
    ),
    room = paper.room - names - 2,
    start = Date.parse(now.at),
    first = new Date(start),
    // ar alone may pick another calendar, so the calendar and the digits are named.
    month = new Intl.DateTimeFormat(t.lang === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB', {
      month: 'short',
      timeZone: 'UTC',
    })
  let months = ''
  for (let i = 1; ; i++) {
    const day = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1),
      place = Math.round(((day - start) / DAY / days) * room),
      name = month.format(day)
    if (place + cells(name) > room) break
    if (place >= cells(months) + (months ? 1 : 0)) months += ' '.repeat(place - cells(months)) + name
  }
  const glyph = (s: Status) => (paper.depth > 1 ? '█' : { open: '█', unproven: '▒', closed: '░' }[s])
  return [
    paper.line([' '.repeat(names + 2), [months, { fg: 'faint' }]]),
    ...timelineBars(now, events, days).flatMap((bar) => {
      let used = 0,
        done = 0
      const pieces = bar.segments.map((s): Piece => {
        done += s.share
        const size = Math.round(done * room) - used
        used += size
        return [glyph(s.status).repeat(Math.max(0, size)), { fg: FILL[s.status] }]
      })
      return [
        paper.line([[`${column(t.node(bar.asset), names)}  `, { bold: true }], ...pieces]),
        ...(airy ? [paper.line()] : []),
      ]
    }),
    paper.line([
      ' '.repeat(names + 2),
      [room > 20 ? column(now.at, room - 10) + addDays(now.at, days) : now.at, { fg: 'faint' }],
    ]),
  ]
}

/** How the written protection did, as one bar: what holds, what is unproven, what does not hold. */
export function drawClaims(paper: Paper, x: Texts, claims: Analysis['claims']): string[] {
  const parts = [
      ['holds', 'holds', '█'],
      ['unproven', 'doubt', '▒'],
      ['fails', 'path', '░'],
    ] as const,
    room = Math.min(paper.room, 60),
    shown = parts.filter(([level]) => claims[level])
  return [
    paper.line(
      shown.map(([level, color, glyph]): Piece => [
        (paper.depth > 1 ? '█' : glyph).repeat(Math.max(1, Math.round((claims[level] / claims.total) * room))),
        { fg: color },
      ]),
    ),
    paper.line(
      shown.flatMap(([level, color], i): Piece[] => [
        i ? '    ' : '',
        [String(claims[level]), { fg: color, bold: true }],
        ` ${x.result.levels[level](claims[level])}`,
      ]),
    ),
  ]
}

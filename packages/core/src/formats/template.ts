import { paperColumns, paperRows } from '../grids.ts'
import { isWordList, SHEET_KEYS, SHEETS, type CellKind, type SheetKey } from '../sheets.ts'
import { nameOf, type Tables } from '../tables.ts'
import type { Lang } from '../types.ts'
import { WORDS, type Word } from '../words.ts'
import { writeDocx, type DocBlock } from './docx.ts'
import type { Paper } from './paper.ts'
import { columnName, writeXlsx, type Cell, type Page, type Rule, type Style } from './xlsx.ts'

/** How wide a column is, in characters of Excel. Word shares the page out in the same proportions. */
const WIDTH: Partial<Record<CellKind, number>> = {
  id: 14,
  text: 34,
  date: 16,
  minutes: 18,
  yes: 11,
  level: 15,
  control: 30,
  controls: 26,
  assets: 32,
  scope: 32,
  node: 28,
  asset: 28,
}
const NARROW = 20
/** How many empty rows wait under the records. The SoA is complete, so it needs few. */
const READY: Record<SheetKey, number> = {
  org: 0,
  entries: 5,
  assets: 30,
  connections: 40,
  controls: 5,
  exceptions: 20,
  evidence: 40,
  risks: 20,
}
const styleOf = (kind: CellKind): Style =>
  kind === 'date' ? 'date' : kind === 'minutes' || kind === 'level' ? 'number' : 'cell'
const star = (label: string, required: boolean) => (required ? `${label} *` : label)
const title = (sheet: SheetKey, lang: Lang) => SHEETS[sheet].title[lang]
const quote = (name: string) => `'${name.replace(/'/g, "''")}'`

/** Rows above the records on every sheet: its title, what it holds, help for each column, and the headings. */
const TOP = 4,
  LIST_ROWS = 200

/** One workbook with a sheet for each table, drop-down lists wherever a choice exists, and a first sheet that explains it. */
export function workbook(tables: Tables, lang: Lang, s: Paper): Uint8Array {
  const rtl = lang === 'ar'
  const pages = SHEET_KEYS.map((sheet): Page => {
    const columns = paperColumns(sheet, tables),
      rows = paperRows(sheet, tables, lang),
      width = columns.length
    const wide = (text: string, style: Style): Cell[] => [
      { text, style },
      ...Array.from({ length: width - 1 }, (): Cell => ({ text: '', style })),
    ]
    const rules = columns.map(({ column, label }, i): Rule => {
      const { kind, help } = column,
        note = kind === 'controls' ? `${help[lang]}. ${s.several}` : help[lang],
        rule = { column: i, title: label[lang], note }
      if (isWordList(kind))
        return {
          ...rule,
          strict: true,
          list: `"${
            kind === 'level'
              ? '1,2,3,4,5'
              : Object.values<Word>(WORDS[kind])
                  .map((w) => w[lang])
                  .join(',')
          }"`,
        }
      const list = {
        node: 'Places',
        asset: 'Assets',
        assets: 'Assets',
        scope: 'Scopes',
        control: 'Controls',
        controls: 'Controls',
      }[kind as string]
      return list ? { ...rule, list } : rule
    })
    return {
      name: title(sheet, lang),
      rows: [
        wide(title(sheet, lang), 'title'),
        wide(SHEETS[sheet].about[lang], 'text'),
        columns.map(({ column }) => ({ text: column.help[lang], style: 'help' })),
        columns.map(({ column, key, label }) => ({
          text: star(label[lang], column.required && key === column.key),
          style: 'heading',
        })),
        ...rows.map((cells, r) =>
          cells.map((text, c): Cell => {
            const { key, column } = columns[c]!,
              given =
                sheet === 'controls' && (key === 'id' || key === 'title') && tables.controls[r]!['id']!.startsWith('A.')
            return { text, style: given ? 'fixed' : styleOf(column.kind) }
          }),
        ),
      ],
      widths: columns.map(({ column }) => WIDTH[column.kind] ?? NARROW),
      heights: { 0: 30, 1: 24, 2: 66, 3: 30 },
      merges: width > 1 ? [`A1:${columnName(width - 1)}1`, `A2:${columnName(width - 1)}2`] : [],
      frozen: TOP,
      records: { from: TOP, ready: READY[sheet], rules, styles: columns.map(({ column }) => styleOf(column.kind)) },
    }
  })

  const guide: Page = {
    name: s.guide,
    widths: [26, 100],
    heights: { 0: 34 },
    merges: ['A1:B1', 'A2:B2'],
    rows: [
      [
        { text: `SOACUT: ${s.guide}`, style: 'title' },
        { text: '', style: 'title' },
      ],
      [
        { text: s.intro, style: 'text' },
        { text: '', style: 'text' },
      ],
      [],
      [
        { text: s.sheet, style: 'heading' },
        { text: s.holds, style: 'heading' },
      ],
      ...SHEET_KEYS.map((k): Cell[] => [
        { text: title(k, lang), style: 'fixed' },
        { text: SHEETS[k].about[lang], style: 'cell' },
      ]),
      [],
      [
        { text: s.rulesTitle, style: 'heading' },
        { text: '', style: 'heading' },
      ],
      ...s.rules.map(([name, text]): Cell[] => [
        { text: name!, style: 'fixed' },
        { text: text!, style: 'cell' },
      ]),
    ],
  }

  // The names people type on one sheet are offered on the others. The lists follow along, because they are formulas.
  const range = (sheet: SheetKey, key: string) => {
    const column = columnName(paperColumns(sheet, tables).findIndex((c) => c.key === key))
    return `${quote(title(sheet, lang))}!$${column}$${TOP + 1}:$${column}$${TOP + LIST_ROWS}`
  }
  const entries = range('entries', 'name'),
    assets = range('assets', 'name'),
    places = [...tables.entries, ...tables.assets].map((r) => nameOf(tables, r['id']!, lang)),
    own = tables.assets.map((r) => nameOf(tables, r['id']!, lang)),
    controls = tables.controls.map((r) => [r['id']!, nameOf(tables, r['id']!, lang)].join(' '))
  const formula = (text: string | undefined, f: string): Cell => ({ text: text ?? '', formula: f, style: 'cell' })
  const lists: Page = {
    name: s.lists,
    hidden: true,
    widths: [30, 30, 30, 40],
    rows: [
      ['Places', 'Assets', 'Scopes', 'Controls'].map((text): Cell => ({ text, style: 'heading' })),
      ...Array.from({ length: LIST_ROWS }, (_, i): Cell[] => {
        const n = i + 1
        return [
          formula(
            places[i],
            `IF(${n}<=COUNTA(${entries}),INDEX(${entries},${n}),IF(${n}-COUNTA(${entries})<=COUNTA(${assets}),INDEX(${assets},${n}-COUNTA(${entries})),""))`,
          ),
          formula(own[i], `IF(${n}<=COUNTA(${assets}),INDEX(${assets},${n}),"")`),
          i === 0
            ? { text: s.all, style: 'cell' }
            : formula(own[i - 1], `IF(${i}<=COUNTA(${assets}),INDEX(${assets},${i}),"")`),
          { text: controls[i] ?? '', style: 'cell' },
        ]
      }),
    ],
  }
  const list = (column: string) => {
    const cells = `${quote(s.lists)}!$${column}$2`
    return `OFFSET(${cells},0,0,MAX(1,COUNTIF(${cells}:$${column}$${LIST_ROWS + 1},"?*")),1)`
  }
  return writeXlsx(
    [guide, ...pages, lists],
    { Assets: list('B'), Controls: list('D'), Places: list('A'), Scopes: list('C') },
    rtl,
  )
}

/** The same tables as a Word document, for people who would rather write than fill in a sheet. */
export function documentOf(tables: Tables, lang: Lang, s: Paper): Uint8Array {
  const blocks: DocBlock[] = [
    { type: 'title', text: `SOACUT: ${s.guide}` },
    { type: 'text', text: s.intro },
    ...s.rules.map(([name, text]): DocBlock => ({ type: 'item', level: 0, mark: '–', lead: name!, text: text! })),
  ]
  for (const sheet of SHEET_KEYS) {
    const columns = paperColumns(sheet, tables),
      rows = paperRows(sheet, tables, lang),
      spare = Math.min(READY[sheet], sheet === 'controls' ? 2 : 8)
    blocks.push(
      { type: 'heading', text: title(sheet, lang) },
      { type: 'text', text: SHEETS[sheet].about[lang] },
      {
        type: 'table',
        heads: columns.map(({ key, column, label }) => star(label[lang], column.required && key === column.key)),
        helps: columns.map(({ column }) => column.help[lang]),
        rows: [...rows, ...Array.from({ length: spare }, () => columns.map(() => ''))],
        widths: columns.map(({ column }) => Math.max(12, WIDTH[column.kind] ?? NARROW)),
      },
    )
  }
  return writeDocx(blocks, lang === 'ar', true)
}

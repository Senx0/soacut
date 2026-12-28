import { CATALOG, CATALOG_BY_ID } from './catalog.ts'
import { searchKey } from './search.ts'
import { inEnglish, isWordList, SHEET_KEYS, SHEETS, type Column, type SheetKey } from './sheets.ts'
import { isCustom, listOf, nameOf, nextId, textOf, type Row, type Tables } from './tables.ts'
import { WORDS, type Word } from './words.ts'
import type { Lang } from './types.ts'

/** A page of a workbook, a table of a document, or a CSV file: rows of plain text, the way a person sees them. */
export interface Grid {
  name: string
  rows: string[][]
  /** The file it came from, when there may be several. */
  file?: string
}
/** A column on paper. Records written in two languages get a second column for the English text. */
export interface PaperColumn {
  key: string
  column: Column
  label: Word
}

// ============ Tables to paper ============

const ALL: Word = { ar: 'الكل', en: 'All' }

export function paperColumns(sheet: SheetKey, tables: Tables): PaperColumn[] {
  return SHEETS[sheet].columns.flatMap((column): PaperColumn[] => {
    const { key, kind, label } = column,
      both = kind === 'text' && tables[sheet].some((r) => r[`${key}.en`])
    return [{ key, column, label }, ...(both ? [{ key: `${key}.en`, column, label: inEnglish(label) }] : [])]
  })
}

/** What a person reads in a cell: names instead of ids, words instead of codes. */
export function cellText({ key, kind }: Column, row: Row, tables: Tables, lang: Lang): string {
  const cell = row[key] ?? '',
    join = lang === 'ar' ? '، ' : ', '
  // A name that is used twice, or that holds a comma, would not lead back to its record.
  const name = (id: string): string => {
    const text = nameOf(tables, id, lang),
      same = [...tables.entries, ...tables.assets].filter((r) => textOf(r, 'name', lang) === text)
    return same.length > 1 || /[,،;؛]/.test(text) ? id : text
  }
  if (key === 'title')
    return cell || (isCustom(row['id'] ?? '') ? '' : (CATALOG_BY_ID.get(row['id'] ?? '')?.[lang] ?? ''))
  if (kind === 'level') return cell
  if (kind === 'yes') return cell ? (WORDS.yes[cell as 'yes']?.[lang] ?? cell) : WORDS.yes.no[lang]
  if (isWordList(kind)) return (WORDS[kind] as Record<string, Word>)[cell]?.[lang] ?? cell
  if (kind === 'scope' && cell === 'all') return ALL[lang]
  if (kind === 'node' || kind === 'asset') return cell && name(cell)
  if (kind === 'assets' || kind === 'scope') return listOf(cell).map(name).join(join)
  if (kind === 'control')
    return cell && [cell, nameOf(tables, cell, lang)].filter((x, i, all) => all.indexOf(x) === i).join(' ')
  if (kind === 'controls') return listOf(cell).join(join)
  return cell
}

/** One table as rows of text, without its heading. */
export const paperRows = (sheet: SheetKey, tables: Tables, lang: Lang): string[][] => {
  const columns = paperColumns(sheet, tables)
  return tables[sheet].map((row) =>
    columns.map(({ key, column }) => (key === column.key ? cellText(column, row, tables, lang) : (row[key] ?? ''))),
  )
}

// ============ Paper to tables ============

const DIGITS = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'
/** Marks that only steer the direction of text, and digits as this project writes them. */
const clean = (text: string): string =>
  text
    .replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
    .replace(/[٠-٩۰-۹]/g, (d) => String(DIGITS.indexOf(d) % 10))
    .replace(/[^\S\n]+/g, ' ')
    .trim()
const keyOf = (text: string): string =>
  searchKey(clean(text))
    .replace(/[*:؟?_.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/,
  YEAR_FIRST = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?:[T ][\d:.Z]*)?$/,
  /** Excel keeps a date as the number of days since the end of 1899. */
  SERIAL = /^(\d{5})(\.\d+)?$/
type DayOrder = 'day' | 'month' | null
const iso = (y: string, m: string, d: string) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
/**
 * 31/01/2027 can only be read one way, 01/02/2027 cannot. One clear date settles it for the whole file. When none does,
 * the text stays as it is, so the person is asked instead of getting a wrong date.
 */
function dayOrder(cells: string[]): DayOrder {
  const pairs = cells.flatMap((x) => {
      const m = SLASHED.exec(x)
      return m ? [[Number(m[1]), Number(m[2])] as const] : []
    }),
    day = pairs.some(([a]) => a > 12),
    month = pairs.some(([, b]) => b > 12)
  return day === month ? null : day ? 'day' : 'month'
}
function readDate(text: string, order: DayOrder): string {
  const y = YEAR_FIRST.exec(text)
  if (y) return iso(y[1]!, y[2]!, y[3]!)
  const s = SERIAL.exec(text)
  if (s) return new Date((Number(s[1]) - 25569) * 86_400_000).toISOString().slice(0, 10)
  const m = SLASHED.exec(text)
  if (!m) return text
  if (m[1] === m[2]) return iso(m[3]!, m[1]!, m[2]!)
  return order === 'day' ? iso(m[3]!, m[2]!, m[1]!) : order === 'month' ? iso(m[3]!, m[1]!, m[2]!) : text
}

const YES = new Set(['yes', 'نعم', 'true', '1', 'x', 'صح', '✓', '✔'].map(searchKey)),
  NO = new Set(['no', 'لا', 'false', '0', '-'].map(searchKey)),
  EVERY = new Set(['all', 'الكل', 'كل الاصول', 'all assets', 'كل شيء'].map(searchKey)),
  CODE = /X-[A-Za-z0-9-]+|(?<![\d.])(?:A\s?[.-]?\s?)?[5-8]\.\d{1,2}(?!\d|\.\d)/gi
const pieces = (text: string): string[] =>
  text
    .split(/[,،;؛\n|]/)
    .map((x) => x.trim())
    .filter(Boolean)
const unique = (list: string[]): string => [...new Set(list)].join(', ')
/** Is this the number of one control, and with a zero after it the number of another? */
export const losesZero = (text: string): boolean =>
  /^[5-8]\.\d$/.test(text) && CATALOG_BY_ID.has(`A.${text}`) && CATALOG_BY_ID.has(`A.${text}0`)

export interface Lookup {
  /** The id behind the name of an asset or an entry point, or nothing when no record, or more than one, has it. */
  node: (name: string) => string | undefined
  control: (name: string) => string | undefined
  assets: string[]
  order: DayOrder
}
/** What a person wrote, as the tables keep it. Text that means nothing here stays as it is, for the check to point at. */
export function readCell({ kind }: Column, raw: string, look: Lookup): string {
  const text = clean(raw),
    key = searchKey(text)
  // In a cell of its own, Excel turns 8.10 into the number 8.1. Which of the two was meant is for the person to say.
  if ((kind === 'control' || kind === 'controls') && losesZero(text)) return text
  const controls = (part: string): string[] => {
    const codes = part.match(CODE)
    return codes
      ? codes.map((x) => (/^x-/i.test(x) ? x.toUpperCase() : `A.${/[5-8]\.\d{1,2}$/.exec(x)![0]}`))
      : [look.control(part) ?? part]
  }
  const assets = () => {
    const whole = look.node(text)
    return whole ? [whole] : pieces(text).map((x) => look.node(x) ?? x)
  }
  if (!text) return ''
  switch (kind) {
    case 'yes':
      return YES.has(key) ? 'yes' : NO.has(key) ? '' : text
    case 'date':
      return readDate(text, look.order)
    case 'minutes':
      return /^(\d+)(?:\.0+)?(?: ?(?:د|دقيقه|دقائق|min|mins|minute|minutes)\.?)?$/.exec(key)?.[1] ?? text
    case 'level':
      return /^([1-5])(?:\.0+)?(?!\d)/.exec(text)?.[1] ?? text
    case 'node':
    case 'asset':
      return look.node(text) ?? text
    case 'scope':
      return EVERY.has(key) ? 'all' : unique(assets())
    case 'assets':
      return EVERY.has(key) ? look.assets.join(', ') : unique(assets())
    case 'control':
      // A record is about one control. If two are written the check asks, so that neither is lost.
      return unique(controls(text))
    case 'controls':
      return NO.has(key) ? '' : unique(pieces(text).flatMap(controls))
    default:
      if (!isWordList(kind)) return text.replace(/\s+/g, ' ')
      return (
        Object.entries<Word>(WORDS[kind]).find(([code, word]) =>
          [code, word.ar, word.en].some((x) => searchKey(x) === key),
        )?.[0] ?? text
      )
  }
}

/** Every heading that names a column: its label in both languages, and the name of the field. */
const HEADINGS = Object.fromEntries(
  SHEET_KEYS.map((sheet) => [
    sheet,
    new Map(
      SHEETS[sheet].columns.flatMap(({ key, label }) => [
        ...[label.ar, label.en, key].map((x) => [keyOf(x), key] as const),
        ...Object.values(inEnglish(label)).map((x) => [keyOf(x), `${key}.en`] as const),
      ]),
    ),
  ]),
) as Record<SheetKey, Map<string, string>>

interface Found {
  sheet: SheetKey
  head: number
  columns: (string | undefined)[]
}
/**
 * Which table a grid holds, by its headings. The name of the page only settles a tie, because people rename pages. One
 * heading is not enough without it: many lists that have nothing to do with this have a column for the company's name.
 */
function recognise({ name, rows }: Grid): Found | null {
  let best: (Found & { score: number }) | null = null
  const named = SHEET_KEYS.find((k) =>
    [k, SHEETS[k].title.ar, SHEETS[k].title.en].some((x) => keyOf(x) === keyOf(name)),
  )
  rows.slice(0, 12).forEach((cells, head) => {
    for (const sheet of SHEET_KEYS) {
      const columns = cells.map((x) => HEADINGS[sheet].get(keyOf(x))),
        hits = new Set(columns.filter((x) => x !== undefined)).size,
        score = hits + (named === sheet ? 0.5 : 0)
      if (hits >= (named === sheet ? 1 : 2) && score > (best?.score ?? 0)) best = { sheet, head, columns, score }
    }
  })
  return best
}

/** Where a record was written, to send someone back to it. line counts from 1, like the row numbers of Excel. */
export interface Origin {
  grid: string
  line: number
  file?: string
}
/** Columns with something in them that were not read, because the templates have no such heading. */
export interface Unread extends Origin {
  columns: string[]
}
export interface ReadTables {
  tables: Tables
  origins: Record<SheetKey, Origin[]>
  /** The tables that were in there, also the empty ones. */
  found: SheetKey[]
  unread: Unread[]
}

const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Reads the tables out of a workbook, a document, or CSV files. null when none of the templates' tables is in there. */
export function readGrids(grids: Grid[]): ReadTables | null {
  const tables = Object.fromEntries(SHEET_KEYS.map((k) => [k, []])) as unknown as Tables,
    origins = Object.fromEntries(SHEET_KEYS.map((k) => [k, []])) as unknown as Record<SheetKey, Origin[]>,
    found = new Set<SheetKey>(),
    unread: Unread[] = []
  for (const grid of grids) {
    const table = recognise(grid)
    if (!table) continue
    found.add(table.sheet)
    const from = (i: number): Origin => ({ grid: grid.name, line: i + 1, ...(grid.file ? { file: grid.file } : {}) }),
      columns = grid.rows[table.head]!.map(clean).filter(
        (name, c) =>
          name && !table.columns[c] && grid.rows.slice(table.head + 1).some((cells) => clean(cells[c] ?? '')),
      )
    if (columns.length) unread.push({ ...from(table.head), columns })
    grid.rows.forEach((cells, i) => {
      if (i <= table.head) return
      const row: Row = {}
      table.columns.forEach((key, c) => {
        const text = clean(cells[c] ?? '')
        if (key && text) row[key] = text
      })
      if (!Object.keys(row).length) return
      tables[table.sheet].push(row)
      origins[table.sheet].push(from(i))
    })
  }
  if (!found.size) return null
  // There is one company, also when nothing was written about it yet, or when it was written on two rows.
  tables.org.splice(0, Infinity, Object.assign({}, ...[...tables.org].reverse()))

  // Names first: every other table points at assets, entry points, and controls by what people call them.
  const taken = new Set<string>(),
    given = new Map<string, string>()
  for (const sheet of ['entries', 'assets'] as const)
    for (const row of tables[sheet]) {
      const wanted = slug(row['id'] ?? '')
      if (!wanted) continue
      if (row['id'] !== wanted) given.set(searchKey(row['id']!), wanted)
      row['id'] = wanted
      taken.add(wanted)
    }
  for (const sheet of ['entries', 'assets'] as const)
    for (const row of tables[sheet]) {
      if (row['id']) continue
      const name = row['name.en'] ?? row['name'] ?? '',
        wanted = /[\u0600-\u06ff]/.test(name) ? '' : slug(name)
      row['id'] = wanted && !taken.has(wanted) ? wanted : nextId(tables, sheet)
      if (sheet === 'entries' && !taken.has('internet') && keyOf(name) === keyOf('الإنترنت')) row['id'] = 'internet'
      taken.add(row['id'])
    }
  const names = new Map<string, string | null>()
  for (const row of [...tables.entries, ...tables.assets])
    for (const text of new Set([row['name'], row['name.en']].filter((x) => x !== undefined).map(searchKey)))
      names.set(text, names.has(text) ? null : row['id']!)
  const controls = new Map(CATALOG.flatMap((c) => [c.ar, c.en].map((x) => [searchKey(x), c.id] as const))),
    dates = SHEET_KEYS.flatMap((sheet) =>
      SHEETS[sheet].columns.filter((c) => c.kind === 'date').flatMap((c) => tables[sheet].map((r) => r[c.key] ?? '')),
    )
  const look: Lookup = {
    node: (name) => {
      const key = searchKey(name)
      return taken.has(name) ? name : (names.get(key) ?? given.get(key))
    },
    control: (name) => controls.get(searchKey(name)),
    assets: tables.assets.map((r) => r['id']!),
    order: dayOrder(dates),
  }
  for (const row of tables.controls)
    row['id'] &&= readCell({ ...SHEETS.controls.columns[0]!, kind: 'control' }, row['id'], look)
  for (const row of tables.controls)
    if (isCustom(row['id'] ?? '') && row['title']) controls.set(searchKey(row['title']), row['id']!)
    else delete row['title']

  for (const sheet of SHEET_KEYS)
    for (const row of tables[sheet])
      for (const column of SHEETS[sheet].columns)
        if (column.kind !== 'id' && row[column.key]) row[column.key] = readCell(column, row[column.key]!, look)
  // Numbers last, so a new record never takes a number that is written further down.
  for (const sheet of ['connections', 'exceptions', 'evidence', 'risks'] as const) {
    const prefix = { connections: 'C', exceptions: 'EX', evidence: 'EV', risks: 'R' }[sheet]
    for (const row of tables[sheet]) {
      const digits = new RegExp(`^(?:${prefix})?[\\s-]*(\\d+)$`, 'i').exec(row['id'] ?? '')?.[1]
      if (digits) row['id'] = `${prefix}-${digits.padStart(2, '0')}`
    }
    for (const row of tables[sheet]) row['id'] ||= nextId(tables, sheet)
  }
  return { tables, origins, found: [...found], unread }
}

import { parse, stringify } from 'yaml'
import { CATALOG, CATALOG_BY_ID } from './catalog.ts'
import { addDays, byId } from './engine.ts'
import { loadIsms, SHAPE, type LoadResult, type Problem } from './load.ts'
import { searchKey } from './search.ts'
import { isWordList, SHEET_KEYS, SHEETS, type Column, type SheetKey } from './sheets.ts'
import { NOT_SET, WORDS, type Word } from './words.ts'
import type { Lang } from './types.ts'

/**
 * The seven files as tables, for people who do not write YAML. Excel, Word, and CSV files are read into these, and the
 * forms of the site edit them. Every cell is text: an id, a word from WORDS, a date, or a list with ", " between its items.
 */
export type Row = Record<string, string>
export type Tables = Record<SheetKey, Row[]>
/** Where a line of a written file came from. */
export interface Spot {
  sheet: SheetKey
  row: number
  column: string
}
/** A problem in words for someone who sees tables, not files. Without a row it is about the table as a whole. */
export interface Trouble {
  severity: Problem['severity']
  code: string
  sheet: SheetKey
  row: number | null
  column: string | null
  text: Word
}

type Loose = Record<string, unknown>
const isLoose = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v)
const asText = (v: unknown): string => (v === null || v === undefined ? '' : String(v))
export const listOf = (cell: string | undefined): string[] => (cell ? cell.split(', ').filter(Boolean) : [])
export const isCustom = (control: string): boolean => control.startsWith('X-')

/** The name of a record in this language, whatever the files give. */
export const textOf = (row: Row, key: string, lang: Lang): string =>
  (lang === 'en' ? row[`${key}.en`] || row[key] : row[key]) ?? ''
/** An asset, an entry point, or a control, the way a person would call it. */
export function nameOf(tables: Tables, id: string, lang: Lang): string {
  const control = CATALOG_BY_ID.get(id)
  if (control) return control[lang]
  const [row, key] = isCustom(id)
    ? [tables.controls.find((r) => r['id'] === id), 'title']
    : [[...tables.entries, ...tables.assets].find((r) => r['id'] === id), 'name']
  return (row && textOf(row, key, lang)) || id
}

// ============ Files to tables ============

function rowOf(columns: Column[], record: Loose): Row {
  const row: Row = {}
  for (const { key, kind, required } of columns) {
    const [field, part] = key.split('.') as [string, string?],
      outer = record[field],
      value = part ? (isLoose(outer) ? outer[part] : undefined) : outer
    if (kind === 'text' && isLoose(value)) {
      row[key] = asText(value['ar'])
      row[`${key}.en`] = asText(value['en'])
    } else if (Array.isArray(value)) row[key] = value.map(asText).join(', ')
    else if (kind === 'yes') row[key] = value === true ? 'yes' : ''
    else row[key] = asText(value)
    if (!required && Object.values(NOT_SET).includes(row[key]!)) row[key] = ''
  }
  return row
}

/** The records of the seven files as tables. Anything the files get wrong is for loadIsms to say, not for this. */
export function tablesOf(files: Record<string, string>): Tables {
  const read = (name: string): unknown => {
    try {
      return parse(files[`${name}.yaml`] ?? '')
    } catch {
      return null
    }
  }
  const org = read('org'),
    company = isLoose(org) ? org : {}
  const tables = {} as Tables
  for (const key of SHEET_KEYS) {
    const list = key === 'org' ? [company] : key === 'entries' ? company['entry_points'] : read(key)
    tables[key] = (Array.isArray(list) ? list : []).filter(isLoose).map((r) => rowOf(SHEETS[key].columns, r))
  }
  return tables
}

// ============ Tables to files ============

const fileKey = (sheet: SheetKey) => SHEETS[sheet].file.replace('.yaml', '') as keyof typeof SHAPE
const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()
const quoted = (text: string): string => stringify(oneLine(text), { lineWidth: 0 }).trimEnd()
/** Inside brackets a comma would start the next item. */
const inside = (text: string): string => (/[,[\]{}]/.test(text) ? JSON.stringify(oneLine(text)) : quoted(text))
const number = (text: string): string => (/^\d+$/.test(text) ? String(Number(text)) : quoted(text))

/** Whether the file itself may leave this field out. */
const mayMiss = (sheet: SheetKey, key: string): boolean =>
  sheet === 'entries' ? key === 'description' : Object.hasOwn(SHAPE[fileKey(sheet)], `${key}?`)

/** One cell as a line of its file, or null when there is nothing to write. */
function written({ key, kind, required }: Column, row: Row, sheet: SheetKey, lang: Lang): string | null {
  const cell = row[key] ?? '',
    english = row[`${key}.en`],
    field = key.split('.')[0]!
  if (field !== key) {
    // Both numbers of a score share a line, so the second one is written with the first.
    if (!key.endsWith('.likelihood')) return null
    const score = (part: string) => number(row[`${field}.${part}`] ?? '')
    return `${field}: { likelihood: ${score('likelihood')}, impact: ${score('impact')} }`
  }
  if (sheet === 'controls' && (key === 'title' || key === 'guard') && !isCustom(row['id'] ?? '')) return null
  if (!cell) {
    if (mayMiss(sheet, key)) return null
    if (kind === 'controls') return `${key}: []`
    // Left empty, a field someone must fill in is a problem with a line of its own.
    return required || key === 'id' ? `${key}:` : `${key}: ${quoted(NOT_SET[lang])}`
  }
  if (kind === 'yes') return `${key}: ${cell === 'yes' ? 'true' : quoted(cell)}`
  if (kind === 'text' && english) return `${key}: { ar: ${inside(cell)}, en: ${inside(english)} }`
  if (kind === 'minutes') return `${key}: ${number(cell)}`
  if (kind === 'controls' || kind === 'assets' || (kind === 'scope' && cell !== 'all'))
    return `${key}: [${listOf(cell).map(inside).join(', ')}]`
  return `${key}: ${quoted(cell)}`
}

/** The notes at the top of each file: what it holds, and what every field takes. */
function notes(sheet: SheetKey, lang: Lang): string[] {
  const { title, about, columns } = SHEETS[sheet]
  return [
    `# ${title[lang]}: ${about[lang]}`,
    ...columns
      .filter((c) => c.key !== 'id')
      .map(({ key, kind, label, help }) => {
        const words =
          kind === 'yes'
            ? 'true'
            : isWordList(kind) && kind !== 'level'
              ? Object.entries<Word>(WORDS[kind])
                  .map(([code, word]) => `${code} = ${word[lang]}`)
                  .join(lang === 'ar' ? '، ' : ', ')
              : kind === 'scope'
                ? 'all'
                : ''
        return `#   ${key}: ${label[lang]}${/[؟?]$/.test(label[lang]) ? '' : '.'} ${help[lang]}${words && ` (${words})`}`
      }),
  ]
}

/** The seven files, one field on each line, and where every line came from. */
export function filesOf(
  tables: Tables,
  lang: Lang,
): { files: Record<string, string>; spots: Record<string, (Spot | undefined)[]> } {
  const files: Record<string, string> = {},
    spots: Record<string, (Spot | undefined)[]> = {}
  for (const sheet of SHEET_KEYS) {
    const { file, columns } = SHEETS[sheet],
      from = (spots[file] ??= [undefined]),
      lines: string[] = []
    const put = (text: string, spot?: Spot) => {
      lines.push(text)
      from.push(spot)
    }
    for (const line of notes(sheet, lang)) put(line)
    if (sheet === 'entries') put('entry_points:')
    const indent = sheet === 'entries' ? '  ' : '',
      ordered = [...columns].sort((a, b) => Number(b.key === 'id') - Number(a.key === 'id'))
    tables[sheet].forEach((row, i) => {
      let first = sheet !== 'org'
      for (const column of ordered) {
        const text = written(column, row, sheet, lang)
        if (text === null) continue
        // Of the two numbers of a score, point at the one that is wrong.
        const pair = column.key.replace('.likelihood', '.impact'),
          wrong = pair !== column.key && /^[1-5]$/.test(row[column.key] ?? '') && !/^[1-5]$/.test(row[pair] ?? '')
        const name = first && sheet === 'controls' ? CATALOG_BY_ID.get(row['id'] ?? '')?.[lang] : undefined
        put(`${indent}${sheet === 'org' ? '' : first ? '- ' : '  '}${text}${name ? ` # ${name}` : ''}`, {
          sheet,
          row: i,
          column: wrong ? pair : column.key,
        })
        first = false
      }
    })
    if (!tables[sheet].length) put(sheet === 'entries' ? '  []' : '[]')
    files[file] = `${files[file] ?? ''}${lines.join('\n')}\n`
  }
  return { files, spots }
}

// ============ Problems in plain words ============

const label = (sheet: SheetKey, key: string): Word => SHEETS[sheet].columns.find((c) => c.key === key)!.label
const both = (make: (lang: Lang) => string): Word => ({ ar: make('ar'), en: make('en') })

/** A problem of the files in the words of the tables. Most name the cell to fill in and what it takes. */
function inWords(p: Problem, spot: Spot | undefined, tables: Tables): Word {
  const row = spot ? tables[spot.sheet][spot.row]! : {},
    column = spot && SHEETS[spot.sheet].columns.find((c) => c.key === spot.column),
    cell = (spot && row[spot.column]) ?? ''
  switch (p.code) {
    case 'NO_TARGET':
      return {
        ar: `اختر هدفاً واحداً على الأقل: «نعم» في خانة «${label('assets', 'crown_jewel').ar}» عند أهم أصل`,
        en: `Choose at least one target: “Yes” under “${label('assets', 'crown_jewel').en}” for the asset that matters most`,
      }
    case 'NO_RESPONSE_TARGET': {
      const id = listOf(cell).find((x) => p.message.en.startsWith(`${x} `)) ?? cell,
        target = label('controls', 'response_target_minutes')
      return {
        ar: `الضابط ${id} يكشف ولا يمنع، فاكتب له «${target.ar}» في الضوابط`,
        en: `${id} detects rather than blocks, so give it a “${target.en}” under Controls`,
      }
    }
    case 'MISSING_FIELD':
      return {
        ar: `الضابط الخاص بكم يحتاج «${label('controls', 'title').ar}» و «${label('controls', 'guard').ar}»`,
        en: `A control of your own needs “${label('controls', 'title').en}” and “${label('controls', 'guard').en}”`,
      }
    case 'BAD_DATES':
      return {
        ar: `تاريخ «${column!.label.ar}» يأتي قبل البداية. راجع التاريخين`,
        en: `“${column!.label.en}” comes before the start. Check both dates`,
      }
    case 'USELESS_EXCEPTION':
      return {
        ar: `${row['id']}: الضابط ${row['control']} لا يغطي كل الأصول المكتوبة هنا أصلاً، فلا أثر للاستثناء على ما لا يغطيه`,
        en: `${row['id']}: ${row['control']} does not cover every asset named here anyway, so the exception has no effect on the others`,
      }
    case 'ISOLATED_TARGET':
      return {
        ar: `لا توصل أي وصلة إلى الهدف «${textOf(row, 'name', 'ar')}». أضف الطرق إليه قبل أن تعتبره مغلقاً`,
        en: `No connection leads to the target “${textOf(row, 'name', 'en')}”. Add the ways to it before you trust “closed”`,
      }
    case 'BAD_VALUE':
    case 'UNKNOWN_REF':
      break
    default:
      return p.message
  }
  // Only the list of entry points has no cell of its own.
  if (!column)
    return p.file === 'org.yaml'
      ? { ar: 'أضف نقطة دخول واحدة على الأقل، مثل الإنترنت', en: 'Add at least one entry point, such as the internet' }
      : p.message

  const { kind } = column,
    quote = { ar: `«${column.label.ar}»`, en: `“${column.label.en}”` }
  if (!cell && !isWordList(kind) && kind !== 'date')
    return kind === 'text' || kind === 'string' || kind === 'id'
      ? { ar: `اكتب ${quote.ar}`, en: `Write “${column.label.en}”` }
      : { ar: `اختر ${quote.ar}`, en: `Choose ${quote.en}` }
  if (kind === 'date')
    return { ar: `اكتب ${quote.ar} بالميلادي، هكذا: \u200e2027-01-31`, en: `Write ${quote.en} like this: 2027-01-31` }
  if (kind === 'minutes') return { ar: `اكتب ${quote.ar} رقماً صحيحاً`, en: `Write ${quote.en} as a whole number` }
  if (isWordList(kind))
    return both((lang) => {
      const words = Object.values<Word>(WORDS[kind]).map((w) => w[lang])
      return lang === 'ar' ? `اختر ${quote.ar} من: ${words.join('، ')}` : `Choose ${quote.en} from: ${words.join(', ')}`
    })
  const ids = (rows: Row[]) => rows.map((r) => r['id'] ?? ''),
    entry = new Set(ids(tables.entries)),
    ofControls = kind === 'control' || kind === 'controls',
    known = new Set(
      ids(ofControls ? tables.controls : kind === 'node' ? [...tables.entries, ...tables.assets] : tables.assets),
    ),
    wrong = kind === 'id' || cell === 'all' ? undefined : listOf(cell).find((x) => !known.has(x))
  if (/^[5-8]\.\d$/.test(cell))
    return {
      ar: `اكتب رقم الضابط كاملاً: A.${cell} أو A.${cell}0، لأن Excel يحذف الصفر الأخير`,
      en: `Write the control’s number in full, A.${cell} or A.${cell}0, because Excel drops a zero at the end`,
    }
  if ((kind === 'control' || spot.sheet === 'controls') && listOf(cell).length > 1)
    return {
      ar: `اكتب ضابطاً واحداً في كل صف، وهنا أكثر من واحد: ${listOf(cell).join('، ')}`,
      en: `Write one control in each row, here there are several: ${cell}`,
    }
  if (!wrong) return p.message
  if (ofControls)
    return { ar: `لا يوجد ضابط بهذا الرقم: ${wrong}`, en: `There is no control with this number: ${wrong}` }
  const same = [...tables.entries, ...tables.assets].filter((r) =>
    [r['name'], r['name.en']].some((x) => x !== undefined && searchKey(x) === searchKey(wrong)),
  )
  if (same.length > 1)
    return {
      ar: `أكثر من سجل بهذا الاسم: ${wrong}. غيّر أحد الأسماء، أو اكتب الرمز بدل الاسم`,
      en: `More than one record has this name: ${wrong}. Change one of the names, or write the id in place of the name`,
    }
  return entry.has(wrong)
    ? both((lang) =>
        lang === 'ar'
          ? `«${nameOf(tables, wrong, lang)}» نقطة دخول، والمطلوب هنا أصل`
          : `“${nameOf(tables, wrong, lang)}” is an entry point, an asset is needed here`,
      )
    : {
        ar: `لا يوجد أصل بهذا الاسم: ${wrong}. أضفه في الأصول أولاً`,
        en: `There is no asset with this name: ${wrong}. Add it under Assets first`,
      }
}

export interface Checked {
  files: Record<string, string>
  result: LoadResult
  troubles: Trouble[]
}
/** Writes the files, opens them the way every other file is opened, and says what is wrong in terms of the tables. */
export function checkTables(tables: Tables, lang: Lang): Checked {
  const { files, spots } = filesOf(tables, lang),
    result = loadIsms(files)
  const troubles = result.problems.map((p): Trouble => {
    const spot = spots[p.file]?.[p.line],
      whole = p.file === 'org.yaml' ? 'entries' : (p.file.replace('.yaml', '') as SheetKey)
    return {
      severity: p.severity,
      code: p.code,
      sheet: spot?.sheet ?? whole,
      row: spot?.row ?? null,
      column: p.code === 'MISSING_FIELD' ? 'title' : (spot?.column ?? null),
      text: inWords(p, spot, tables),
    }
  })
  // The files are only checked for a target once every field is right. A form should not hold that back.
  if (!tables.assets.some((r) => r['crown_jewel'] === 'yes') && !troubles.some((x) => x.code === 'NO_TARGET')) {
    const noTarget: Problem = {
      severity: 'error',
      code: 'NO_TARGET',
      file: 'assets.yaml',
      line: 1,
      message: { ar: '', en: '' },
    }
    troubles.push({
      severity: 'error',
      code: 'NO_TARGET',
      sheet: 'assets',
      row: null,
      column: null,
      text: inWords(noTarget, undefined, tables),
    })
  }
  return { files, result, troubles }
}

// ============ Changing tables ============

const PREFIX: Partial<Record<SheetKey, string>> = {
  entries: 'entry-',
  assets: 'asset-',
  connections: 'C-',
  controls: 'X-',
  exceptions: 'EX-',
  evidence: 'EV-',
  risks: 'R-',
}
/** The next free number: C-07 after C-06, asset-3 after asset-2. */
export function nextId(tables: Tables, sheet: SheetKey): string {
  const prefix = PREFIX[sheet]!,
    taken = tables[sheet].map((r) => r['id'] ?? '').filter((id) => id.startsWith(prefix))
  const last = Math.max(0, ...taken.map((id) => Number(id.slice(prefix.length))).filter((n) => Number.isInteger(n)))
  return `${prefix}${/[A-Z]/.test(prefix) ? String(last + 1).padStart(2, '0') : last + 1}`
}

/** A new record with what can be known: its number, and a first guess that is plain to see and easy to change. */
export function newRow(tables: Tables, sheet: SheetKey, today: string): Row {
  const id = sheet === 'org' ? {} : { id: nextId(tables, sheet) }
  switch (sheet) {
    case 'assets':
      return { ...id, name: '', type: 'application', classification: 'internal' }
    case 'controls':
      return { ...id, title: '', status: 'planned', scope: 'all', guard: 'block' }
    case 'exceptions':
      return { ...id, control: '', assets: '', approved_on: today, expires_on: addDays(today, 90) }
    case 'evidence':
      return { ...id, control: '', assets: 'all', collected_on: today, valid_until: addDays(today, 365) }
    case 'risks':
      return { ...id, title: '', asset: '', treatment: 'modify' }
    default:
      return id
  }
}
const without = (cell: string | undefined, id: string): string =>
  cell === 'all'
    ? 'all'
    : listOf(cell)
        .filter((x) => x !== id)
        .join(', ')

/** Takes a record out, and with it whatever only made sense because of it: the ways to an asset, the evidence of a control. */
export function removeRow(tables: Tables, sheet: SheetKey, index: number): Tables {
  const id = tables[sheet][index]?.['id'],
    rest: Tables = { ...tables, [sheet]: tables[sheet].filter((_, i) => i !== index) }
  if (!id || (sheet !== 'assets' && sheet !== 'entries' && sheet !== 'controls')) return rest
  const lists = (rows: Row[], key: string): Row[] => rows.map((r) => ({ ...r, [key]: without(r[key], id) }))
  if (sheet === 'controls') {
    const others = (rows: Row[]) => rows.filter((r) => r['control'] !== id)
    return {
      ...rest,
      connections: lists(rest.connections, 'guarded_by'),
      exceptions: lists(others(rest.exceptions), 'compensating'),
      evidence: others(rest.evidence),
      risks: lists(rest.risks, 'controls'),
    }
  }
  return {
    ...rest,
    connections: rest.connections.filter((r) => r['from'] !== id && r['to'] !== id),
    controls: lists(rest.controls, 'scope'),
    exceptions: lists(rest.exceptions, 'assets').filter((r, i) => r['assets'] || !rest.exceptions[i]!['assets']),
    evidence: lists(rest.evidence, 'assets').filter((r, i) => r['assets'] || !rest.evidence[i]!['assets']),
    risks: rest.risks.filter((r) => r['asset'] !== id),
  }
}

/** An empty company: the internet to start from, and every Annex A control waiting for its status. */
export function emptyTables(lang: Lang): Tables {
  return {
    org: [{ name: '', scope: '', as_of: '' }],
    entries: [{ id: 'internet', name: lang === 'ar' ? 'الإنترنت' : 'Internet' }],
    assets: [],
    connections: [],
    controls: CATALOG.map((c) => ({ id: c.id, status: 'planned', scope: 'all', owner: '', why: '' })),
    exceptions: [],
    evidence: [],
    risks: [],
  }
}

/** Controls that some path, exception, or piece of evidence relies on, in order. The rest of the SoA changes no result. */
export function usedControls(tables: Tables): string[] {
  const used = new Set([
    ...tables.connections.flatMap((r) => listOf(r['guarded_by'])),
    ...tables.exceptions.flatMap((r) => [r['control'] ?? '', ...listOf(r['compensating'])]),
    ...tables.evidence.map((r) => r['control'] ?? ''),
    ...tables.controls.flatMap((r) => (isCustom(r['id'] ?? '') ? [r['id']!] : [])),
  ])
  return tables.controls
    .map((r) => r['id'] ?? '')
    .filter((id) => used.has(id))
    .sort(byId)
}

import { splitBundle } from '../bundle.ts'
import type { Origin } from '../grids.ts'
import { loadIsms, type Place, type Problem } from '../load.ts'
import { SHEET_KEYS, SHEETS, type SheetKey } from '../sheets.ts'
import { checkTables } from '../tables.ts'
import type { Lang, Model } from '../types.ts'
import type { Picked } from '../wanted.ts'
import { decodeText, lostLetters } from './csv.ts'
import { ending, folderOf, loosen, nameOf, openLoose, openPicked, type Refusal } from './index.ts'

/** Where something is written: a line of a text file, or a row of a table. Line 0 is the file or the table as a whole. */
export interface Written extends Place {
  table?: string
}
/** Something wrong, where the person who wrote it will find it. */
export interface Remark extends Problem {
  table?: string
}
/** A company out of any file, with its places in the terms of that file. */
export interface Company {
  /** The seven files. When the company came in tables, these were written from them. */
  files: Record<string, string>
  model: Model
  where: Record<string, Written>
  warnings: Remark[]
  /** Whether it came in tables. If so, its places are rows, and nobody ever saw the seven files. */
  tables: boolean
}
/** The file or the page that something is written in. */
function pageOf({ file, table }: Written, lang: Lang, several: boolean): string {
  const name = nameOf(file)
  // A CSV file is one table, called like the file.
  if (table === undefined || name.startsWith(`${table}.`)) return name
  return several && file ? `${name}${lang === 'ar' ? '، ' : ', '}${table}` : table
}

export type Reading =
  | ({ ok: true } & Company)
  | { ok: false; reason: Refusal | 'severalInside' | 'protected' }
  | { ok: false; reason: 'problems'; problems: Remark[] }

/** Where something is written, in words. The file is named only when there may be more than one. */
export function placeOf(written: Written, lang: Lang, several = false): string {
  const p = (ar: string, en: string) => (lang === 'ar' ? ar : en),
    { line, table } = written,
    called = pageOf(written, lang, several)
  if (table === undefined) return line ? p(`${called}، السطر ${line}`, `${called}, line ${line}`) : called
  return line ? p(`${called}، الصف ${line}`, `${called}, row ${line}`) : p(`جدول «${called}»`, `The table “${called}”`)
}

/** Office keeps a file with a password in its old container, which starts with these bytes. So do the formats from before 2007. */
const PROTECTED = [0xd0, 0xcf, 0x11, 0xe0]
const isProtected = ({ path, bytes }: Picked): boolean =>
  /^(xls[xm]|docx)$/.test(ending(path)) && PROTECTED.every((x, i) => bytes[i] === x)

/** Reads the seven files as they are. bundle is the one file that held them all. */
export function openFiles(files: Record<string, string>, bundle?: string): Reading {
  const { model, problems, where } = loadIsms(files),
    named = <T extends Place>(x: T): T => (bundle ? { ...x, file: bundle } : x)
  if (!model) return { ok: false, reason: 'problems', problems: problems.map(named) }
  return {
    ok: true,
    files,
    model,
    where: Object.fromEntries(Object.entries(where).map(([id, x]) => [id, named(x)])),
    warnings: problems.map(named),
    tables: false,
  }
}

/** Without these there is no result to give. The other three say so when they are missing, and the result stands without them. */
const NEEDED: SheetKey[] = ['org', 'entries', 'assets', 'connections', 'controls']

/**
 * Reads one company out of the files that hold it. A table that is not there, and a column with another heading, are said
 * out loud: a company whose connections were never read would look closed.
 */
export function openCompany(picked: Picked[], lang: Lang): Reading {
  const loose = loosen(picked)
  if (!loose.ok) return loose
  // Files that were picked together belong together. What is inside a zip file was picked by nobody.
  const inside = picked.length === 1 && ending(picked[0]!.path) === 'zip' ? loose.files : [],
    folders = inside.filter((x) => nameOf(x.path) === 'org.yaml').length
  if (folders + sortFiles(inside.map(partsOf)).companies.length > 1) return { ok: false, reason: 'severalInside' }
  const opened = openLoose(loose.files)
  if (!opened.ok)
    return opened.reason === 'broken' && loose.files.some(isProtected) ? { ok: false, reason: 'protected' } : opened
  if (opened.files) return openFiles(opened.files, loose.files.find((x) => nameOf(x.path) === opened.bundle)?.path)

  const { tables, origins, found, unread } = opened,
    files = [...new Set(SHEET_KEYS.flatMap((k) => origins[k].map((x) => x.file ?? '')))],
    file = files.length === 1 ? files[0]! : picked.length === 1 ? picked[0]!.path : ''
  const at = ({ grid, line, file = '' }: Origin): Written => ({ file, line, table: grid }),
    whole = (sheet: SheetKey): Written => ({ file, line: 0, table: SHEETS[sheet].title[lang] })
  const missing = SHEET_KEYS.filter((k) => !found.includes(k)).map((k): Remark => {
    const needed = NEEDED.includes(k)
    return {
      severity: needed ? 'error' : 'warning',
      code: 'MISSING_TABLE',
      ...whole(k),
      message: needed
        ? {
            ar: 'لم أجد هذا الجدول. إذا كان في الملف فأرجع عناوين أعمدته كما كانت في القالب',
            en: 'This table was not found. If it is in the file, give its columns the headings they have in the template',
          }
        : {
            ar: 'لم أجد هذا الجدول، فحُسبت النتيجة بدونه',
            en: 'This table was not found, so the result was worked out without it',
          },
    }
  })
  if (missing.some((x) => x.severity === 'error')) return { ok: false, reason: 'problems', problems: missing }

  const { files: written, result, troubles } = checkTables(tables, lang),
    remarks = troubles.map((x): Remark => {
      const origin = x.row === null ? undefined : origins[x.sheet][x.row]
      return { severity: x.severity, code: x.code, message: x.text, ...(origin ? at(origin) : whole(x.sheet)) }
    })
  if (!result.model) return { ok: false, reason: 'problems', problems: [...remarks, ...missing] }
  return {
    ok: true,
    files: written,
    model: result.model,
    where: Object.fromEntries(
      SHEET_KEYS.flatMap((k) =>
        tables[k].flatMap((row, i): [string, Written][] => (row['id'] ? [[row['id'], at(origins[k][i]!)]] : [])),
      ),
    ),
    warnings: [
      ...missing,
      ...remarks,
      ...SHEET_KEYS.flatMap((k): Remark[] => {
        const places = [...new Set(origins[k].map((x) => pageOf(at(x), lang, files.length > 1)))]
        return places.length < 2
          ? []
          : [
              {
                severity: 'warning',
                code: 'SPLIT_TABLE',
                ...whole(k),
                message: {
                  ar: `هذا الجدول مكتوب في أكثر من مكان، وقُرئت كلها معاً: ${places.join('، ')}`,
                  en: `This table is written in more than one place, and all of them were read together: ${places.join(', ')}`,
                },
              },
            ]
      }),
      ...unread.map(({ columns, ...origin }): Remark => ({
        severity: 'warning',
        code: 'UNREAD_COLUMN',
        ...at(origin),
        message: {
          ar: `لم يُقرأ ما تحت هذه العناوين، لأنها ليست في القالب: ${columns.join('، ')}`,
          en: `What is under these headings was not read, because the template has none like them: ${columns.join(', ')}`,
        },
      })),
    ],
    tables: true,
  }
}

// ============ A folder full of files ============

/** What one file holds of a company. holds is empty when it holds nothing of one, with a reason when that could not be told. */
export interface Part {
  path: string
  /** Its tables, and those of them with something written in them. */
  holds: SheetKey[]
  filled: SheetKey[]
  reason?: 'tooBig' | 'broken' | 'protected' | 'lostLetters'
}
export function partsOf(file: Picked): Part {
  const { path, bytes } = file,
    kind = ending(path),
    all = { path, holds: [...SHEET_KEYS], filled: [...SHEET_KEYS] },
    none = { path, holds: [], filled: [] }
  if (/^(json|ya?ml)$/.test(kind)) {
    // Most JSON and YAML files have nothing to do with this, and some are long. These two words settle it quickly.
    const text = decodeText(bytes)
    return /\bassets\b/.test(text) && /\bconnections\b/.test(text) && splitBundle(text) ? all : none
  }
  const opened = openPicked([file])
  if (opened.ok)
    return opened.files
      ? all
      : { path, holds: opened.found, filled: opened.found.filter((k) => opened.origins[k].length) }
  if (kind === 'csv' && opened.reason === 'notFound' && lostLetters(bytes)) return { ...none, reason: 'lostLetters' }
  if (opened.reason !== 'tooBig' && opened.reason !== 'broken') return none
  return { ...none, reason: isProtected(file) ? 'protected' : opened.reason }
}

export interface Sorted {
  /** The companies that were found. More than one means that someone has to choose. */
  companies: Part[][]
  /** Whether they have the tables that a result needs. */
  whole: boolean
  /** Files with tables that belong to none of them. They are left out, and that is said. */
  left: Part[]
}
/**
 * Sorts files into companies. Files that hold different tables make one company together. When the same table is written in
 * two of them, those are two companies, or one and its old copy, so they stay together only within a folder, then within a
 * format. When that leaves no company whole, all of them together are taken for one.
 */
export function sortFiles(parts: Part[]): Sorted {
  const clash = (list: Part[]) =>
      new Set(list.flatMap((x) => x.filled)).size < list.reduce((n, x) => n + x.filled.length, 0),
    whole = (list: Part[]) => NEEDED.every((k) => list.some((x) => x.holds.includes(k)))
  const split = (list: Part[], keys: ((path: string) => string)[]): Part[][] => {
    const [key, ...rest] = keys
    if (!clash(list)) return [list]
    if (!key) return list.map((x) => [x])
    const groups = new Map<string, Part[]>()
    for (const x of list) groups.set(key(x.path), [...(groups.get(key(x.path)) ?? []), x])
    return [...groups.values()].flatMap((x) => split(x, rest))
  }
  const holding = parts.filter((x) => x.holds.length),
    groups = split(holding, [folderOf, ending]),
    companies = groups.filter(whole)
  return companies.length
    ? { companies, whole: true, left: groups.filter((x) => !whole(x)).flat() }
    : { companies: holding.length ? [holding] : [], whole: whole(holding), left: [] }
}

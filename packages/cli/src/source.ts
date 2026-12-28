import { readdirSync, readFileSync, statSync, type Stats } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FILES, FOREIGN, LIMIT, SHEETS, type Lang, type Picked } from '@soacut/core'
import {
  openCompany,
  openFiles,
  partsOf,
  sortFiles,
  type Company,
  type Part,
  type Reading,
  type Remark,
} from '@soacut/core/company'
import { holdsIsms, readFolder, shown } from './folder.ts'
import { texts } from './home/texts.ts'

/** Where a company is: one folder, or the files that hold it. Full paths, so it stays the same wherever the tool starts. */
export type Source = readonly string[]

/** Why nothing could be read. The words for each one are in texts.ts. */
export type Reason =
  | Exclude<Extract<Reading, { ok: false }>['reason'], 'problems'>
  | 'missing'
  | 'empty'
  | 'locked'
  | 'lostLetters'
  | 'noFiles'
  | 'tooMany'
  | 'mixed'
/** The files that a company was read from, and what comes before their names on screen when those are not whole paths. */
interface From {
  from: string[]
  base: string
}
export type Read =
  | ({ ok: true } & From & Company)
  | ({ ok: false; reason: 'problems'; problems: Remark[] } & From)
  | { ok: false; reason: 'several'; path: string; choices: Source[] }
  | { ok: false; reason: Reason; path: string }

/** Every format that can be read. */
export const READABLE = /\.(ya?ml|json|csv|tsv|xls[xm]|docx|zip)$/i
/** The ones that people fill in by hand. When one of these cannot be read, that is said. */
const DOCUMENT = /\.(csv|tsv|xls[xm]|docx)$/i
/** Hidden files, folders of programs, and the notes that Office leaves next to a file while it is open. */
export const hidden = (name: string): boolean =>
  /^[.$]|^~\$|^(node_modules|AppData|Library|System Volume Information)$/i.test(name)
/** How deep a folder is searched, and how much of it. A whole disk is not a company. */
const DEPTH = 3,
  MOST_FILES = 300,
  MOST_ENTRIES = 20_000

export function statOf(path: string): Stats | null {
  try {
    return statSync(path)
  } catch {
    return null
  }
}
export const isFolder = (path: string): boolean => statOf(path)?.isDirectory() ?? false

class Unreadable extends Error {
  constructor(
    readonly reason: 'missing' | 'empty' | 'locked' | 'tooBig',
    readonly path: string,
  ) {
    super(reason)
  }
}
const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
/** One file as it is now. A program that is saving it at this moment gets a little time to finish. */
function pickUp(path: string): Picked {
  for (let turn = 1; ; turn++) {
    const stat = statOf(path),
      reason = !stat ? 'missing' : stat.size > LIMIT ? 'tooBig' : 'empty'
    // The name of a foreign format says enough, so the file stays closed.
    if (stat && FOREIGN.test(path)) return { path: shown(path), bytes: new Uint8Array() }
    try {
      if (!stat?.size || reason === 'tooBig') throw new Unreadable(reason, path)
      return { path: shown(path), bytes: readFileSync(path) }
    } catch (e) {
      if (turn === 5 || reason === 'tooBig') throw e instanceof Unreadable ? e : new Unreadable('locked', path)
      pause(60)
    }
  }
}

// ============ A whole folder ============

const known = new Map<string, Part>()
/** What a file holds. Remembered until the file changes, because every page of the menu reads its folder again. */
function holdings(path: string, { mtimeMs, size }: Stats): Part {
  const key = `${path}|${mtimeMs}|${size}`,
    before = known.get(key)
  if (before) return before
  let part: Part
  try {
    part = partsOf(pickUp(path))
  } catch (e) {
    if (!(e instanceof Unreadable)) throw e
    if (e.reason !== 'tooBig') return { path, holds: [], filled: [] } // it may be free again in a moment
    part = { path, holds: [], filled: [], reason: e.reason }
  }
  known.set(key, { ...part, path })
  return { ...part, path }
}
/** Does this one file hold a whole company? A file that is only in the cloud is not fetched to find out. */
export function holdsCompany(path: string): boolean {
  const stat = statOf(path)
  return Boolean(stat?.size && (stat.blocks || process.platform !== 'win32') && sortFiles([holdings(path, stat)]).whole)
}
interface Found {
  companies: Source[]
  /** Files that look as if they belong to a company, but are not part of one that was found. */
  left: Part[]
}
/** Looks for companies in a folder and in the folders inside it. null when there is far too much in there. */
function lookIn(folder: string): Found | null {
  const seven: Source[] = [],
    files: Part[] = []
  let entries = 0
  for (let level = [folder], depth = 0; depth < DEPTH && level.length; depth++) {
    const next: string[] = []
    for (const here of level) {
      // The seven files are a company, and whatever else is in their folder comes with them.
      if (holdsIsms(here)) {
        seven.push([here])
        continue
      }
      let list
      try {
        list = readdirSync(here, { withFileTypes: true })
      } catch {
        continue // a folder that this person may not open
      }
      entries += list.length
      if (entries > MOST_ENTRIES) return null
      for (const { name } of list.filter((x) => x.isDirectory() && !hidden(x.name))) next.push(join(here, name))
      for (const { name } of list.filter((x) => x.isFile() && !hidden(x.name) && READABLE.test(x.name))) {
        const path = join(here, name),
          stat = statOf(path)
        if (files.length === MOST_FILES) return null
        if (stat?.size) files.push(holdings(path, stat))
      }
    }
    level = next
  }
  const sorted = sortFiles(files.map((x) => ({ ...x, path: x.path.replaceAll('\\', '/') }))),
    // Next to the seven files, a table that makes no company of its own is a stray one.
    stray = seven.length > 0 && !sorted.whole,
    paths = (list: Part[]) => list.map((x) => ({ ...x, path: resolve(x.path) })),
    companies = [...seven, ...(stray ? [] : sorted.companies.map((list) => paths(list).map((x) => x.path)))]
  // Eight CSV files in a folder of their own are easier to choose as that folder.
  const asFolder = (company: Source): Source => {
    const home = dirname(company[0]!),
      within = (path: string) => path.startsWith(home + sep)
    return company.length > 1 &&
      home !== resolve(folder) &&
      company.every(within) &&
      !companies.some((other) => other !== company && other.some(within))
      ? [home]
      : company
  }
  return {
    companies: companies.length > 1 ? companies.map(asFolder) : companies,
    left: [
      ...paths(stray ? sorted.companies.flat() : sorted.left),
      ...files.filter((x) => x.reason && DOCUMENT.test(x.path)),
    ],
  }
}

// ============ Reading ============

/** Reads a company from its folder, or from the files that hold it. */
export function readSource(source: Source, lang: Lang): Read {
  const first = source[0] ?? '',
    folder = source.find(isFolder)
  if (folder === undefined) return readFiles(source, lang)
  if (source.length > 1) return { ok: false, reason: 'mixed', path: folder }
  if (holdsIsms(first)) return readSeven(first)
  const found = lookIn(first)
  if (!found) return { ok: false, reason: 'tooMany', path: first }
  const [company, ...others] = found.companies,
    // One document that cannot be opened is most likely the one that was meant. Lost letters are lost in all of them at once.
    [stuck, ...more] = found.left.filter((x) => x.reason)
  if (others.length) return { ok: false, reason: 'several', path: first, choices: found.companies }
  if (!company)
    return stuck?.reason && (!more.length || found.left.every((x) => x.reason === 'lostLetters'))
      ? { ok: false, reason: stuck.reason, path: stuck.path }
      : { ok: false, reason: 'noFiles', path: first }
  const read = isFolder(company[0]!) ? readSeven(company[0]!) : readFiles(company, lang)
  return read.ok ? { ...read, warnings: [...read.warnings, ...found.left.map(leftOut)] } : read
}
function readSeven(folder: string): Read {
  try {
    const from = { from: FILES.map((f) => join(folder, `${f}.yaml`)).filter(statOf), base: shown(folder) },
      read = openFiles(readFolder(folder))
    return read.ok || read.reason === 'problems'
      ? { ...read, ...from }
      : { ok: false, reason: read.reason, path: folder }
  } catch {
    return { ok: false, reason: 'locked', path: folder }
  }
}
function readFiles(files: Source, lang: Lang): Read {
  let picked
  try {
    picked = files.map(pickUp)
  } catch (e) {
    if (e instanceof Unreadable) return { ok: false, reason: e.reason, path: e.path }
    throw e
  }
  // Files that were picked together are one company, unless more than one of them is a whole company.
  if (files.length > 1) {
    const { companies } = sortFiles(picked.map(partsOf)),
      pathOf = (x: Part) => files[picked.findIndex((y) => y.path === x.path)]!
    if (companies.length > 1)
      return { ok: false, reason: 'several', path: dirname(files[0]!), choices: companies.map((x) => x.map(pathOf)) }
  }
  const read = openCompany(picked, lang),
    [first] = files
  if (!read.ok && read.reason !== 'problems') {
    const lost = read.reason === 'notFound' && files.find((_, i) => partsOf(picked[i]!).reason === 'lostLetters')
    return lost ? { ok: false, reason: 'lostLetters', path: lost } : { ok: false, reason: read.reason, path: first! }
  }
  // The seven files are known by their names alone, everything else by its whole path.
  const { file, table } = (read.ok ? Object.values(read.where)[0] : read.problems[0]) ?? { file: '' },
    whole = !file || table !== undefined || picked.some((x) => x.path === file)
  return {
    ...read,
    from: [...files],
    base: whole ? '' : shown(/\.zip$/i.test(first!) ? first! : dirname(first!)),
  }
}
/** A file in the folder that is not part of the result. Whoever put it there should know. */
function leftOut({ path, holds, reason }: Part): Remark {
  const why = (lang: Lang): string => {
    const x = texts(lang).leftOut
    return reason ? x[reason] : x.other(holds.map((k) => SHEETS[k].title[lang]).join(lang === 'ar' ? '، ' : ', '))
  }
  return {
    severity: 'warning',
    code: 'FILE_NOT_READ',
    file: shown(path),
    line: 0,
    message: { ar: why('ar'), en: why('en') },
  }
}

/** The seven files for the website, which reads them again whenever the user comes back to it. */
export function filesFor(source: Source, lang: Lang): Record<string, string> {
  // The website lists what is wrong in the seven files by itself, with their names and lines.
  if (source.length === 1 && holdsIsms(source[0]!)) return readFolder(source[0]!)
  const read = readSource(source, lang)
  if (!read.ok) throw new Error(read.reason)
  return read.files
}

// ============ What someone typed, or dragged into the window ============

const plain = (text: string): string => (process.platform === 'win32' ? text : text.replace(/\\(.)/g, '$1'))
/** One path or several, the way a terminal writes them: in quotes, or with a backslash before each space. */
const pieces = (text: string): string[] =>
  [...text.matchAll(/"([^"]*)"|'([^']*)'|(?:\\.|[^\s"'\\]|\\$)+/g)].map((m) => m[1] ?? m[2] ?? plain(m[0]))
const whole = (path: string): string => {
  try {
    return /^file:\/\//i.test(path) ? fileURLToPath(path) : resolve(path.replace(/^~(?=$|[\\/])/, homedir()))
  } catch {
    return path // the address of another computer
  }
}
/** The full paths behind a typed or dragged text. One that is not there comes back too, so that it can be said. */
export function locate(typed: string): string[] {
  // Some windows put an & in front of what is dragged in, for PowerShell.
  const text = typed.trim().replace(/^& (?=["'])/, ''),
    bare = text.replace(/^(["'])(.*)\1$/, '$2'),
    ways = [[bare], [plain(bare)], pieces(text)].map((list) => list.map(whole)),
    found = ways.find((list) => list.length && list.every(statOf)) ?? ways[1]!,
    [first = ''] = found
  // One of the seven files stands for the folder they are in.
  const isSeven = (FILES as readonly string[]).includes(basename(first).replace(/\.yaml$/, ''))
  return found.length === 1 && isSeven && holdsIsms(dirname(first)) ? [dirname(first)] : found
}

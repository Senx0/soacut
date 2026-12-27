import {
  bundleOf,
  filesOf,
  FILES,
  paperColumns,
  paperRows,
  SHEET_KEYS,
  splitBundle,
  readGrids,
  type Grid,
  type Lang,
  type ReadTables,
  type Tables,
} from '@soacut/core'
import type { Format, Picked } from '../pick.ts'
import type { Strings } from '../strings.ts'
import { csvText, decodeText, readCsv } from './csv.ts'
import { readDocx, reportBlocks, writeDocx } from './docx.ts'
import { documentOf, workbook } from './template.ts'
import { readXlsx } from './xlsx.ts'
import { pack, unpack } from './zip.ts'

export interface Saved {
  name: string
  bytes: Uint8Array
  type: string
}
const ZIP = 'application/zip',
  OFFICE = 'application/vnd.openxmlformats-officedocument'
const folder = (files: Record<string, string>): Uint8Array =>
  pack(Object.fromEntries(Object.entries(files).map(([name, text]) => [`isms/${name}`, text])))

/** The tables as a file to keep, in any format. Every one of them opens here again. */
export function save(tables: Tables, format: Format, name: string, lang: Lang, s: Strings): Saved {
  switch (format) {
    case 'xlsx':
      return { name: `${name}.xlsx`, bytes: workbook(tables, lang, s.paper), type: `${OFFICE}.spreadsheetml.sheet` }
    case 'docx':
      return {
        name: `${name}.docx`,
        bytes: documentOf(tables, lang, s.paper),
        type: `${OFFICE}.wordprocessingml.document`,
      }
    case 'csv':
      return {
        name: `${name}-csv.zip`,
        bytes: folder(
          Object.fromEntries(
            SHEET_KEYS.map((sheet) => [
              `${sheet}.csv`,
              csvText([paperColumns(sheet, tables).map((c) => c.label[lang]), ...paperRows(sheet, tables, lang)]),
            ]),
          ),
        ),
        type: ZIP,
      }
    case 'json':
      return {
        name: `${name}.json`,
        bytes: new TextEncoder().encode(bundleOf(filesOf(tables, lang).files)),
        type: 'application/json',
      }
    case 'yaml':
      return { name: `${name}-yaml.zip`, bytes: folder(filesOf(tables, lang).files), type: ZIP }
  }
}

/** The report as a Word document, from the same Markdown that every other report comes from. */
export const reportFile = (markdown: string, lang: Lang): Uint8Array =>
  writeDocx(reportBlocks(markdown), lang === 'ar', false)

export type Opened =
  /** The seven files as they are. bundle is the name of the one file that held them all, whose lines the problems count. */
  | { ok: true; files: Record<string, string>; bundle?: string }
  | ({ ok: true; files?: never } & ReadTables)
  | { ok: false; reason: 'tooBig' | 'notFound' | 'otherFormat' | 'broken' }

export const LIMIT = 5 * 1024 * 1024
const YAML_NAMES = new Set(FILES.map((f) => `${f}.yaml`))
const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1),
  folderOf = (path: string) => path.slice(0, path.lastIndexOf('/') + 1),
  depth = (path: string) => path.split('/').length,
  ending = (path: string) => /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? ''

/** Finds the records in whatever was picked: the seven files, one file that holds them all, a workbook, a document, or CSV files. */
export function openPicked(picked: Picked[]): Opened {
  if (picked.some((x) => x.bytes.length > LIMIT)) return { ok: false, reason: 'tooBig' }
  const loose: Picked[] = []
  for (const item of picked) {
    if (ending(item.path) !== 'zip') {
      loose.push(item)
      continue
    }
    const inside = unpack(item.bytes, /(^|\/)[^/.][^/]*\.(ya?ml|json|csv|tsv|xlsx|docx)$/i, LIMIT)
    if (!inside.ok) return inside
    for (const [path, bytes] of Object.entries(inside.parts)) loose.push({ path, bytes })
  }
  if (loose.reduce((sum, x) => sum + x.bytes.length, 0) > LIMIT) return { ok: false, reason: 'tooBig' }

  // The folder that holds org.yaml wins, the shallowest one if there are several.
  const org = loose.filter((x) => nameOf(x.path) === 'org.yaml').sort((a, b) => depth(a.path) - depth(b.path))[0]
  if (org) {
    const folder = folderOf(org.path)
    return {
      ok: true,
      files: Object.fromEntries(
        loose
          .filter((x) => folderOf(x.path) === folder && YAML_NAMES.has(nameOf(x.path)))
          .map((x) => [nameOf(x.path), decodeText(x.bytes)]),
      ),
    }
  }
  for (const x of loose.filter((y) => /^(json|ya?ml)$/.test(ending(y.path)))) {
    const files = splitBundle(decodeText(x.bytes))
    if (files) return { ok: true, files, bundle: nameOf(x.path) }
  }
  const grids: Grid[] = []
  let broken = false
  for (const { path, bytes } of loose) {
    const kind = ending(path),
      found =
        kind === 'xlsx' || kind === 'xlsm'
          ? readXlsx(bytes)
          : kind === 'docx'
            ? readDocx(bytes)
            : kind === 'csv' || kind === 'tsv'
              ? [readCsv(nameOf(path).replace(/\.\w+$/, ''), bytes)]
              : []
    if (found) grids.push(...found)
    else broken = true
  }
  const read = readGrids(grids)
  if (read) return { ok: true, ...read }
  if (broken) return { ok: false, reason: 'broken' }
  const known = loose.some((x) => /^(xls[xm]|docx|csv|tsv|json|ya?ml)$/.test(ending(x.path)))
  return { ok: false, reason: loose.length && !known ? 'otherFormat' : 'notFound' }
}

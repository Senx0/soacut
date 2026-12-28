import type { Grid } from '../grids.ts'
import { escape, walk } from './xml.ts'
import { officeParts, pack } from './zip.ts'

export type Style = 'plain' | 'title' | 'text' | 'help' | 'heading' | 'cell' | 'date' | 'number' | 'fixed'
export interface Cell {
  text: string
  style: Style
  /** A formula, with text as the value it gives now. */
  formula?: string
}
/** A drop-down list or a note on a column, from this row down. */
export interface Rule {
  column: number
  list?: string
  /** Whether other text is refused. Lists of names only suggest. */
  strict?: boolean
  title: string
  note: string
}
export interface Page {
  name: string
  hidden?: boolean
  rows: Cell[][]
  widths: number[]
  heights?: Record<number, number>
  merges?: string[]
  /** How many rows stay in sight while scrolling. */
  frozen?: number
  /** Where records start, how many rows are ready for them, and what each column takes. */
  records?: { from: number; ready: number; rules: Rule[]; styles: Style[] }
}

/** The first one is what Excel gives every cell nobody has touched. */
const STYLES: Style[] = ['plain', 'cell', 'title', 'text', 'help', 'heading', 'date', 'number', 'fixed']
const GREEN = 'FF147A55',
  INK = 'FF10271E',
  SOFT = 'FF4A6257',
  PAPER = 'FFF2F7F3',
  RULE = 'FFC9D8CF'
/** Rows below the ready ones still get the lists and notes, up to here. */
const LAST = 500

export const columnName = (i: number): string =>
  i < 26 ? String.fromCharCode(65 + i) : columnName(Math.floor(i / 26) - 1) + columnName(i % 26)
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

const styles = (rtl: boolean): string => {
  const font = (size: number, colour: string, bold = false) =>
      `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="${colour}"/><name val="Arial"/><family val="2"/></font>`,
    fill = (colour: string) =>
      `<fill><patternFill patternType="solid"><fgColor rgb="${colour}"/><bgColor indexed="64"/></patternFill></fill>`,
    side = (name: string) => `<${name} style="thin"><color rgb="${RULE}"/></${name}>`,
    align = `<alignment horizontal="${rtl ? 'right' : 'left'}" vertical="center" wrapText="1" readingOrder="${rtl ? 2 : 1}"/>`
  // number format, font, fill, border: one line for each name in STYLES, in the same order
  const looks: [number, number, number, number][] = [
    [0, 0, 0, 0],
    [0, 0, 0, 1],
    [0, 1, 0, 0],
    [0, 2, 0, 0],
    [0, 3, 2, 1],
    [0, 4, 3, 1],
    [164, 0, 0, 1],
    [1, 0, 0, 1],
    [0, 2, 2, 1],
  ]
  return `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="5">${font(11, INK)}${font(16, INK, true)}${font(11, SOFT)}${font(9, SOFT)}${font(11, 'FFFFFFFF', true)}</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill(PAPER)}${fill(GREEN)}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${looks.length}">${looks
    .map(
      ([number, fontId, fillId, border]) =>
        `<xf numFmtId="${number}" fontId="${fontId}" fillId="${fillId}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align}</xf>`,
    )
    .join(
      '',
    )}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
}

const serial = (date: string): number => Date.parse(`${date}T00:00:00Z`) / 86_400_000 + 25569
function cellXml(cell: Cell, at: string): string {
  const s = STYLES.indexOf(cell.style),
    text = `<t xml:space="preserve">${escape(cell.text)}</t>`
  if (cell.formula !== undefined)
    return `<c r="${at}" s="${s}" t="str"><f>${escape(cell.formula)}</f><v>${escape(cell.text)}</v></c>`
  if (!cell.text) return `<c r="${at}" s="${s}"/>`
  if (cell.style === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(cell.text) && !Number.isNaN(serial(cell.text)))
    return `<c r="${at}" s="${s}"><v>${serial(cell.text)}</v></c>`
  if (cell.style === 'number' && /^\d+$/.test(cell.text)) return `<c r="${at}" s="${s}"><v>${Number(cell.text)}</v></c>`
  return `<c r="${at}" s="${s}" t="inlineStr"><is>${text}</is></c>`
}
/** Room for the longest text of a row. Excel measures a row again only when someone edits it. */
const fitted = (cells: Cell[], widths: number[]): number =>
  6 + 14 * Math.max(1, ...cells.map((x, i) => Math.min(8, Math.ceil(x.text.length / ((widths[i] ?? 20) * 1.05)))))
function pageXml(page: Page, rtl: boolean, active: boolean): string {
  const { rows, records } = page,
    blank: Cell[][] = records
      ? Array.from({ length: records.ready }, () => records.styles.map((style) => ({ text: '', style })))
      : [],
    all = [...rows, ...blank]
  const body = all
    .map((cells, r) => {
      const height = page.heights?.[r]
      return `<row r="${r + 1}" ht="${height ?? fitted(cells, page.widths)}"${height ? ' customHeight="1"' : ''}>${cells.map((x, c) => cellXml(x, `${columnName(c)}${r + 1}`)).join('')}</row>`
    })
    .join('')
  const rules = (records?.rules ?? []).map(({ column, list, strict, title, note }) => {
    const name = columnName(column)
    return `<dataValidation type="${list ? 'list' : 'none'}" allowBlank="1" showInputMessage="1"${strict ? ' showErrorMessage="1"' : ''} promptTitle="${escape(title.slice(0, 32))}" prompt="${escape(note.slice(0, 255))}" sqref="${name}${records!.from + 1}:${name}${LAST}">${list ? `<formula1>${escape(list)}</formula1>` : ''}</dataValidation>`
  })
  const frozen = page.frozen
    ? `<pane ySplit="${page.frozen}" topLeftCell="A${page.frozen + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${page.frozen + 1}" sqref="A${page.frozen + 1}"/>`
    : ''
  return `${HEAD}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0"${rtl ? ' rightToLeft="1"' : ''}${active ? ' tabSelected="1"' : ''} workbookViewId="0">${frozen}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${page.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData>${page.merges?.length ? `<mergeCells count="${page.merges.length}">${page.merges.map((x) => `<mergeCell ref="${x}"/>`).join('')}</mergeCells>` : ''}${rules.length ? `<dataValidations count="${rules.length}">${rules.join('')}</dataValidations>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`
}

/** An Excel workbook. names are formulas that the drop-down lists point at. */
export function writeXlsx(pages: Page[], names: Record<string, string>, rtl: boolean): Uint8Array {
  const files: Record<string, string> = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${pages.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${pages.map((p, i) => `<sheet name="${escape(p.name)}" sheetId="${i + 1}"${p.hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${Object.entries(
      names,
    )
      .map(([name, formula]) => `<definedName name="${name}">${escape(formula)}</definedName>`)
      .join('')}</definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${pages.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${pages.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': styles(rtl),
  }
  pages.forEach((page, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = pageXml(page, rtl, i === 0)))
  return pack(files)
}

// ============ Reading ============

const columnIndex = (ref: string): number =>
  [...ref.replace(/\d+$/, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

function readShared(xml: string): string[] {
  const out: string[] = []
  let inText = false,
    skip = 0
  walk(
    xml,
    ({ name, type }) => {
      if (name === 'si' && type !== 'close') out.push('')
      // How a word is pronounced, kept by Japanese and Chinese versions of Excel. It is not part of the text.
      if (name === 'rPh') skip += type === 'open' ? 1 : type === 'close' ? -1 : 0
      if (name === 't') inText = type === 'open'
    },
    (text) => {
      if (inText && !skip) out[out.length - 1] += text
    },
  )
  return out
}
function readPage(xml: string, shared: string[], shift: number): string[][] {
  const rows: string[][] = []
  let row: string[] = [],
    column = -1,
    type: string | undefined,
    value = '',
    reading = false
  const put = () => {
    const text =
      type === 's'
        ? (shared[Number(value)] ?? '')
        : type === 'b'
          ? value === '1'
            ? 'TRUE'
            : 'FALSE'
          : // Workbooks from old Macs count days from 1904.
            shift && /^\d{5}(\.\d+)?$/.test(value) && (type === undefined || type === 'n')
            ? String(Number(value) + shift)
            : value
    if (text && column >= 0 && column < 200) {
      while (row.length < column) row.push('')
      row[column] = text
    }
  }
  walk(
    xml,
    (tag) => {
      if (tag.name === 'row' && tag.type !== 'close') {
        const at = Number(tag.attr('r') ?? rows.length + 1)
        while (rows.length < Math.min(at, 20_000) - 1) rows.push([])
        row = []
        rows.push(row)
        column = -1
      } else if (tag.name === 'c') {
        if (tag.type === 'close') put()
        else {
          const ref = tag.attr('r')
          column = ref ? columnIndex(ref) : column + 1
          type = tag.attr('t')
          value = ''
        }
      } else if (tag.name === 'v' || tag.name === 't') reading = tag.type === 'open'
    },
    (text) => {
      if (reading) value += text
    },
  )
  return rows
}

/** Every visible sheet of a workbook as rows of text. null when it is not an Excel workbook. */
export function readXlsx(bytes: Uint8Array): Grid[] | null {
  const parts = officeParts(
    bytes,
    /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/i,
  )
  const book = parts?.['xl/workbook.xml'],
    links = parts?.['xl/_rels/workbook.xml.rels']
  if (!parts || !book || !links) return null
  const targets = new Map<string, string>(),
    sheets: { name: string; id: string }[] = []
  let shift = 0
  walk(
    links,
    (t) => {
      if (t.name === 'Relationship' && t.type !== 'close')
        targets.set(t.attr('Id') ?? '', (t.attr('Target') ?? '').replace(/^\/?(xl\/)?/, 'xl/'))
    },
    () => {},
  )
  walk(
    book,
    (t) => {
      if (t.name === 'workbookPr' && /^(1|true)$/.test(t.attr('date1904') ?? '')) shift = 1462
      if (t.name === 'sheet' && t.type !== 'close' && !/hidden/i.test(t.attr('state') ?? ''))
        sheets.push({ name: t.attr('name') ?? '', id: t.attr('id') ?? '' })
    },
    () => {},
  )
  const shared = readShared(parts['xl/sharedStrings.xml'] ?? '')
  return sheets.map(({ name, id }) => ({ name, rows: readPage(parts[targets.get(id) ?? ''] ?? '', shared, shift) }))
}

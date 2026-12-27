import type { Grid } from '@soacut/core'
import { escape, walk } from './xml.ts'
import { officeParts, pack } from './zip.ts'

/** A piece of a document. Text may hold **bold** words, and lead is bold as a whole. */
export type Block =
  | { type: 'title' | 'heading' | 'text' | 'note' }
  | { type: 'item'; level: number; mark: string; lead?: string }
  | { type: 'table'; heads: string[]; helps?: string[]; rows: string[][]; widths: number[] }
export type DocBlock = Block & { text?: string }

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  MAIN = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const GREEN = '147A55',
  INK = '10271E',
  SOFT = '4A6257',
  PAPER = 'F2F7F3',
  RULE = 'C9D8CF'
/** A4 in twentieths of a point, with its margins. */
const LONG = 16838,
  SHORT = 11906,
  MARGIN = 794

const LOOKS = {
  title: { size: 36, colour: INK, bold: true, before: 0, after: 80 },
  heading: { size: 25, colour: GREEN, bold: true, before: 220, after: 40 },
  text: { size: 20, colour: INK, bold: false, before: 0, after: 80 },
  note: { size: 18, colour: SOFT, bold: false, before: 0, after: 120 },
  item: { size: 20, colour: INK, bold: false, before: 0, after: 20 },
  head: { size: 18, colour: 'FFFFFF', bold: true, before: 40, after: 40 },
  help: { size: 14, colour: SOFT, bold: false, before: 20, after: 20 },
  cell: { size: 18, colour: INK, bold: false, before: 40, after: 40 },
}
type Look = keyof typeof LOOKS

/** An Arabic or English document in Word. Landscape leaves room for tables that people fill in. */
export function writeDocx(blocks: DocBlock[], rtl: boolean, landscape: boolean): Uint8Array {
  const run = (text: string, look: Look, bold: boolean, arabic: boolean) => {
    const { size, colour } = LOOKS[look]
    // Word sets Latin letters and numbers by the plain properties, and Arabic ones by those that end in "Cs".
    return `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${bold ? '<w:b/><w:bCs/>' : ''}<w:color w:val="${colour}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${arabic ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${escape(text)}</w:t></w:r>`
  }
  /** Inside Arabic text, every date, code, and number is a run of its own. Otherwise Word shows 2027-01-31 backwards. */
  const runs = (text: string, look: Look, bold: boolean) =>
    !rtl
      ? run(text, look, bold, false)
      : text
          .split(/([A-Za-z0-9](?:[\w./:%+-]*[\w%])?)/)
          .map((x, i) => (x ? run(x, look, bold, i % 2 === 0) : ''))
          .join('')
  const paragraph = (text: string, look: Look, extra = '', start = '', keep = look === 'head' || look === 'help') => {
    const { bold, before, after } = LOOKS[look],
      style = look === 'title' ? '<w:pStyle w:val="Title"/>' : look === 'heading' ? '<w:pStyle w:val="Heading1"/>' : ''
    const body = text
      .split(/(\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map((x) => (x.startsWith('**') ? runs(x.slice(2, -2), look, true) : runs(x, look, bold)))
      .join('')
    return `<w:p><w:pPr>${style}${keep ? '<w:keepNext/>' : ''}${rtl ? '<w:bidi/>' : ''}<w:spacing w:before="${before}" w:after="${after}"/>${extra}</w:pPr>${start}${body}</w:p>`
  }
  const room = (landscape ? LONG : SHORT) - 2 * MARGIN
  const table = ({ heads, helps, rows, widths }: Extract<Block, { type: 'table' }>) => {
    const total = widths.reduce((a, b) => a + b, 0),
      sizes = widths.map((w) => Math.floor((w / total) * room)),
      side = (name: string) => `<w:${name} w:val="single" w:sz="4" w:space="0" w:color="${RULE}"/>`
    const line = (cells: string[], look: Look, fill?: string, head = false) =>
      `<w:tr><w:trPr><w:cantSplit/>${head ? '<w:tblHeader/>' : ''}</w:trPr>${sizes
        .map(
          (w, i) =>
            `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${(
              cells[i] ?? ''
            )
              .split('\n')
              .map((x) => paragraph(x, look))
              .join('')}</w:tc>`,
        )
        .join('')}</w:tr>`
    return `<w:tbl><w:tblPr>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${sizes.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(side).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${sizes.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${helps ? line(helps, 'help', PAPER, true) : ''}${line(heads, 'head', GREEN, true)}${rows.map((x) => line(x, 'cell')).join('')}</w:tbl>${paragraph('', 'note')}`
  }
  const body = blocks
    .map((x, i) => {
      if (x.type === 'table') return table(x)
      if (x.type === 'item')
        return paragraph(
          x.text ?? '',
          'item',
          `<w:ind w:start="${340 * (x.level + 1)}" w:hanging="340"/>`,
          `${run(x.mark, 'item', false, false)}<w:r><w:tab/></w:r>${x.lead ? runs(`${x.lead}: `, 'item', true) : ''}`,
        )
      // A heading, and a line that introduces a table, stay on the same page as what is under them.
      return paragraph(x.text ?? '', x.type, '', '', x.type === 'heading' || blocks[i + 1]?.type === 'table')
    })
    .join('')
  const page = landscape
    ? `<w:pgSz w:w="${LONG}" w:h="${SHORT}" w:orient="landscape"/>`
    : `<w:pgSz w:w="${SHORT}" w:h="${LONG}"/>`
  const style = (id: string, name: string, more = '') =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>${more}</w:style>`
  const files: Record<string, string> = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'word/styles.xml': `${HEAD}<w:styles xmlns:w="${MAIN}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-GB" w:bidi="ar-SA"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${style('Title', 'Title')}${style('Heading1', 'heading 1', '<w:pPr><w:outlineLvl w:val="0"/></w:pPr>')}</w:styles>`,
    'word/document.xml': `${HEAD}<w:document xmlns:w="${MAIN}"><w:body>${body}<w:sectPr>${page}<w:pgMar w:top="${MARGIN}" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="400" w:footer="400" w:gutter="0"/>${rtl ? '<w:bidi/>' : ''}</w:sectPr></w:body></w:document>`,
  }
  return pack(files)
}

/** Every table of a document as rows of text, named after the last line above it. null when it is not a Word document. */
export function readDocx(bytes: Uint8Array): Grid[] | null {
  const xml = officeParts(bytes, /^word\/document\.xml$/i)?.['word/document.xml']
  if (xml === undefined) return null
  const grids: Grid[] = []
  let depth = 0,
    reading = false,
    text = '',
    above = '',
    row: string[] = [],
    span = 1
  walk(
    xml,
    ({ name, type, attr }) => {
      if (name === 't') reading = type === 'open'
      else if (name === 'br' || name === 'tab') text += ' '
      else if (name === 'p' && type !== 'open') {
        if (depth) text += '\n'
        else {
          if (text.trim()) above = text.trim()
          text = ''
        }
      } else if (name === 'tbl' && type !== 'empty') {
        depth += type === 'open' ? 1 : -1
        if (type === 'open' && depth === 1) grids.push({ name: above, rows: [] })
        text = ''
      } else if (depth !== 1) return
      // A table inside a cell belongs to that cell, so only the outer rows and cells count.
      else if (name === 'tr' && type === 'open') row = []
      else if (name === 'tr' && type === 'close') grids.at(-1)!.rows.push(row)
      else if (name === 'tc' && type === 'open') {
        text = ''
        span = 1
      } else if (name === 'gridSpan') span = Math.min(Number(attr('val')) || 1, 60)
      else if (name === 'tc' && type === 'close') {
        row.push(text.trim(), ...Array<string>(span - 1).fill(''))
        text = ''
      }
    },
    (x) => {
      if (reading) text += x
    },
  )
  return grids
}

/** The Markdown of the report as a document: headings, numbered steps, notes under them, and its one table. */
export function reportBlocks(markdown: string): DocBlock[] {
  const blocks: DocBlock[] = [],
    lines = markdown.split('\n')
  const cells = (line: string) =>
    line
      .slice(1, -1)
      .split('|')
      .map((x) => x.trim().replace(/<br>/g, '\n'))
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!,
      item = /^( *)(-|\d+\.) (.*)$/.exec(line)
    if (!line.trim()) continue
    if (line.startsWith('|')) {
      const rows: string[][] = []
      for (; lines[i]?.startsWith('|'); i++) if (!/^\|[-| ]+\|$/.test(lines[i]!)) rows.push(cells(lines[i]!))
      blocks.push({ type: 'table', heads: rows[0]!, rows: rows.slice(1), widths: [2, 3, 6, 5] })
    } else if (line.startsWith('## ')) blocks.push({ type: 'title', text: line.slice(3) })
    else if (line.startsWith('### ')) blocks.push({ type: 'heading', text: line.slice(4) })
    else if (line.startsWith('> ')) blocks.push({ type: 'note', text: line.slice(2) })
    else if (item)
      blocks.push({
        type: 'item',
        level: item[1]!.length ? 1 : 0,
        mark: item[2] === '-' ? '–' : item[2]!,
        text: item[3]!,
      })
    else blocks.push({ type: 'text', text: line })
  }
  return blocks
}

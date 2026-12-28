import type { Grid } from '../grids.ts'

/** Excel reads a CSV file as UTF-8 only when it starts with this mark. */
const MARK = '\ufeff'
/** Spreadsheet programs run text that starts like this as a formula. A quote in front keeps it text, and is taken off again here. */
const FORMULA = /^'?[=+@-]/
const cellText = (text: string): string => {
  const safe = FORMULA.test(text) ? `'${text}` : text
  return /[",;\t\r\n]|^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
export const csvText = (rows: string[][]): string =>
  `${MARK}${rows.map((cells) => cells.map(cellText).join(',')).join('\r\n')}\r\n`

/** UTF-8, the "Unicode text" of Excel, or the Arabic code page that older programs still save in. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1256').decode(bytes)
  }
}

/** An old kind of CSV file has no room for Arabic on many computers. Excel then writes a question mark for every letter. */
export const lostLetters = (bytes: Uint8Array): boolean =>
  (decodeText(bytes.subarray(0, 4096)).match(/\?{2,}/g) ?? []).length > 4

export function readCsv(name: string, bytes: Uint8Array): Grid {
  const text = decodeText(bytes).replace(/^\ufeff/, ''),
    first = text.replace(/"[^"]*"/g, '').split(/\r?\n/, 1)[0]!,
    count = (mark: string) => first.split(mark).length,
    // Excel separates with ; where a comma is the decimal point, and with tabs in its text files.
    separator = [';', '\t', ','].sort((a, b) => count(b) - count(a))[0]!
  const rows: string[][] = [[]]
  let cell = '',
    quoted = false
  const endCell = () => {
    rows.at(-1)!.push(cell[0] === "'" && FORMULA.test(cell.slice(1)) ? cell.slice(1) : cell)
    cell = ''
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (c === '"' && !cell) quoted = true
    else if (c === separator) endCell()
    else if (c === '\n') {
      endCell()
      rows.push([])
    } else if (c !== '\r') cell += c
  }
  endCell()
  return { name, rows }
}

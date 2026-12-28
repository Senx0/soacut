import { apart, layout, needsHelp, stretches, visual } from './arabic.ts'

/** How many colours the terminal can show, as Node reports it: none, 16, 256, or all of them. */
export type Depth = 1 | 4 | 8 | 24
/** What a terminal gets for Arabic: signs for joined letters, the same with each one apart, or the typed letters. */
export type Letters = 'signs' | 'apart' | 'typed'
export type RGB = readonly [red: number, green: number, blue: number]

/** The colours of the site on its dark panel, then the same colour in terminals with 256 colours and with 16. */
const SHADES = {
  night: [[14, 42, 32], 234, 0],
  strip: [[26, 72, 54], 236, 8],
  wall: [[20, 122, 85], 29, 2],
  holds: [[47, 181, 129], 36, 10],
  path: [[255, 107, 61], 202, 9],
  doubt: [[255, 201, 77], 221, 11],
  why: [[255, 194, 171], 216, 7],
  white: [[255, 255, 255], 231, 15],
  soft: [[185, 207, 195], 251, 7],
  faint: [[128, 158, 143], 245, 7],
  ink: [[10, 28, 21], 16, 0],
} as const satisfies Record<string, readonly [RGB, number, number]>
/** A named colour, any colour for the terminals that show them all, or one of the 256 by its number. */
export type Color = keyof typeof SHADES | RGB | number
export interface Style {
  fg?: Color
  bg?: Color
  bold?: boolean
}
export type Piece = string | readonly [text: string, style: Style]

function code(color: Color, ground: boolean, depth: Depth): string {
  const [rgb, index, basic] =
    typeof color === 'string' ? SHADES[color] : typeof color === 'number' ? [null, color, 7] : [color, 7, 7]
  if (depth === 24 && rgb) return `${ground ? 48 : 38};2;${rgb.join(';')}`
  if (depth >= 8) return `${ground ? 48 : 38};5;${index}`
  return String((basic < 8 ? 30 : 82) + basic + (ground ? 10 : 0))
}
export function paint(text: string, { fg, bg, bold }: Style, depth: Depth): string {
  const codes = [
    ...(bold ? ['1'] : []),
    ...(depth > 1 && fg ? [code(fg, false, depth)] : []),
    ...(depth > 1 && bg ? [code(bg, true, depth)] : []),
  ]
  return codes.length && text ? `\x1b[${codes.join(';')}m${text}\x1b[0m` : text
}

/** Paints what is left of the line, up to the edge of the window. */
export const toEdge = (ground: Color, depth: Depth): string =>
  depth > 1 ? `\x1b[${code(ground, true, depth)}m\x1b[K\x1b[0m` : '\x1b[K'

/**
 * The same colour, one step off, too little to see. Some terminals treat neighbours of one colour as one text, and turn
 * Arabic words or letters in it around, or move them. There every part has another colour than the one before it.
 */
function twin(color: Color, depth: Depth): Color {
  if (depth !== 24 || typeof color === 'number') return color
  const [r, g, b] = typeof color === 'string' ? SHADES[color][0] : color
  return [r, g, b ? b - 1 : 1]
}

const WIDE = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF01-\uFF60]|[\u{1F300}-\u{1FAFF}]/u
/** Codes and marks that take no room, or that would move the cursor. No line may hold them. */
const HIDDEN = /[\x00-\x1f\x7f-\x9f\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g
/** Cells a text takes on the screen. Vowel marks take none, Chinese letters and emoji take two, and لا is one letter. */
export const cells = (text: string): number =>
  [
    ...text
      .replace(HIDDEN, '')
      .replace(/[\u064B-\u065F\u0670\u0300-\u036F\u2066-\u2069]/g, '')
      .replace(/ل[آأإا]/g, 'ا'),
  ].reduce((n, c) => n + (WIDE.test(c) ? 2 : 1), 0)
/** Cuts a text that has no room, and says so with three dots. */
export function fit(text: string, room: number): string {
  if (cells(text) <= room) return text
  let out = ''
  for (const c of text) {
    if (cells(out + c) > room - 1) break
    out += c
  }
  return room > 0 ? `${out.trimEnd()}…` : ''
}
/** A text with spaces after it, so columns line up. */
export function column(text: string, width: number): string {
  const cut = fit(text, width)
  return cut + ' '.repeat(Math.max(0, width - cells(cut)))
}
export function wrap(text: string, room: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && cells(`${line} ${word}`) > room) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  // A folder path that goes on in the next line keeps its direction there.
  let open = false
  return [...lines, line].map((x) => {
    const whole = (open ? '\u2066' : '') + x
    open = whole.lastIndexOf('\u2066') > whole.lastIndexOf('\u2069')
    return fit(open ? `${whole}\u2069` : whole, room)
  })
}

/**
 * One window and one language. Lines are described in reading order, and mirrored here for Arabic.
 * Every line is painted from edge to edge, so the page looks the same on a light terminal and on a dark one.
 */
export class Paper {
  /** Cells the content may use, and the empty cells before it. Wide windows get wider margins, not longer lines. */
  readonly room: number
  readonly side: number
  private readonly full: number
  constructor(
    columns: number,
    readonly depth: Depth,
    readonly rtl = false,
    /** For terminals that turn Arabic around by themselves. */
    readonly hold = false,
    readonly letters: Letters = 'signs',
  ) {
    this.full = Math.max(20, columns - 1) // the last cell stays empty, some terminals start a new line after it
    this.room = Math.min(92, this.full - 4)
    this.side = Math.floor((this.full - this.room) / 2)
  }
  get width(): number {
    return this.full
  }
  line(pieces: Piece[] = [], ground: Color = 'night'): string {
    const typed = this.letters === 'typed',
      twins = this.hold || this.letters !== 'signs'
    let left = this.full - this.side
    const drawn = pieces.map((piece) => {
      const [text, style] = typeof piece === 'string' ? [piece, {}] : piece,
        cut = fit(text.replace(HIDDEN, ''), left),
        full = { fg: 'white', bg: ground, ...style } as const
      left -= cells(cut)
      const parts = this.hold
        ? layout(cut, this.rtl).map((run) => `\u200E${run.text}`)
        : typed
          ? stretches(visual(cut, this.rtl, true))
          : this.letters === 'apart'
            ? apart(visual(cut, this.rtl))
            : [visual(cut, this.rtl)]
      return parts.map((text) => ({ text, full }))
    })
    const line = (this.rtl ? drawn.reverse() : drawn).flat(),
      margins = this.rtl ? [left, this.side] : [this.side, left],
      [start, end] = margins.map((room) => paint(' '.repeat(room), { bg: ground }, this.depth))
    let odd = false,
      column = margins[0]! + 1,
      again = ''
    const words = line.map(({ text, full }, i) => {
      if (text.trim()) odd = !odd
      const style = twins && !odd ? { ...full, fg: twin(full.fg, this.depth) } : full,
        word = text.trimEnd(),
        roomAfter = word !== text || (line[i + 1]?.text ?? ' ').startsWith(' ')
      // A mark that nobody sees helps a word that stands alone. The older window gives it a cell of its own and the other
      // one does not, so the word is drawn once more at the end, and the mark comes onto the empty cell after it.
      if (typed && roomAfter && needsHelp(word)) again += `\x1b[${column}G${paint(`${word}\u061C`, style, this.depth)}`
      column += cells(text)
      return paint(text, style, this.depth)
    })
    return [start, ...words, end].join('') + toEdge(ground, this.depth) + again
  }
  /** A text of any length, as lines. With a lead, the text stands beside it: "1. " or a word and its meaning. */
  text(text: string, style: Style = {}, lead: Piece = ''): string[] {
    const [label, look] = typeof lead === 'string' ? [lead, {}] : lead,
      indent = cells(label)
    return wrap(text, this.room - indent).map((x, i) => this.line([i ? ' '.repeat(indent) : [label, look], [x, style]]))
  }
}

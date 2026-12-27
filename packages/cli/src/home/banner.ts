import { paint, toEdge, type Color, type Depth, type RGB } from './look.ts'

/** The measures of a letter, in half cells, which are nearly square. drop is how far its shadow falls. */
interface Cut {
  wide: number
  tall: number
  side: number // thickness of an upright stroke
  bar: number // thickness of the top and bottom strokes
  waist: number // thickness of the middle stroke
  gap: number
  drop: number
}
const CUTS = {
  big: { wide: 11, tall: 14, side: 4, bar: 3, waist: 3, gap: 2, drop: 2 },
  medium: { wide: 9, tall: 12, side: 3, bar: 2, waist: 3, gap: 3, drop: 2 },
  small: { wide: 7, tall: 8, side: 2, bar: 2, waist: 2, gap: 2, drop: 1 },
} as const satisfies Record<string, Cut>
export type BannerSize = keyof typeof CUTS
const WORD = 'SOACUT'

/** The largest wordmark that leaves room for the menu under it, or none in a very small window. */
export function bannerSize(columns: number, rows: number): BannerSize | null {
  if (columns >= 82 && rows >= 28) return 'big'
  if (columns >= 76 && rows >= 24) return 'medium'
  return columns >= 58 && rows >= 23 ? 'small' : null
}

/** Is this point inside the letter? */
function inside(letter: string, x: number, y: number, { wide, tall, side, bar, waist }: Cut): boolean {
  if (x < 0 || y < 0 || x >= wide || y >= tall) return false
  const left = x < side,
    right = x >= wide - side,
    top = y < bar,
    bottom = y >= tall - bar,
    middle = Math.floor((tall - waist) / 2),
    edge = x === 0 || x === wide - 1,
    cutTop = edge && y === 0,
    cutBottom = edge && y === tall - 1
  switch (letter) {
    case 'S': {
      const hook = middle - bar > 1 // a small letter has no room for it
      if (cutTop || cutBottom || (x === wide - 1 && y === middle) || (x === 0 && y === middle + waist - 1)) return false
      if (top || bottom || (y >= middle && y < middle + waist)) return true
      return y < middle ? left || (right && hook && y === bar) : right || (left && hook && y === tall - bar - 1)
    }
    case 'O':
      return !cutTop && !cutBottom && (top || bottom || left || right)
    case 'A':
      return !cutTop && (top || left || right || (y > middle && y <= middle + waist))
    case 'C':
      return !cutTop && !cutBottom && (top || bottom || left || (right && (y === bar || y === tall - bar - 1)))
    case 'U':
      return !cutBottom && (bottom || left || right)
    default: {
      const stem = (wide - side) % 2 ? side + 1 : side,
        start = (wide - stem) / 2
      return y < waist || (x >= start && x < start + stem) // T
    }
  }
}

type Stop = readonly [at: number, color: RGB]
const GREEN: Stop[] = [
    [0, [208, 252, 232]],
    [0.12, [127, 232, 188]],
    [0.55, [47, 181, 129]],
    [1, [20, 122, 85]],
  ],
  ORANGE: Stop[] = [
    [0, [255, 228, 214]],
    [0.12, [255, 179, 145]],
    [0.55, [255, 107, 61]],
    [1, [210, 72, 27]],
  ],
  PANEL: Stop[] = [
    [0, [30, 84, 62]],
    [0.6, [17, 50, 38]],
    [1, [14, 42, 32]], // the colour of the page under it
  ],
  SIDES: [RGB, RGB] = [
    [11, 74, 55],
    [138, 48, 16],
  ]
// The same light and shadow in terminals with 256 colours, picked by eye from their palette.
const GREEN_256 = [194, 158, 121, 121, 78, 42, 35, 35, 29],
  ORANGE_256 = [230, 223, 222, 215, 208, 208, 202, 202, 166],
  SIDES_256 = [
    [22, 233],
    [130, 52],
  ] as const
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * t)) as [number, number, number]
function shadeAt(stops: Stop[], t: number): RGB {
  const i = Math.max(
    1,
    stops.findIndex(([p]) => t <= p),
  )
  const [p, a] = stops[i - 1]!,
    [q, b] = stops[i]!
  return mix(a, b, (t - p) / (q - p))
}

/** Spreads the dark of the letters over the panel around them, the way a soft shadow does. */
function soften(grid: number[][]): number[][] {
  const blur = (rows: number[][]) =>
      rows.map((row) =>
        row.map(
          (_, x) =>
            [-2, -1, 0, 1, 2].reduce((n, d) => n + (row[Math.min(row.length - 1, Math.max(0, x + d))] ?? 0), 0) / 5,
        ),
      ),
    turn = (rows: number[][]) => rows[0]!.map((_, x) => rows.map((row) => row[x]!))
  return turn(blur(blur(turn(blur(blur(grid))))))
}

interface Pixel {
  part: 'letter' | 'side' | 'panel'
  half: 0 | 1 // SOA or CUT
  color: Color
}
/**
 * The wordmark: SOA is the wall, in green, and CUT is the path that gets through it, in orange.
 * Light falls from above, the letters have a thick side and a soft shadow, and the panel ends in the colour of the page.
 * shine is where a band of light stands while the tool opens. Without it the word is at rest.
 */
export function banner(size: BannerSize, width: number, depth: Depth, shine?: number): string[] {
  const cut: Cut = CUTS[size],
    step = cut.wide + cut.gap,
    left = Math.floor((width - WORD.length * step + cut.gap - cut.drop) / 2),
    above = 2,
    rows = Math.ceil((cut.tall + cut.drop + above + (size === 'medium' ? 0 : 2)) / 2), // the common 80x24 window is short of rows
    height = rows * 2
  /** The letter at this point, once its shadow has fallen this far. */
  const letterAt = (x: number, y: number, fall: number) => {
    const i = Math.floor((x - left - fall) / step)
    return i >= 0 && i < WORD.length && inside(WORD[i]!, x - left - fall - i * step, y - above - fall, cut) ? i : -1
  }
  const all = <T>(at: (x: number, y: number) => T) =>
    Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => at(x, y)))
  const dark = soften(all((x, y) => (letterAt(x - 2, y - 1, 0) >= 0 || letterAt(x - 2, y - 1, cut.drop) >= 0 ? 1 : 0)))
  const pixels = all<Pixel>((x, y) => {
    for (let fall = 0; fall <= cut.drop; fall++) {
      const i = letterAt(x, y, fall)
      if (i < 0) continue
      const half = i < 3 ? 0 : 1,
        t = (y - above) / (cut.tall - 1)
      if (fall)
        return {
          part: 'side',
          half,
          color: depth === 8 ? SIDES_256[half][fall - 1]! : mix(SIDES[half], [0, 0, 0], 0.35 * (fall - 1)),
        }
      const near = shine === undefined ? 0 : Math.max(0, 1 - Math.abs(x - left + (y - above) * 0.6 - shine) / 7)
      if (depth === 8)
        return { part: 'letter', half, color: (half ? ORANGE_256 : GREEN_256)[near > 0.4 ? 0 : Math.round(t * 8)]! }
      return { part: 'letter', half, color: mix(shadeAt(half ? ORANGE : GREEN, t), [255, 255, 255], near * 0.8) }
    }
    const t = y / (height - 1),
      last = y >= height - 2 ? 0.5 : 1, // the shadow fades before the page begins
      shadow = Math.min(0.8, dark[y]![x]! * 0.9) * last
    if (depth === 8) return { part: 'panel', half: 0, color: Math.max(232, Math.round(237 - t * 3 - shadow * 5)) }
    return { part: 'panel', half: 0, color: mix(shadeAt(PANEL, t), [3, 10, 8], shadow) }
  })

  const lines: string[] = []
  for (let y = 0; y < height; y += 2) {
    let line = '',
      run = '',
      style: { fg?: Color; bg?: Color } = {},
      key = ''
    for (let x = 0; x <= width; x++) {
      const top = pixels[y]![x],
        low = pixels[y + 1]![x]
      let char = '',
        next: typeof style = {}
      if (top && low) {
        if (depth >= 8) {
          const flat = String(top.color) === String(low.color)
          char = flat ? ' ' : '▀'
          next = flat ? { bg: low.color } : { fg: top.color, bg: low.color }
        } else {
          // Few colours: solid letters, and a shadow made of dots.
          const a = top.part === 'letter',
            b = low.part === 'letter',
            shade = !a && !b && (top.part === 'side' || low.part === 'side'),
            half = a ? top.half : low.half
          char = a && b ? '█' : a ? '▀' : b ? '▄' : shade ? '░' : ' '
          next = { fg: shade ? 'faint' : half ? 'path' : 'holds', bg: 'night' }
        }
      }
      const nextKey = top ? Object.values(next).join('|') : 'end'
      if (nextKey !== key) {
        line += paint(run, style, depth)
        run = ''
        style = next
        key = nextKey
      }
      run += char
    }
    lines.push(line + toEdge(depth >= 8 ? pixels[y + 1]!.at(-1)!.color : 'night', depth))
  }
  return lines
}
/** Where the light starts and stops, for the opening. */
export const shinePath = (size: BannerSize): number =>
  WORD.length * (CUTS[size].wide + CUTS[size].gap) + CUTS[size].tall

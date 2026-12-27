/**
 * Arabic for terminals. Most of them draw every letter alone and from left to right, so the text comes out broken.
 * Here the letters are joined and the line is put in the order the eye sees, and the terminal only has to print it.
 * A few terminals turn Arabic around by themselves. For those, the words stay as they are read, and only their order is set.
 */

// Each letter: its form when alone. The final, initial, and middle forms follow it, except where a letter never joins the next one.
const FORMS: Record<string, [alone: number, joinsNext: boolean]> = {
  ء: [0xfe80, false],
  آ: [0xfe81, false],
  أ: [0xfe83, false],
  ؤ: [0xfe85, false],
  إ: [0xfe87, false],
  ئ: [0xfe89, true],
  ا: [0xfe8d, false],
  ب: [0xfe8f, true],
  ة: [0xfe93, false],
  ت: [0xfe95, true],
  ث: [0xfe99, true],
  ج: [0xfe9d, true],
  ح: [0xfea1, true],
  خ: [0xfea5, true],
  د: [0xfea9, false],
  ذ: [0xfeab, false],
  ر: [0xfead, false],
  ز: [0xfeaf, false],
  س: [0xfeb1, true],
  ش: [0xfeb5, true],
  ص: [0xfeb9, true],
  ض: [0xfebd, true],
  ط: [0xfec1, true],
  ظ: [0xfec5, true],
  ع: [0xfec9, true],
  غ: [0xfecd, true],
  ف: [0xfed1, true],
  ق: [0xfed5, true],
  ك: [0xfed9, true],
  ل: [0xfedd, true],
  م: [0xfee1, true],
  ن: [0xfee5, true],
  ه: [0xfee9, true],
  و: [0xfeed, false],
  ى: [0xfeef, false],
  ي: [0xfef1, true],
}
const LAM_ALEF: Record<string, number> = { آ: 0xfef5, أ: 0xfef7, إ: 0xfef9, ا: 0xfefb }
const TATWEEL = 'ـ'

/** Joins the letters. Vowel marks go, because a terminal cell has no room for them. */
export function shape(text: string): string {
  const letters = [...text.replace(/[\u064B-\u065F\u0670]/g, '')]
  const joinsNext = (c: string | undefined) => c === TATWEEL || (c !== undefined && FORMS[c]?.[1] === true),
    joinsBefore = (c: string | undefined) => c === TATWEEL || (c !== undefined && c !== 'ء' && c in FORMS)
  let out = ''
  for (let i = 0; i < letters.length; i++) {
    const c = letters[i]!,
      form = FORMS[c]
    if (!form) {
      out += c
      continue
    }
    const before = joinsNext(letters[i - 1]) && joinsBefore(c),
      pair = c === 'ل' ? LAM_ALEF[letters[i + 1] ?? ''] : undefined
    if (pair) {
      out += String.fromCodePoint(pair + (before ? 1 : 0))
      i++
      continue
    }
    const after = form[1] && joinsBefore(letters[i + 1])
    out += String.fromCodePoint(form[0] + (before && after ? 3 : after ? 2 : before ? 1 : 0))
  }
  return out
}

const MIRROR: Record<string, string> = {
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '«': '»',
  '»': '«',
  '<': '>',
  '>': '<',
}
const ARABIC = '\\u0610-\\u06FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF', // without the comma, which belongs to neither direction
  LETTER = new RegExp(`[${ARABIC}]`),
  // The space and the marks before the first Arabic letter, the words, and what comes after the last one.
  AROUND = new RegExp(`^([^${ARABIC}]*)([\\s\\S]*?)([^${ARABIC}]*)$`),
  // Text between U+2066 and U+2069, then a word that is never cut: a Latin word, a code, a date, a number in either kind
  // of digits. Then everything else, one by one.
  UNITS =
    /\u2066([^\u2069]*)\u2069?|([A-Za-z0-9](?:(?:[\w./:@+-]|,(?=\d))*\w)?%?|[٠-٩۰-۹](?:[٠-٩۰-۹٫٬.,:/-]*[٠-٩۰-۹])?[%٪]?)|[^\u2069]/gu
const isArabic = (text: string) => LETTER.test(text)
const turn = (text: string) =>
  [...text]
    .reverse()
    .map((c) => MIRROR[c] ?? c)
    .join('')

/** A stretch of a line that is read in one direction. The letters are in the order they are read. */
export interface Run {
  text: string
  arabic: boolean
}
const plain = (text: string): Run => ({ text, arabic: false })

type Side = 'left' | 'right'
interface Unit {
  text: string
  /** Where it is read from. A number keeps its own order but stands among Arabic words, and a mark follows its neighbours. */
  side: Side | 'number' | 'mark'
  /** Text with an order of its own, such as a folder path. */
  inner?: Run[]
}
/** Numbers count as part of the Arabic around them. */
const reads = ({ side }: Unit): Side | undefined => (side === 'number' ? 'right' : side === 'mark' ? undefined : side)

/** Decides for every number, bracket, space, and mark which way it is read, by the rules of Unicode (UAX #9). */
function settle(units: Unit[], page: Side): void {
  // A number after a Latin word belongs to it: "ISO 27001".
  let last = page
  for (const u of units)
    if (u.side === 'number') {
      if (last === 'left' && /\d/.test(u.text)) u.side = 'left'
    } else last = reads(u) ?? last
  // Two brackets always go the same way: with the line, unless they and the word before them hold only the other way.
  const open: number[] = [],
    pairs: [number, number][] = []
  units.forEach(({ text }, i) => {
    if (text === '(' || text === '[') open.push(i)
    const from = text === ')' || text === ']' ? open.findLastIndex((k) => MIRROR[units[k]!.text] === text) : -1
    if (from >= 0) pairs.push([open.splice(from)[0]!, i])
  })
  for (const [from, to] of pairs.sort((a, b) => a[0] - b[0])) {
    const held = units.slice(from + 1, to).map(reads),
      other = page === 'left' ? 'right' : 'left',
      before = units.slice(0, from).findLast(reads)
    if (held.includes(page) || held.includes(other))
      units[from]!.side = units[to]!.side =
        !held.includes(page) && (before ? reads(before) : page) === other ? other : page
  }
  // Spaces and marks between two words that are read the same way go with them. The rest go with the line.
  for (let i = 0; i < units.length; i++) {
    if (units[i]!.side !== 'mark') continue
    const next = units.slice(i).find(reads),
      before = i ? reads(units[i - 1]!) : page,
      after = next ? reads(next) : page
    units[i]!.side = before === after ? before! : page
  }
}

/** Words that are read from the right, in the order they are drawn. The marks at their edges stand apart from them. */
function turned(units: Unit[]): Run[] {
  const parts: Unit[][] = []
  for (const u of units) {
    const last = parts.at(-1)?.at(-1),
      joins = last && !(u.side === 'right' && u.inner) && !(last.side === 'right' && last.inner)
    if (joins && (last.side === 'right') === (u.side === 'right')) parts.at(-1)!.push(u)
    else parts.push([u])
  }
  return parts.toReversed().flatMap((part) => {
    if (part[0]!.side !== 'right' || part[0]!.inner) return part.flatMap((u) => u.inner ?? plain(u.text))
    const text = part.map((u) => u.text).join('')
    return (text.match(/[()[\]«»<>]|[^()[\]«»<>]+/g) ?? []).toReversed().flatMap((x) => {
      const [, before = '', words = '', after = ''] = AROUND.exec(x)!
      return [plain(turn(after)), { text: words, arabic: true }, plain(turn(before))]
    })
  })
}

/**
 * One line as stretches, in the order they are drawn from left to right. Latin words, codes, dates, and numbers keep
 * their own direction inside it, and so does anything between U+2066 and U+2069.
 */
export function layout(text: string, rightToLeft: boolean): Run[] {
  if (!isArabic(text)) {
    const bare = text.replace(/[\u2066\u2069]/g, '')
    if (!rightToLeft) return [plain(bare)]
    // A Latin name on an Arabic page reads from the left, and only the spaces around it change sides.
    const [, before = '', name = '', after = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(bare)!
    if (/[A-Za-z]/.test(name)) return [plain(after + name + before)]
  }
  const units = Array.from(shape(text).matchAll(UNITS), ([all, isolated, word]): Unit => {
    if (isolated !== undefined) return { text: '', side: 'mark', inner: layout(isolated, false) }
    if (word !== undefined) return { text: word, side: /[A-Za-z]/.test(word) ? 'left' : 'number' }
    return { text: all, side: isArabic(all) ? 'right' : /\p{L}/u.test(all) ? 'left' : 'mark' }
  })
  settle(units, rightToLeft ? 'right' : 'left')
  const runs: Run[] = []
  for (let i = 0; i < units.length;) {
    let to = i
    while (to < units.length && (rightToLeft || units[to]!.side !== 'left')) to++
    runs.push(...turned(units.slice(i, to)))
    for (i = to; i < units.length && !rightToLeft && units[i]!.side === 'left'; i++)
      runs.push(...(units[i]!.inner ?? [plain(units[i]!.text)]))
  }
  // Neighbours of one kind become one stretch.
  return runs.reduce<Run[]>((out, r) => {
    const last = out.at(-1)
    if (last && !last.arabic && !r.arabic) last.text += r.text
    else if (r.text) out.push({ ...r })
    return out
  }, [])
}
/** The line as a terminal that draws everything from left to right must print it. */
export const visual = (text: string, rightToLeft: boolean): string =>
  layout(text, rightToLeft)
    .map((run) => (run.arabic ? turn(run.text) : run.text))
    .join('')

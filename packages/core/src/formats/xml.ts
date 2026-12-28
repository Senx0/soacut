/** The little XML that Excel and Word files need. Both are zip files full of it. */
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
export const escape = (text: string): string =>
  text
    // Characters that XML does not allow at all, not even escaped.
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, (c) => `&${Object.keys(NAMED).find((k) => NAMED[k] === c)};`)
const decode = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (!code.startsWith('#')) return NAMED[code] ?? whole
    const point = code[1]!.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ''
  })

export interface Tag {
  /** The name without its prefix, because programs pick prefixes freely. */
  name: string
  type: 'open' | 'close' | 'empty'
  attr: (name: string) => string | undefined
}
const TOKEN =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w.-]+:)?([\w.-]+)((?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g

/** Walks through a document in order. Only what a file says is read: nothing is fetched and no entity is expanded. */
export function walk(xml: string, onTag: (tag: Tag) => void, onText: (text: string) => void): void {
  for (const m of xml.matchAll(TOKEN)) {
    const [, cdata, close, , name, attributes, empty, text] = m
    if (text !== undefined) onText(decode(text))
    else if (cdata !== undefined) onText(cdata)
    else if (name !== undefined)
      onTag({
        name,
        type: close ? 'close' : empty ? 'empty' : 'open',
        attr: (wanted) => {
          const found = new RegExp(`(?:^|\\s)(?:[\\w.-]+:)?${wanted}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(
            attributes ?? '',
          )
          return found ? decode(found[1] ?? found[2] ?? '') : undefined
        },
      })
  }
}

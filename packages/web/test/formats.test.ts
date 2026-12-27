import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import {
  analyze,
  checkTables,
  emptyTables,
  loadIsms,
  markdownReport,
  SHEET_KEYS,
  SHEETS,
  tablesOf,
  type Lang,
  type Tables,
} from '@soacut/core'
import { AT, baydar, files } from '../../core/test/sample.ts'
import { csvText, readCsv } from '../src/formats/csv.ts'
import { openPicked, reportFile, save } from '../src/formats/index.ts'
import { FORMATS, isWanted } from '../src/pick.ts'
import { strings } from '../src/strings.ts'

const file = (path: string, text = path) => ({ path, bytes: strToU8(text) })
const saved = (tables: Tables, format: (typeof FORMATS)[number], lang: Lang) => {
  const { name, bytes } = save(tables, format, 'company', lang, strings(lang))
  return { path: name, bytes }
}
/** The company in a file, whatever the format. */
const company = (picked: Parameters<typeof openPicked>[0], lang: Lang = 'ar') => {
  const opened = openPicked(picked)
  if (!opened.ok) return opened.reason
  return (opened.files ? loadIsms(opened.files) : checkTables(opened.tables, lang).result).model
}
const inside = (bytes: Uint8Array) =>
  Object.fromEntries(Object.entries(unzipSync(bytes)).map(([name, x]) => [name, strFromU8(x)]))

describe('every format', () => {
  for (const format of FORMATS)
    for (const lang of ['ar', 'en'] as const)
      it(`${format} in ${lang} opens again as the same company`, () => {
        expect(company([saved(tablesOf(files()), format, lang)], lang)).toEqual(baydar())
        // An empty template is not a company yet, but what it asks for is the same after it was saved and opened.
        const blank = emptyTables(lang),
          opened = openPicked([saved(blank, format, lang)])
        const again = opened.ok && checkTables(opened.files ? tablesOf(opened.files) : opened.tables, lang)
        expect(again && again.troubles).toEqual(checkTables(blank, lang).troubles)
      })
})

describe('the Excel template', () => {
  const parts = inside(saved(emptyTables('ar'), 'xlsx', 'ar').bytes),
    book = parts['xl/workbook.xml']!,
    pages = Object.entries(parts).filter(([name]) => name.startsWith('xl/worksheets/'))
  it('has a page that explains it, one for each table, and the lists behind them', () => {
    const names = [...book.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1])
    expect(names).toEqual([
      strings('ar').paper.guide,
      ...SHEET_KEYS.map((x) => SHEETS[x].title.ar),
      strings('ar').paper.lists,
    ])
    expect(book.match(/state="hidden"/g)).toHaveLength(1)
    expect(pages.every(([, xml]) => xml.includes('rightToLeft="1"'))).toBe(true)
  })
  it('offers a list wherever there is a choice, and help in every column', () => {
    const rules = pages.flatMap(([, xml]) => [...xml.matchAll(/<dataValidation ([^>]*)>(?:<formula1>([^<]*))?/g)])
    expect(rules).toHaveLength(SHEET_KEYS.reduce((n, x) => n + SHEETS[x].columns.length, 0))
    expect(rules.every((m) => /prompt="[^"]+"/.test(m[1]!))).toBe(true)
    const lists = rules.flatMap((m) => (m[2] ? [m[2]] : []))
    for (const list of lists.filter((x) => !x.startsWith('"') && !x.startsWith('&quot;')))
      expect(book).toContain(`<definedName name="${list}">`)
    // Excel refuses a written list that is longer than this.
    expect(Math.max(...lists.map((x) => x.replaceAll('&quot;', '"').length))).toBeLessThanOrEqual(257)
  })
})

describe('files from other programs', () => {
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  /** A workbook the way Excel itself saves one: texts in a list of their own, dates as numbers of days. */
  const workbook = (rows: string, texts: string[]) => ({
    path: 'my assets.xlsx',
    bytes: zipSync({
      'xl/workbook.xml': strToU8(
        `<x:workbook xmlns:x="m" xmlns:r="${REL}"><x:sheets><x:sheet name="Old" sheetId="2" state="hidden" r:id="b"/><x:sheet name="Sheet1" sheetId="1" r:id="a"/></x:sheets></x:workbook>`,
      ),
      'xl/_rels/workbook.xml.rels': strToU8(
        '<Relationships><Relationship Id="a" Target="/xl/worksheets/sheet9.xml"/><Relationship Id="b" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
      'xl/sharedStrings.xml': strToU8(`<sst>${texts.map((x) => `<si>${x}</si>`).join('')}</sst>`),
      'xl/worksheets/sheet1.xml': strToU8('<worksheet/>'),
      'xl/worksheets/sheet9.xml': strToU8(`<worksheet><sheetData>${rows}</sheetData></worksheet>`),
    }),
  })
  it('reads shared texts, texts in two styles, dates as numbers, and the results of formulas', () => {
    const picked = workbook(
      '<row r="3"><c r="B3" t="s"><v>0</v></c><c r="C3" t="s"><v>1</v></c><c r="E3" t="s"><v>2</v></c></row>' +
        '<row r="4"><c r="B4" t="s"><v>3</v></c><c r="C4" s="1"><v>46418</v></c><c r="E4" t="str"><f>A1&amp;"x"</f><v>مدير &amp; مالك</v></c></row>',
      [
        '<t>Control *</t>',
        '<t>Collected on *</t>',
        '<t>Where it is kept</t>',
        '<r><t xml:space="preserve">A.8.5 </t></r><r><rPr><b/></rPr><t>Secure authentication</t></r>',
      ],
    )
    const opened = openPicked([picked])
    expect(opened).toMatchObject({
      tables: { evidence: [{ control: 'A.8.5', collected_on: '2027-01-31', location: 'مدير & مالك' }] },
      origins: { evidence: [{ grid: 'Sheet1', line: 4 }] },
    })
  })
  it('reads CSV with commas, semicolons, or tabs, in the codings Excel uses', () => {
    const rows = [
      ['Name', 'Say "hi", all'],
      ['a;b', 'two\nlines'],
    ]
    expect(readCsv('x', strToU8(csvText(rows))).rows.slice(0, 2)).toEqual(rows)
    expect(readCsv('x', strToU8('a;"b;c"\r\n1,5;2')).rows).toEqual([
      ['a', 'b;c'],
      ['1,5', '2'],
    ])
    const wide = new Uint8Array([
      0xff,
      0xfe,
      ...new Uint8Array(new Uint16Array([...'اسم\tنوع'].map((c) => c.charCodeAt(0))).buffer),
    ])
    expect(readCsv('x', wide).rows).toEqual([['اسم', 'نوع']])
    expect(readCsv('x', new Uint8Array([0xc7, 0xd3, 0xe3])).rows).toEqual([['اسم']]) // the Arabic code page of Windows
  })
  it('text that a spreadsheet would run as a formula is saved as text', () => {
    const rows = [['=HYPERLINK("http://x")', '-1+1', "'@me", 'a=b']]
    expect(csvText(rows)).toContain(`"'=HYPERLINK(""http://x"")",'-1+1,''@me,a=b`)
    expect(readCsv('x', strToU8(csvText(rows))).rows[0]).toEqual(rows[0])
  })
})

describe('picking files', () => {
  it('accepts loose files, and a folder where other files are ignored', () => {
    expect(openPicked([file('org.yaml', 'x'), file('assets.yaml', 'y')])).toEqual({
      ok: true,
      files: { 'org.yaml': 'x', 'assets.yaml': 'y' },
    })
    expect(openPicked([file('isms/org.yaml'), file('isms/secret.pdf'), file('old/assets.yaml')])).toEqual({
      ok: true,
      files: { 'org.yaml': 'isms/org.yaml' },
    })
  })
  it('picks the shallowest folder that holds org.yaml', () =>
    expect(openPicked([file('isms/archive/2025/org.yaml'), file('isms/org.yaml')])).toMatchObject({
      files: { 'org.yaml': 'isms/org.yaml' },
    }))
  it('removes a byte order mark', () =>
    expect(openPicked([{ path: 'org.yaml', bytes: new Uint8Array([0xef, 0xbb, 0xbf, 0x61]) }])).toMatchObject({
      files: { 'org.yaml': 'a' },
    }))
  it('says why it cannot use a file', () => {
    const reason = (...picked: Parameters<typeof openPicked>[0]) => {
      const opened = openPicked(picked)
      return opened.ok ? 'ok' : opened.reason
    }
    const bomb = { path: 'bomb.zip', bytes: zipSync({ 'org.yaml': new Uint8Array(6 * 1024 * 1024) }) }
    expect(reason()).toBe('notFound')
    expect(reason(file('holiday.yaml', 'beach: true'))).toBe('notFound')
    expect(reason(file('budget.csv', 'Month,Cost\nMay,100'))).toBe('notFound')
    expect(reason(file('policy.pdf', ''))).toBe('otherFormat')
    expect(reason(file('old.xls', ''))).toBe('otherFormat')
    expect(reason(file('half.xlsx', 'not a workbook'))).toBe('broken')
    expect(reason(file('half.zip', 'not a zip'))).toBe('broken')
    expect(reason(bomb)).toBe('tooBig')
  })
  it('reads nothing that cannot hold the records', () => {
    expect(['a/b/org.yaml', 'a.ZIP', 'isms/list.xlsx', 'old.xls', 'policy.pdf'].map(isWanted)).toEqual(
      Array(5).fill(true),
    )
    expect(['a/passwords.txt', 'a/b/list.xlsx', '~$list.xlsx', '.hidden.yaml', 'photo.jpg'].map(isWanted)).toEqual(
      Array(5).fill(false),
    )
  })
})

it('in Word, no heading is left behind at the end of a page, and every page of a table names its columns', () => {
  const template = inside(saved(emptyTables('en'), 'docx', 'en').bytes)['word/document.xml']!,
    report = inside(reportFile(markdownReport(baydar(), analyze(baydar(), { at: AT }), 'en'), 'en'))[
      'word/document.xml'
    ]!
  for (const xml of [template, report]) {
    const headings = xml.split('<w:p>').filter((x) => x.includes('"Heading1"'))
    expect(headings.length).toBeGreaterThan(2)
    expect(headings.every((x) => x.includes('<w:keepNext/>'))).toBe(true)
    for (const table of xml.split('<w:tbl>').slice(1))
      expect(table).toMatch(/^.*?<w:tr><w:trPr><w:cantSplit\/><w:tblHeader\/>/)
  }
  expect(template.match(/<w:tblHeader\/>/g)).toHaveLength(SHEET_KEYS.length * 2)
})

it('the report as a Word document says what the Markdown says', () => {
  for (const lang of ['ar', 'en'] as const) {
    const markdown = markdownReport(baydar(), analyze(baydar(), { at: AT }), lang),
      xml = inside(reportFile(markdown, lang))['word/document.xml']!
    const words = (text: string) => text.replace(/<br>|[#*|>\s\u200e]|^ *(-|\d+\.) |-{3,}/gm, '')
    const text = [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)</g)].map((m) => m[1]!.replaceAll('&amp;', '&')).join('')
    for (const line of markdown.split('\n').filter((x) => /^#{2,3} /.test(x)))
      expect(text).toContain(line.replace(/^#+ /, ''))
    expect(xml.match(/<w:tbl>/g)).toHaveLength(1)
    expect(xml).not.toContain('**')
    expect(words(text).length).toBeGreaterThan(words(markdown).length * 0.95)
  }
})

import {
  emptyTables,
  SHEET_KEYS,
  SHEETS,
  tablesOf,
  type Format,
  type Lang,
  type Picked,
  type SheetKey,
} from '@soacut/core'
import { describe, expect, it } from 'vitest'
import { openCompany, openFiles, partsOf, placeOf, sortFiles, type Company, type Part } from '../src/formats/company.ts'
import { csvText, readCsv } from '../src/formats/csv.ts'
import { loosen, save } from '../src/formats/index.ts'
import { pack } from '../src/formats/zip.ts'
import { baydar, files } from './sample.ts'

const LANGS = ['ar', 'en'] as const
const text = (path: string, words: string): Picked => ({ path, bytes: new TextEncoder().encode(words) })
/** The fictional company the way it is saved, with some of its cells changed. */
const saved = (format: Format, lang: Lang = 'en', change: Partial<Record<SheetKey, Record<string, string>>> = {}) => {
  const tables = tablesOf(files())
  for (const [sheet, cells] of Object.entries(change)) Object.assign(tables[sheet as SheetKey][0]!, cells)
  const { name, bytes } = save(tables, format, 'company', lang, 'terminal')
  return { path: name, bytes }
}
const loose = (zip: Picked): Picked[] => {
  const found = loosen([zip])
  return found.ok ? found.files : []
}
/** The company as eight CSV files, each of them changed or left out. */
const sheets = (change: (rows: string[][], name: string) => string[][] | null, lang: Lang = 'en'): Picked[] =>
  loose(saved('csv', lang)).flatMap(({ path, bytes }) => {
    const name = path.replace(/^.*\/|\.csv$/g, ''),
      rows = change(
        readCsv(name, bytes).rows.filter((r) => r.length > 1),
        name,
      )
    return rows ? [text(`${name}.csv`, csvText(rows))] : []
  })
const good = (picked: Picked[], lang: Lang = 'en'): Company => {
  const read = openCompany(picked, lang)
  if (!read.ok) throw new Error(JSON.stringify(read))
  return read
}
const remarks = (list: { file: string; line: number; message: Record<Lang, string> }[], lang: Lang = 'en') =>
  list.map((x) => `${placeOf(x, lang)}: ${x.message[lang]}`)
const problems = (picked: Picked[], lang: Lang = 'en'): string[] => {
  const read = openCompany(picked, lang)
  if (read.ok || read.reason !== 'problems') throw new Error('Problems were expected')
  return remarks(
    read.problems.filter((x) => x.severity === 'error'),
    lang,
  )
}

describe('one company, however it was saved', () => {
  it.each(LANGS)('every format holds the same company, as one file and as loose files, in %s', (lang) => {
    for (const format of ['xlsx', 'docx', 'csv', 'json', 'yaml'] as const) {
      const file = saved(format, lang)
      expect(good([file], lang).model).toEqual(baydar())
      if (file.path.endsWith('.zip')) expect(good(loose(file), lang).model).toEqual(baydar())
      expect(good([file], lang).warnings).toEqual([])
    }
  })
  it('says where a record is, in the words of the file it came from', () => {
    const place = (company: Company, id: string, lang: Lang = 'en') => placeOf(company.where[id]!, lang)
    // Four rows of headings come before the first record of a page in Excel, and one in a CSV file.
    expect(place(good([saved('xlsx')]), 'EX-01')).toBe('Exceptions, row 5')
    expect(place(good([saved('xlsx', 'ar')], 'ar'), 'EX-01', 'ar')).toBe('الاستثناءات، الصف 5')
    expect(place(good(loose(saved('csv'))), 'EX-02')).toBe('exceptions.csv, row 3')
    expect(place(good([saved('json')]), 'EX-01')).toMatch(/^company\.json, line \d{2,}$/)
    expect(place(good(loose(saved('yaml'))), 'EX-01')).toMatch(/^exceptions\.yaml, line \d+$/)
    expect(place(openFiles(files()) as unknown as Company, 'EX-01')).toBe('exceptions.yaml, line 1')
    expect(placeOf({ file: 'a/one.xlsx', line: 7, table: 'Assets' }, 'en', true)).toBe('one.xlsx, Assets, row 7')
    expect(placeOf({ file: 'one.xlsx', line: 0, table: 'الأصول' }, 'ar')).toBe('جدول «الأصول»')
  })
})

describe('nothing is left out without a word', () => {
  const renamed = (sheet: SheetKey) =>
    sheets((rows, name) => (name === sheet ? rows.map((r, i) => (i ? r : r.map((_, c) => `Column ${c}`))) : rows))
  it('a table whose headings were changed stops the result, because without it everything would look closed', () => {
    for (const sheet of ['org', 'entries', 'assets', 'connections', 'controls'] as const)
      expect(problems(renamed(sheet))).toEqual([
        `The table “${SHEETS[sheet].title.en}”: This table was not found. If it is in the file, give its columns the headings they have in the template`,
      ])
  })
  it('the tables that a company may not have yet are named, and the result stands without them', () => {
    const { warnings, model } = good(sheets((rows, name) => (/^(exceptions|evidence|risks)$/.test(name) ? null : rows)))
    expect(remarks(warnings)).toEqual(
      ['Exceptions', 'Evidence', 'Risks'].map(
        (x) => `The table “${x}”: This table was not found, so the result was worked out without it`,
      ),
    )
    expect([model.exceptions, model.evidence, model.risks]).toEqual([[], [], []])
  })
  it('a column under another heading is named with its row', () => {
    const picked = sheets((rows, name) =>
      name === 'assets' ? rows.map((r, i) => [...r, i ? 'Riyadh' : 'Where it stands', '']) : rows,
    )
    expect(remarks(good(picked).warnings)).toEqual([
      'assets.csv, row 1: What is under these headings was not read, because the template has none like them: Where it stands',
    ])
  })
  it('two controls in one row, a number that Excel cut short, and a Hijri date are asked about', () => {
    const wrong = (cells: Record<string, string>, lang: Lang = 'en') =>
      problems([saved('xlsx', lang, { exceptions: cells })], lang)
    expect(wrong({ control: 'A.8.5, A.8.7' })).toEqual([
      'Exceptions, row 5: Write one control in each row, here there are several: A.8.5, A.8.7',
    ])
    expect(wrong({ control: '8.2' })).toEqual([
      'Exceptions, row 5: Write the control’s number in full, A.8.2 or A.8.20, because Excel drops a zero at the end',
    ])
    expect(wrong({ approved_on: '1448-07-19' }, 'ar')).toEqual([
      'الاستثناءات، الصف 5: اكتب «تاريخ الموافقة» بالميلادي، هكذا: \u200e2027-01-31',
    ])
  })
  it('what is not a company says what it is', () => {
    const old = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
    expect(
      [
        { path: 'company.xlsx', bytes: new Uint8Array(old) },
        { path: 'company.xlsx', bytes: new Uint8Array([1, 2, 3]) },
        text('policy.pdf', '%PDF'),
        text('holiday.csv', 'day,place\nMonday,beach\n'),
        { path: 'photos.csv', bytes: new Uint8Array(5 * 1024 * 1024 + 1) },
      ].map((x) => openCompany([x], 'en')),
    ).toEqual(['protected', 'broken', 'otherFormat', 'notFound', 'tooBig'].map((reason) => ({ ok: false, reason })))
  })
})

describe('a folder full of files', () => {
  const part = (path: string): Part => {
      const holds = SHEET_KEYS.filter((k) => path.includes(k) || path.includes('all'))
      return { path, holds, filled: holds }
    },
    names = (list: Part[]) => list.map((x) => x.path)
  const sorted = (...paths: string[]) => {
    const { companies, left } = sortFiles(paths.map(part))
    return { companies: companies.map(names), left: names(left) }
  }
  const FIVE = ['org.csv', 'entries.csv', 'assets.csv', 'connections.csv', 'controls.csv']
  it('knows what each file holds', () => {
    const csv = loose(saved('csv'))
    expect(csv.map((x) => partsOf(x).filled)).toEqual(SHEET_KEYS.map((k) => [k]))
    for (const format of ['xlsx', 'docx', 'json', 'csv', 'yaml'] as const)
      expect(partsOf(saved(format)).holds).toEqual([...SHEET_KEYS])
    expect(partsOf(text('package.json', '{ "assets": 1 }')).holds).toEqual([])
    expect(partsOf(text('budget.csv', 'month,cost\nMay,100\n')).holds).toEqual([])
    expect(partsOf({ path: 'half.xlsx', bytes: new Uint8Array([80, 75]) })).toEqual({
      path: 'half.xlsx',
      holds: [],
      filled: [],
      reason: 'broken',
    })
    const blank = save(emptyTables('en'), 'xlsx', 'blank', 'en', 'terminal')
    expect(partsOf({ path: 'blank.xlsx', bytes: blank.bytes })).toEqual({
      path: 'blank.xlsx',
      holds: [...SHEET_KEYS],
      filled: ['entries', 'controls'],
    })
  })
  it('puts files with different tables together, and keeps two of the same apart', () => {
    expect(sorted(...FIVE, 'more/risks.csv', 'notes.csv')).toEqual({
      companies: [[...FIVE, 'more/risks.csv']],
      left: [],
    })
    expect(sorted('all.xlsx', 'all (1).xlsx')).toEqual({ companies: [['all.xlsx'], ['all (1).xlsx']], left: [] })
    expect(sorted('one/all.xlsx', ...FIVE.map((x) => `two/${x}`))).toEqual({
      companies: [['one/all.xlsx'], FIVE.map((x) => `two/${x}`)],
      left: [],
    })
    expect(sorted('all.docx', ...FIVE).companies).toEqual([['all.docx'], FIVE])
    expect(sorted()).toEqual({ companies: [], left: [] })
  })
  it('a file with a table that the company already has is left out, and named', () => {
    expect(sorted('all.xlsx', 'risks.xlsx')).toEqual({ companies: [['all.xlsx']], left: ['risks.xlsx'] })
  })
  it('one table in two files stays together when only together they make a company', () => {
    expect(sorted(...FIVE, 'assets-2.csv')).toEqual({ companies: [[...FIVE, 'assets-2.csv']], left: [] })
    const more = text('more.csv', 'Asset name *,Asset type *,Target?,Classification *\nWarehouse,server,,internal\n'),
      { warnings, model } = good([...sheets((rows) => rows), more])
    expect(model.assets.at(-1)!.id).toBe('warehouse')
    expect(remarks(warnings)).toEqual([
      'The table “Assets”: This table is written in more than one place, and all of them were read together: assets.csv, more.csv',
    ])
  })
  it('a name that two records share is asked about', () => {
    const twice = sheets((rows, name) =>
      name === 'assets' ? [...rows, rows[1]!.map((x, i) => (i === 6 ? '' : x))] : rows,
    )
    expect(problems(twice)[0]).toMatch(/More than one record has this name: /)
  })
  it('two companies in one zip file are not mixed', () => {
    const zip = (names: string[]) => ({
      path: 'both.zip',
      bytes: pack(Object.fromEntries(names.map((x) => [x, new TextDecoder().decode(saved('json').bytes)]))),
    })
    expect(openCompany([zip(['a.json'])], 'en').ok).toBe(true)
    expect(openCompany([zip(['a.json', 'b.json'])], 'en')).toEqual({ ok: false, reason: 'severalInside' })
  })
})

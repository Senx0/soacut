import { describe, expect, it } from 'vitest'
import {
  analyze,
  bundleOf,
  checkTables,
  emptyTables,
  filesOf,
  loadIsms,
  newRow,
  nextId,
  paperColumns,
  paperRows,
  READY_KEYS,
  readGrids,
  readyTables,
  readyWords,
  removeRow,
  SHEET_KEYS,
  SHEETS,
  splitBundle,
  tablesOf,
  usedControls,
  WAYS,
  type Grid,
  type Lang,
  type SheetKey,
  type Tables,
} from '@soacut/core'
import { AT, baydar, files } from './sample.ts'

const LANGS = ['ar', 'en'] as const
const sample = () => tablesOf(files())
/** The sample with one cell changed. */
const withCell = (sheet: SheetKey, row: number, cells: Record<string, string>): Tables => {
  const tables = sample()
  tables[sheet] = tables[sheet].map((r, i) => (i === row ? { ...r, ...cells } : r))
  return tables
}
/** The tables the way a person sees them, on pages with their names and headings. */
const paper = (tables: Tables, lang: Lang): Grid[] =>
  SHEET_KEYS.map((sheet) => ({
    name: SHEETS[sheet].title[lang],
    rows: [paperColumns(sheet, tables).map((c) => c.label[lang]), ...paperRows(sheet, tables, lang)],
  }))

describe('files and tables', () => {
  it.each(LANGS)('the fictional company survives the way to tables and back, in %s', (lang) => {
    const { result, troubles } = checkTables(sample(), lang)
    expect(troubles).toEqual([])
    expect(result.model).toEqual(baydar())
  })
  it('a written file explains itself and gives every field a line of its own', () => {
    const lines = filesOf(sample(), 'en').files['exceptions.yaml']!.split('\n')
    expect(lines[0]).toMatch(/^# Exceptions: /)
    expect(lines.filter((x) => /^(- |  )approved_by: /.test(x))).toHaveLength(6)
    expect(filesOf(sample(), 'ar').files['controls.yaml']).toContain('- id: A.8.5 # التحقق الآمن من الهوية')
  })
  it('text that YAML would read as something else stays text', () => {
    const odd = 'yes: [a, b] # 100%',
      tables = withCell('assets', 0, { name: odd, owner: '2027-01-31', 'name.en': '' })
    expect(checkTables(tables, 'ar').result.model!.assets[0]).toMatchObject({ name: odd, owner: '2027-01-31' })
  })
  it.each(LANGS)('one JSON file holds all seven, in %s', (lang) => {
    const parts = splitBundle(bundleOf(filesOf(sample(), lang).files))!
    expect(loadIsms(parts).model).toEqual(baydar())
  })
  it('the problems of such a file count its own lines', () => {
    const yaml = Object.entries(files())
      .map(([name, text]) => `${name.replace('.yaml', '')}:\n${text.replace(/^(?=.)/gm, '  ')}`)
      .join('\n')
    const broken = yaml.replace('approved_by: CISO', 'approved_by:'),
      line = broken.split('\n').findIndex((x) => /approved_by:$/.test(x)) + 1
    expect(loadIsms(splitBundle(yaml)!).model).toEqual(baydar())
    expect(loadIsms(splitBundle(broken)!).problems).toMatchObject([{ file: 'exceptions.yaml', line }])
    expect([splitBundle('beach: true'), splitBundle('{'), splitBundle('')]).toEqual([null, null, null])
  })
})

describe('what is wrong, in the words of the tables', () => {
  const first = (tables: Tables) => {
    const { sheet, row, column, text } = checkTables(tables, 'ar').troubles[0]!
    return [sheet, row, column, text.ar, text.en]
  }
  it('an empty company asks for its name and a target, nothing else', () => {
    const { result, troubles } = checkTables(emptyTables('ar'), 'ar')
    expect(result.model).toBeNull()
    expect(troubles.map((x) => [x.sheet, x.row, x.column, x.text.ar])).toEqual([
      ['org', 0, 'name', 'اكتب «اسم الشركة»'],
      ['assets', null, null, 'اختر هدفاً واحداً على الأقل: «نعم» في خانة «هدف؟» عند أهم أصل'],
    ])
  })
  it('every problem points at its cell and says what belongs there', () => {
    expect(first(withCell('exceptions', 0, { approved_by: '' }))).toEqual([
      'exceptions',
      0,
      'approved_by',
      'اكتب «من وافق عليه»',
      'Write “Approved by”',
    ])
    expect(first(withCell('assets', 1, { type: 'laptop' })).slice(0, 3)).toEqual(['assets', 1, 'type'])
    expect(first(withCell('assets', 1, { type: 'laptop' }))[4]).toMatch(/^Choose “.+” from: .+, .+/)
    expect(first(withCell('evidence', 2, { collected_on: 'yesterday' }))[4]).toContain('like this: 2027-01-31')
    expect(first(withCell('connections', 0, { to: 'internet' }))[4]).toBe(
      '“Internet” is an entry point, an asset is needed here',
    )
    expect(first(withCell('connections', 0, { to: 'printer' }))[4]).toBe(
      'There is no asset with this name: printer. Add it under Assets first',
    )
    expect(first(withCell('connections', 0, { guarded_by: 'A.8.5, A.9.9' })).slice(0, 3)).toEqual([
      'connections',
      0,
      'guarded_by',
    ])
  })
  it('of the two numbers of a score, it points at the wrong one', () => {
    expect(first(withCell('risks', 0, { 'inherent.impact': '9' })).slice(0, 3)).toEqual(['risks', 0, 'inherent.impact'])
    expect(first(withCell('risks', 0, { 'inherent.likelihood': '' })).slice(0, 3)).toEqual([
      'risks',
      0,
      'inherent.likelihood',
    ])
  })
  it('a warning lets the result through', () => {
    const tables = sample()
    tables.assets.push({ ...tables.assets[0]!, id: 'archive', name: 'Archive', 'name.en': '', crown_jewel: 'yes' })
    const { result, troubles } = checkTables(tables, 'en')
    expect(result.model).not.toBeNull()
    expect(troubles).toMatchObject([{ severity: 'warning', sheet: 'assets', row: tables.assets.length - 1 }])
  })
})

describe('changing tables', () => {
  it('a new record takes the next free number and what can be known', () => {
    const tables = sample()
    expect(SHEET_KEYS.slice(1).map((sheet) => nextId(tables, sheet))).toEqual([
      'entry-1',
      'asset-1',
      'C-20',
      'X-01',
      'EX-07',
      'EV-14',
      'R-07',
    ])
    expect(newRow(tables, 'exceptions', AT)).toMatchObject({ approved_on: AT, expires_on: '2027-04-15', control: '' })
    expect(newRow(tables, 'controls', AT)).toMatchObject({ status: 'planned', scope: 'all', guard: 'block' })
  })
  it('taking out an asset takes what only made sense with it, and leaves files that open', () => {
    const tables = sample(),
      index = tables.assets.findIndex((r) => r['id'] === 'dev-laptops'),
      rest = removeRow(tables, 'assets', index)
    expect(JSON.stringify(rest)).not.toContain('dev-laptops')
    expect(checkTables(rest, 'ar').troubles.filter((x) => x.severity === 'error')).toEqual([])
    expect(tables).toEqual(sample())
  })
  it('the controls that change the result come out in order', () => {
    const used = usedControls(sample())
    expect(used).toContain('A.8.5')
    expect(used).toEqual([...used].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })))
    expect(usedControls(emptyTables('en'))).toEqual([])
  })
})

describe('ready-made companies', () => {
  for (const lang of LANGS)
    it.each(READY_KEYS)(`%s in ${lang} has nothing to fix, and every target can be reached`, (key) => {
      const tables = readyTables(key, lang),
        { result, troubles } = checkTables(tables, lang)
      expect(troubles).toEqual([])
      expect(tables.controls).toHaveLength(93)
      const { targets } = analyze(result.model!, { at: AT })
      expect(targets.length).toBeGreaterThan(1)
      // Nothing is implemented until its owner says so, which is why every path is still open.
      expect(targets.every((x) => x.status === 'open')).toBe(true)
      expect(tables.connections.every((r) => r['guarded_by'])).toBe(true)
      const { title, about } = readyWords(key)
      for (const text of [title, about]) expect(text[lang].trim()).not.toBe('')
    })
  it('every common way names controls that can stop it', () => {
    const known = new Set(emptyTables('ar').controls.map((r) => r['id']!))
    for (const way of Object.values(WAYS)) {
      expect(way.controls.length).toBeGreaterThan(0)
      expect(way.controls.every((id) => known.has(id))).toBe(true)
    }
  })
})

describe('tables on paper', () => {
  for (const lang of LANGS)
    it(`what a person sees in ${lang} is read back as it was`, () => {
      for (const tables of [sample(), ...READY_KEYS.map((key) => readyTables(key, lang))]) {
        const back = readGrids(paper(tables, lang))!
        expect(checkTables(back.tables, lang).result.model).toEqual(checkTables(tables, lang).result.model)
      }
    })
  /** One table by its rows, next to the rest of the sample. */
  const read = (sheet: SheetKey, rows: string[][], name = 'Sheet1') =>
    readGrids([...paper(sample(), 'en').filter((x) => x.name !== SHEETS[sheet].title.en), { name, rows }])!

  it('pages may be renamed, and columns moved, left out, or named in the other language', () => {
    const { tables, origins } = read('assets', [
      ['My list'],
      [],
      ['التصنيف', 'Type', 'اسم الأصل *', 'notes to self', 'هدف؟'],
      ['سري', 'خدمة', 'البريد', 'ask Sara', '✓'],
      [],
      ['Internal', 'server', 'Print server', '', 'لا'],
    ])
    expect(tables.assets).toEqual([
      { id: 'asset-1', name: 'البريد', type: 'service', classification: 'confidential', crown_jewel: 'yes' },
      { id: 'print-server', name: 'Print server', type: 'server', classification: 'internal', crown_jewel: '' },
    ])
    expect(origins.assets).toEqual([
      { grid: 'Sheet1', line: 4 },
      { grid: 'Sheet1', line: 6 },
    ])
  })
  it('names lead to their records however they are spelled, and controls by number or by name', () => {
    const { tables } = read('connections', [
      ['From', 'To', 'How does it cross?', 'Controls that stop it'],
      ['INTERNET', 'أجهزه المطورين', 'phishing', '8.7، a 8.23'],
      ['Developer laptops', 'Code repository', 'a session', 'Monitoring; A.8.2 Privileged access'],
      ['Developer laptops', 'The attic', 'stairs', 'none'],
    ])
    expect(tables.connections).toMatchObject([
      { id: 'C-01', from: 'internet', to: 'dev-laptops', guarded_by: 'A.8.7, A.8.23' },
      { id: 'C-02', from: 'dev-laptops', to: 'code-repo', guarded_by: 'A.8.16, A.8.2' },
      { id: 'C-03', to: 'The attic', guarded_by: 'none' },
    ])
  })
  const dated = (...dates: string[]) =>
    read('evidence', [
      ['Control', 'Covers', 'Kind of evidence', 'Collected on', 'Valid until', 'Result'],
      ...dates.map((x) => ['A.8.5', 'All', 'log', x, x, 'Passed']),
    ]).tables.evidence.map((r) => r['collected_on'])
  it('dates are read the way Excel and people write them', () => {
    expect(dated('2027/1/5', '46418', '٢٠٢٧-٠٢-٠١', '2027-01-31T00:00:00')).toEqual([
      '2027-01-05',
      '2027-01-31',
      '2027-02-01',
      '2027-01-31',
    ])
    expect(dated('31/01/2027', '01/02/2027')).toEqual(['2027-01-31', '2027-02-01'])
    expect(dated('01/31/2027', '01/02/2027')).toEqual(['2027-01-31', '2027-01-02'])
  })
  it('a date that can be read in two ways is asked about, not guessed', () => {
    expect(dated('01/02/2027', '03/03/2027')).toEqual(['01/02/2027', '2027-03-03'])
  })
  it('a company without a name yet, or written on two rows, is still one company', () => {
    const heads = ['Company name *', 'ISMS scope', 'Date of the records']
    expect(read('org', [heads]).tables.org).toEqual([{}])
    expect(read('org', [heads, ['Mine', 'Offices'], ['', 'and shops', '2027-01-31']]).tables.org).toEqual([
      { name: 'Mine', scope: 'Offices', as_of: '2027-01-31' },
    ])
  })
  it('finds nothing in tables that are not from the templates', () => {
    expect(
      readGrids([
        {
          name: 'Budget',
          rows: [
            ['Month', 'Cost'],
            ['May', '100'],
          ],
        },
      ]),
    ).toBeNull()
    expect(readGrids([])).toBeNull()
  })
})

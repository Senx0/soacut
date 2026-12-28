import { filesOf, readyTables, tablesOf, type Format, type Tables } from '@soacut/core'
import { save } from '@soacut/core/formats'
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { unzipSync } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import { files } from '../../core/test/sample.ts'
import { inside, keep, places, stamp } from '../src/computer.ts'
import { createFolder } from '../src/folder.ts'
import { filesFor, locate, readSource, type Read } from '../src/source.ts'

let base: string
beforeEach(() => void (base = realpathSync(mkdtempSync(join(tmpdir(), 'soacut-')))))
const at = (...names: string[]) => join(base, ...names)
/** Writes a file, and the folders on the way to it. */
function put(name: string, content: string | Uint8Array): string {
  mkdirSync(at(name, '..'), { recursive: true })
  writeFileSync(at(name), content)
  return at(name)
}
const bytes = (tables: Tables, format: Format = 'xlsx') => save(tables, format, 'x', 'en', 'terminal').bytes
const shop = readyTables('shop', 'en'),
  clinic = readyTables('clinic', 'en'),
  sample = tablesOf(files())
/** Eight CSV files, or seven YAML files, in a folder of their own. */
function unpacked(folder: string, tables: Tables, format: 'csv' | 'yaml') {
  for (const [name, content] of Object.entries(unzipSync(bytes(tables, format))))
    if (!name.endsWith('/')) put(`${folder}/${name.split('/').at(-1)}`, content)
}
const nameOf = (read: Read) => (read.ok ? read.model.org.name : read.reason)
const read = (...paths: string[]) => readSource(paths, 'en')

describe('one company, wherever it is', () => {
  const NAME = { ar: 'بيدر للتجزئة (شركة وهمية)', en: 'Baydar Retail (fictional)' }
  it.each(['xlsx', 'docx', 'csv', 'json', 'yaml'] as const)('a %s file gives the same records', (format) => {
    const end = format === 'csv' || format === 'yaml' ? 'zip' : format,
      one = read(put(`x.${end}`, bytes(sample, format)))
    if (!one.ok) throw new Error(one.reason)
    expect(one.from).toEqual([at(`x.${end}`)])
    expect(one.model.org.name).toMatchObject(format === 'json' || format === 'yaml' ? NAME : { en: NAME.en })
    expect(one.model.assets.map((x) => x.id)).toEqual(sample.assets.map((x) => x['id']))
    expect(one.model.evidence).toHaveLength(sample.evidence.length)
    expect(one.warnings).toEqual([])
  })
  it('a folder with the files in it, or in folders inside it', () => {
    unpacked('csv', sample, 'csv')
    unpacked('deep/er/isms', sample, 'yaml')
    expect(nameOf(read(at('csv')))).toMatchObject({ en: NAME.en })
    expect(nameOf(read(at('deep')))).toMatchObject(NAME)
    put('mixed/notes.txt', 'x')
    put('mixed/~$records.xlsx', 'x') // what Excel leaves there while the file is open
    put('mixed/prices.csv', 'item,price\npen,2')
    put('mixed/records.xlsx', bytes(sample))
    const mixed = read(at('mixed'))
    expect(nameOf(mixed)).toMatchObject({ en: NAME.en })
    expect(mixed).toMatchObject({ from: [at('mixed/records.xlsx')], warnings: [] })
  })
  it('several files that were picked together', () => {
    unpacked('csv', sample, 'csv')
    const names = readdirSync(at('csv')).map((name) => at('csv', name))
    expect(nameOf(read(...names))).toMatchObject({ en: NAME.en })
  })
  it('the website gets the same seven files', () => {
    const path = put('x.xlsx', bytes(shop))
    expect(Object.keys(filesFor([path], 'en')).sort()).toEqual(Object.keys(filesOf(shop, 'en').files).sort())
    createFolder(at('isms'), 'en')
    expect(filesFor([at('isms')], 'en')['org.yaml']).toBe(readFileSync(at('isms/org.yaml'), 'utf8'))
    expect(() => filesFor([at('nope.xlsx')], 'en')).toThrow('missing')
  })
})

describe('a folder with more than one answer', () => {
  it('two companies are never mixed: the user chooses', () => {
    put('one.xlsx', bytes(shop))
    put('two.xlsx', bytes(clinic))
    unpacked('three', sample, 'csv')
    const several = read(base)
    expect(several).toMatchObject({ ok: false, reason: 'several', path: base })
    // Eight CSV files in a folder of their own are offered as that folder.
    expect(!several.ok && several.reason === 'several' && several.choices).toEqual([
      [at('one.xlsx')],
      [at('two.xlsx')],
      [at('three')],
    ])
    expect(read(at('one.xlsx'), at('two.xlsx'))).toMatchObject({ reason: 'several' })
  })
  it('a table next to a whole company is left out, and that is said', () => {
    const evidence = Object.entries(unzipSync(bytes(sample, 'csv'))).find(([name]) => /evidence/i.test(name))!
    put('records.xlsx', bytes(sample))
    put('old evidence.csv', evidence[1])
    const one = read(base)
    expect(one).toMatchObject({ ok: true, from: [at('records.xlsx')] })
    expect(one.ok && one.warnings).toMatchObject([{ code: 'FILE_NOT_READ', severity: 'warning' }])
    expect(one.ok && one.warnings[0]!.file).toMatch(/old evidence\.csv$/)
  })
  it('a table of its own fills the one that is still empty', () => {
    const [name, evidence] = Object.entries(unzipSync(bytes(sample, 'csv'))).find(([x]) => /evidence/i.test(x))!
    put('records.xlsx', bytes({ ...sample, evidence: [] }))
    put(`separate/${name.split('/').at(-1)}`, evidence)
    const one = read(base)
    expect(one.ok && one.model.evidence).toHaveLength(sample.evidence.length)
  })
  it('far more files than a company has are refused before it takes long', () => {
    for (let i = 0; i < 301; i++) put(`many/${i}.csv`, 'a,b\n1,2')
    expect(read(at('many'))).toMatchObject({ reason: 'tooMany' })
  })
})

describe('what cannot be read has one reason', () => {
  it.each([
    ['nothing there', () => at('nope.xlsx'), 'missing'],
    ['an empty file', () => put('x.xlsx', ''), 'empty'],
    ['a format that is not read', () => put('x.pdf', '%PDF-1.7'), 'otherFormat'],
    ['an old Excel file', () => put('x.xls', 'x'), 'otherFormat'],
    ['a damaged file', () => put('x.xlsx', 'PK\x03\x04 and then nothing'), 'broken'],
    ['a file with a password', () => put('x.xlsx', Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3])), 'protected'],
    ['a table about something else', () => put('x.csv', 'item,price\npen,2'), 'notFound'],
    ['a file that is too big', () => put('x.xlsx', new Uint8Array(5 * 1024 * 1024 + 1)), 'tooBig'],
    ['a folder without any', () => (put('a/letter.txt', 'x'), at('a')), 'noFiles'],
    ['a folder with one damaged file', () => (put('b/x.xlsx', 'x'), at('b')), 'broken'],
  ] as const)('%s', (_, make, reason) => {
    expect(read(make())).toMatchObject({ ok: false, reason })
  })
  it('Arabic that was lost when Excel saved it as an old CSV file, alone or as a folder full of them', () => {
    for (const [name, content] of Object.entries(unzipSync(save(sample, 'csv', 'x', 'ar', 'terminal').bytes)))
      put(`lost/${name.split('/').at(-1)}`, new TextDecoder().decode(content).replace(/[\u0600-\u06ff]/g, '?'))
    expect(read(at('lost'))).toMatchObject({ reason: 'lostLetters' })
    expect(read(...readdirSync(at('lost')).map((name) => at('lost', name)))).toMatchObject({ reason: 'lostLetters' })
    put('lost/letter.csv', 'a,b\n1,2')
    expect(read(at('lost'))).toMatchObject({ reason: 'lostLetters' })
  })
  it('a folder and a file at once', () => {
    expect(read(put('x.xlsx', bytes(shop)), base)).toMatchObject({ reason: 'mixed', path: base })
  })
  it.runIf(process.platform !== 'win32' && process.getuid?.() !== 0)('a file that may not be opened', () => {
    chmodSync(put('x.xlsx', bytes(shop)), 0)
    expect(read(at('x.xlsx'))).toMatchObject({ reason: 'locked' })
  })
  it('mistakes keep their table and row, and the seven files their line', () => {
    const wrong = { ...shop, assets: shop.assets.map((r, i) => (i ? r : { ...r, type: 'spaceship' })) }
    const table = read(put('x.xlsx', bytes(wrong)))
    expect(table).toMatchObject({ reason: 'problems', base: '' })
    expect(!table.ok && table.reason === 'problems' && table.problems[0]).toMatchObject({ table: 'Assets' })
    createFolder(at('isms'), 'en')
    writeFileSync(at('isms/assets.yaml'), readFileSync(at('isms/assets.yaml'), 'utf8').replace('owner:', 'ownr:'))
    const seven = read(at('isms'))
    expect(!seven.ok && seven.reason === 'problems' && seven.problems[0]).toMatchObject({ file: 'assets.yaml' })
  })
})

describe('a path that is typed or dragged in', () => {
  it('in quotes, with spaces, after an &, as an address, or from the home folder', () => {
    const path = put('my files/سجلات العيادة.xlsx', 'x')
    for (const typed of [path, ` ${path} `, `"${path}"`, `'${path}'`, `& '${path}'`, pathToFileURL(path).href])
      expect(locate(typed), typed).toEqual([path])
    expect(locate('~')).toEqual([homedir()])
    if (process.platform !== 'win32') expect(locate(path.replaceAll(' ', '\\ '))).toEqual([path])
  })
  it('several at once', () => {
    const [a, b] = [put('a b.csv', 'x'), put('c.csv', 'x')]
    expect(locate(`"${a}" ${b.includes(' ') ? `"${b}"` : b}`)).toEqual([a, b])
  })
  it('one of the seven files stands for its folder, and any other file for itself', () => {
    createFolder(at('isms'), 'en')
    expect(locate(at('isms/risks.yaml'))).toEqual([at('isms')])
    expect(locate(put('risks.csv', 'x'))).toEqual([at('risks.csv')])
  })
  it('a path that leads nowhere comes back whole', () => {
    expect(locate(at('no such/file here.xlsx'))).toEqual([at('no such/file here.xlsx')])
  })
})

describe('files and folders of the computer', () => {
  it('shows the newest files that can be read first, then folders by name', () => {
    put('old.xlsx', 'x')
    put('new.docx', 'x')
    for (const [name, day] of [
      ['old.xlsx', 1],
      ['new.docx', 2],
    ] as const)
      utimesSync(at(name), day * 86_400, day * 86_400)
    for (const name of ['photo.png', '.hidden.csv', '~$old.xlsx', 'b/x.csv', 'A/x.csv', 'node_modules/x.csv'])
      put(name, 'x')
    const found = inside(base)!
    expect(found.files.map((x) => x.name)).toEqual(['new.docx', 'old.xlsx'])
    expect(found.folders.map((x) => x.name)).toEqual(['A', 'b'])
    expect(inside(at('nope'))).toBeNull()
  })
  it('never writes over a file', () => {
    const write = () => keep(at('desk'), 'report.docx', new Uint8Array([1]))
    expect([write(), write(), write()]).toEqual([
      at('desk/report.docx'),
      at('desk/report-2.docx'),
      at('desk/report-3.docx'),
    ])
  })
  it('notices that a file was saved, or went away', () => {
    const path = put('x.csv', 'x'),
      before = stamp([path])
    expect(stamp([path])).toBe(before)
    writeFileSync(path, 'more')
    expect(stamp([path])).not.toBe(before)
    expect(stamp([at('gone')])).toBe('-')
  })
  it('knows the folders of this person, and only the ones that exist', () => {
    for (const { path } of places()) expect(inside(path), path).not.toBeNull()
  })
  it('copies nothing and changes nothing while it reads', () => {
    cpSync(join(import.meta.dirname, '../../../examples/baydar'), at('isms'), { recursive: true })
    const before = readdirSync(at('isms'), { recursive: true }).map((x) => stamp([at('isms', String(x))]))
    read(at('isms'))
    expect(readdirSync(at('isms'), { recursive: true }).map((x) => stamp([at('isms', String(x))]))).toEqual(before)
  })
})

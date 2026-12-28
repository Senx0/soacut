import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { tablesOf, type Format } from '@soacut/core'
import { save } from '@soacut/core/formats'
import { describe, expect, it } from 'vitest'
import { files } from '../../core/test/sample.ts'
import { SAMPLE, soacut } from './tool.ts'

describe('the commands on any file or folder', () => {
  it('a file, or a folder with one in it, gives letter for letter what the seven files give', () => {
    const dir = mkdtempSync(join(tmpdir(), 'soacut-')),
      json = (...args: string[]) => soacut('check', ...args, '--format', 'json', '--lang', 'ar'),
      // The dates of an analysis do not depend on where the records are, and neither does anything else.
      wanted = json(SAMPLE)
    for (const format of ['xlsx', 'docx', 'json', 'csv', 'yaml'] as Format[]) {
      const name = `company.${format === 'csv' || format === 'yaml' ? 'zip' : format}`,
        folder = join(dir, format, 'سجلات الشركة')
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, name), save(tablesOf(files()), format, 'x', 'ar', 'terminal').bytes)
      writeFileSync(join(folder, 'letter.txt'), 'x')
      const { org: _name, ...rest } = JSON.parse(json(join(folder, name)).out)
      const { org: _names, ...same } = JSON.parse(wanted.out)
      expect(rest, format).toEqual(same)
      const whole = json(join(dir, format))
      expect([whole.code, JSON.parse(whole.out).targets], format).toEqual([1, same.targets])
      expect(whole.err).toContain(`سجلات الشركة/${name}`)
      // Without a window, a file in place of a command is checked.
      expect(soacut(join(folder, name)).out).toContain('UNPROVEN  Customer data')
    }
  })
  it('explain and github name the table and the row of a workbook', () => {
    const dir = mkdtempSync(join(tmpdir(), 'soacut-')),
      path = join(dir, 'x.xlsx')
    writeFileSync(path, save(tablesOf(files()), 'xlsx', 'x', 'en', 'terminal').bytes)
    expect(soacut('explain', 'A.8.2@customers-db', path).out).toMatch(/Record: .*x\.xlsx, Evidence, row \d+/)
    expect(soacut('explain', 'A.8.2@nothing', path).err).toContain('is not in the Assets table. Use an id: ')
    expect(soacut('check', path, '--format', 'github').out).toMatch(
      /::error file=.*x\.xlsx,line=5,title=Path to Payroll system is OPEN::/,
    )
  })
  it('init makes an Excel or a Word file, and what is missing in it is listed row by row', () => {
    const dir = mkdtempSync(join(tmpdir(), 'soacut-'))
    for (const name of ['new.xlsx', 'new.docx']) {
      const path = join(dir, 'made', name)
      expect(soacut('init', path)).toMatchObject({ code: 0, out: expect.stringContaining(`Created ${path}`) })
      expect(soacut('init', path)).toMatchObject({ code: 2, err: `${path} is already there, nothing was written` })
      const { code, out } = soacut('validate', path)
      expect(code).toBe(2)
      expect(out).toMatch(/errors: [1-9]\d*, warnings: 0$/)
      expect(out).toContain(`${name}, `)
    }
    expect(readdirSync(join(dir, 'made')).sort()).toEqual(['new.docx', 'new.xlsx'])
  })
  it.each(['en', 'ar'])('a file that cannot be read: exit 2 and one sentence that says what to do, %s', (lang) => {
    const dir = mkdtempSync(join(tmpdir(), 'soacut-')),
      put = (name: string, content: string) => (writeFileSync(join(dir, name), content), join(dir, name))
    for (const path of [
      put('letter.pdf', '%PDF'),
      put('empty.xlsx', ''),
      put('damaged.docx', 'PK\x03\x04'),
      put('prices.csv', 'item,price\npen,2'),
      join(dir, 'nope.xlsx'),
    ])
      for (const command of ['check', 'validate']) {
        const { code, err } = soacut(command, path, '--lang', lang)
        expect([path, code, err.split('\n').length]).toEqual([path, 2, 1])
        expect(err).toMatch(/letter|empty|damaged|prices|nope/)
      }
  })
})

import { describe, expect, it } from 'vitest'
import { analyze, CATALOG, evaluateGuard, loadIsms, messages, starterFiles } from '@soacut/core'
import { files } from './sample.ts'

const codes = (change: Record<string, string>) =>
  loadIsms({ ...files(), ...change }).problems.map((p) => `${p.severity} ${p.code} ${p.file}:${p.line}`)
const edit = (file: string, from: string, to: string) => {
  const text = files()[file]!
  if (!text.includes(from)) throw new Error(`text not found: ${from}`)
  return { [file]: text.replace(from, to) }
}

describe('loading the files', () => {
  it('the fictional company has no problems', () => expect(codes({})).toEqual([]))
  it('Annex A has 93 controls: 37, 8, 14, 34', () =>
    expect([5, 6, 7, 8].map((n) => CATALOG.filter((c) => c.id.startsWith(`A.${n}.`)).length)).toEqual([37, 8, 14, 34]))
  it('starter files are valid in both languages and show an open path', () => {
    for (const lang of ['ar', 'en'] as const) {
      const r = loadIsms(starterFiles(lang))
      expect(r.problems).toEqual([])
      expect(analyze(r.model!, { at: '2027-01-15' }).targets[0]!.status).toBe('open')
    }
  })

  it('a text is one line, and no code in it reaches a terminal', () => {
    const change = edit('exceptions.yaml', 'approved_by: CISO', 'approved_by: "CI\\e[2JSO\\n of  Baydar"')
    expect(loadIsms({ ...files(), ...change }).model!.exceptions[0]!.approved_by).toBe('CI [2JSO of Baydar')
    const [problem] = loadIsms({ ...files(), 'risks.yaml': '- { "i\\e[2Jd": 1 }' }).problems
    expect(problem!.message.en).toBe('Unknown field "i [2Jd"')
  })

  it.each<[string, Record<string, string>, string]>([
    ['YAML syntax error', { 'risks.yaml': '- { id: R-01' }, 'error BAD_YAML risks.yaml:1'],
    [
      'unknown field',
      edit('exceptions.yaml', '  approved_by: CISO', '  aproved_by: CISO'),
      'error UNKNOWN_FIELD exceptions.yaml:5',
    ],
    [
      'undefined YAML alias',
      edit('exceptions.yaml', 'approved_by: CISO', 'approved_by: *ciso'),
      'error BAD_YAML exceptions.yaml:1',
    ],
    [
      'a field named like a JavaScript property',
      edit('exceptions.yaml', '  approved_by: CISO', '  constructor: CISO'),
      'error UNKNOWN_FIELD exceptions.yaml:5',
    ],
    ['missing field', edit('exceptions.yaml', '  approved_by: CISO\n', ''), 'error MISSING_FIELD exceptions.yaml:1'],
    [
      'a date that does not exist',
      edit('exceptions.yaml', '2027-03-31', '2027-02-30'),
      'error BAD_VALUE exceptions.yaml:7',
    ],
    ['value not in the list', edit('evidence.yaml', 'result: pass', 'result: ok'), 'error BAD_VALUE evidence.yaml:7'],
    ['duplicate id', edit('exceptions.yaml', 'id: EX-02', 'id: EX-01'), 'error DUPLICATE_ID exceptions.yaml:8'],
    [
      'unknown asset',
      edit('exceptions.yaml', 'assets: [vpn-contractors]', 'assets: [vpn-partners]'),
      'error UNKNOWN_REF exceptions.yaml:3',
    ],
    ['control not in Annex A', edit('controls.yaml', 'id: A.8.34', 'id: A.8.35'), 'error UNKNOWN_REF controls.yaml:94'],
    [
      'expires before approval',
      edit('exceptions.yaml', 'expires_on: 2027-03-31', 'expires_on: 2026-09-30'),
      'error BAD_DATES exceptions.yaml:7',
    ],
    [
      'two open exceptions for one control and asset',
      edit('exceptions.yaml', 'control: A.8.24', 'control: A.8.22'),
      'error OVERLAP exceptions.yaml:38',
    ],
    [
      'detecting control without a response target',
      edit('controls.yaml', ', response_target_minutes: 60', ''),
      'error NO_RESPONSE_TARGET connections.yaml:14',
    ],
    [
      'no target at all',
      { 'assets.yaml': files()['assets.yaml']!.replaceAll(', crown_jewel: true', '') },
      'error NO_TARGET assets.yaml:1',
    ],
    [
      'connection without a control',
      edit('connections.yaml', 'guarded_by: [A.8.16]', 'guarded_by: []'),
      'warning NO_GUARD connections.yaml:14',
    ],
    [
      'organisational control used as a guard',
      edit('connections.yaml', 'guarded_by: [A.8.26]', 'guarded_by: [A.8.26, A.6.3]'),
      'warning NOT_A_BARRIER connections.yaml:5',
    ],
    [
      'exception on an asset the control does not cover',
      edit('exceptions.yaml', 'assets: [dev-laptops]', 'assets: [dev-laptops, web-store]'),
      'warning USELESS_EXCEPTION exceptions.yaml:17',
    ],
    [
      'target without connections',
      {
        'connections.yaml': files()
          ['connections.yaml']!.split('\n')
          .filter((l) => !l.includes('to: code-repo'))
          .join('\n'),
      },
      'warning ISOLATED_TARGET assets.yaml:11',
    ],
    [
      'incomplete SoA',
      {
        'controls.yaml': files()
          ['controls.yaml']!.split('\n')
          .filter((l) => !l.includes('id: A.5.7,'))
          .join('\n'),
      },
      'warning SOA_INCOMPLETE controls.yaml:1',
    ],
  ])('%s', (_name, change, expected) => expect(codes(change)).toContain(expected))

  it('a whole file is missing', () => {
    const { 'org.yaml': _, ...rest } = files()
    expect(loadIsms(rest)).toMatchObject({ model: null, problems: [{ code: 'MISSING_FILE', file: 'org.yaml' }] })
  })
  it('every message exists in both languages', () => {
    for (const p of loadIsms({ ...files(), 'risks.yaml': '- { id: R-01 }' }).problems) {
      expect(p.message.ar).not.toBe('')
      expect(p.message.en).not.toBe('')
    }
  })
  it('Arabic results are written in Arabic', () => {
    const { model } = loadIsms(files())
    const [first, second] = model!.controls
    first!.status = 'planned'
    second!.status = 'not_applicable'
    const t = messages(model!, 'ar')
    for (const c of [first!, second!]) {
      const g = evaluateGuard({ ...model!, controls: [{ ...c, id: 'A.8.5' }] }, 'A.8.5', 'payroll', '2027-01-15')
      for (const text of [t.soaClaim(c.id), t.short(g)]) expect(text).not.toMatch(/[a-z]/i)
    }
  })
})

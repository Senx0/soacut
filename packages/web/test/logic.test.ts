import { describe, expect, it } from 'vitest'
import { checkTables, emptyTables, readyTables, tablesOf } from '@soacut/core'
import { AT, baydar, files } from '../../core/test/sample.ts'
import {
  cellsOf,
  controlChoices,
  controlGroups,
  derive,
  evidenceState,
  exceptionState,
  plainReport,
  recordPlace,
  recordWords,
  showcase,
  stepsOf,
  troublePlace,
} from '../src/logic.ts'
import { readRoute } from '../src/route.ts'
import { strings } from '../src/strings.ts'

const model = baydar(),
  none = { exceptions: [], fixes: [] }
const statuses = (d: ReturnType<typeof derive>) => Object.fromEntries(d.now.targets.map((t) => [t.asset, t.status]))

describe('what the screens show', () => {
  it('without a trial: reality', () => {
    const d = derive(model, readRoute('#/'), none, 'ar')
    expect([d.at, d.start, d.target!.asset, d.changes]).toEqual([AT, ['internet'], 'code-repo', []])
    expect(d.now).toBe(d.plan)
  })
  it('a trial fix closes the path and its button stays', () => {
    const route = readRoute('#/?target=payroll'),
      fix = derive(model, route, none, 'ar').targetPlan!.fix_all!.options[0]!.fixes[0]!
    const d = derive(model, route, { exceptions: [], fixes: [fix] }, 'ar')
    expect(fix.key).toBe('A.8.5@vpn-contractors')
    expect(statuses(d)).toEqual({ 'code-repo': 'open', payroll: 'closed', 'customers-db': 'closed', backups: 'closed' })
    expect(d.target!.asset).toBe('payroll')
    expect(d.targetPlan!.fix_all!.options.map((o) => o.fixes[0]!.key)).toContain(fix.key)
  })
  it('trying a fix never reorders the targets or moves the selection', () => {
    const fix = derive(model, readRoute('#/'), none, 'ar').targetPlan!.fix_all!.options[0]!.fixes[0]!
    const d = derive(model, readRoute('#/'), { exceptions: [], fixes: [fix] }, 'ar')
    expect(d.targets.map((t) => t.asset)).toEqual(['code-repo', 'payroll', 'customers-db', 'backups'])
    expect(d.target).toMatchObject({ asset: 'code-repo', status: 'closed' })
  })
  it('a trial exception that opens a path gets a fix list of its own', () => {
    const d = derive(
      model,
      readRoute('#/?target=backups'),
      { exceptions: [{ control: 'A.8.16', asset: 'backups' }], fixes: [] },
      'en',
    )
    expect(d.target!.status).toBe('open')
    expect(d.targetPlan!.fix_open!.size).toBe(1)
    expect(d.t.reason(d.target!.path.at(-1)!.guards[0]!.via![0]!)).toContain('TRIAL-1 until 2027-04-15')
  })
  it('the date and the starting point come from the address, unknown ones are ignored', () => {
    const later = derive(model, readRoute('#/?at=2027-05-01&start=dev-laptops'), none, 'ar')
    expect([later.at, later.start, later.custom]).toEqual(['2027-05-01', ['dev-laptops'], 'dev-laptops'])
    const odd = derive(model, readRoute('#/?target=nope&start=nope'), none, 'ar')
    expect([odd.target!.asset, odd.start, odd.custom]).toEqual(['code-repo', ['internet'], undefined])
  })
  it('naming the only entry point is the normal start, so the risk checks stay on', () => {
    const usual = derive(model, readRoute('#/?start=internet'), none, 'ar')
    expect(usual.custom).toBeUndefined()
    expect(usual.now.risks.length).toBeGreaterThan(0)
    const partner = { id: 'partner', name: 'Partner link' },
      two = { ...model, org: { ...model.org, entry_points: [...model.org.entry_points, partner] } }
    expect(derive(two, readRoute('#/?start=internet'), none, 'ar').start).toEqual(['internet'])
    expect(derive(two, readRoute('#/'), none, 'ar').start).toEqual(['internet', 'partner'])
  })
})

describe('records', () => {
  it('state of each record today', () => {
    const states = (list: { id: string }[], of: (x: never) => string) =>
      Object.fromEntries(list.map((x) => [x.id, of(x as never)]))
    expect(states(model.exceptions, (e) => exceptionState(e, AT))).toMatchObject({
      'EX-01': 'open',
      'EX-05': 'closed',
      'EX-06': 'overdue',
    })
    expect(states(model.evidence, (e) => evidenceState(e, AT))).toMatchObject({
      'EV-03': 'failed',
      'EV-04': 'valid',
      'EV-09': 'expired',
    })
    expect(exceptionState(model.exceptions[0]!, '2020-01-01')).toBe('future')
  })
})

describe('the front page and the report', () => {
  it('shows the longest open path, and how many single fixes would cut it', () => {
    const show = showcase(model, 'ar')!
    expect([show.percent, show.target.asset, show.target.path.length, show.fixes]).toEqual([100, 'payroll', 3, 3])
  })
  it('the report is about the company as it is written', () => {
    expect(plainReport(model, 'en')).toContain('As of 2027-01-15. The SoA says 100% implemented.')
  })
})

describe('filling in a company', () => {
  const s = strings('en'),
    sample = tablesOf(files()),
    find = (sheet: keyof typeof sample, id: string) => sample[sheet].findIndex((r) => r['id'] === id)
  it('has a step for each file, with how much is left in it', () => {
    const blank = emptyTables('en'),
      steps = stepsOf(blank, checkTables(blank, 'en').troubles)
    expect(steps.map((x) => [x.tab, x.count, x.left])).toEqual([
      ['org', 1, 1],
      ['assets', 0, 1],
      ['connections', 0, 0],
      ['controls', 93, 0],
      ['exceptions', 0, 0],
      ['evidence', 0, 0],
      ['risks', 0, 0],
    ])
    expect(steps[0]!.sheets).toEqual(['org', 'entries'])
  })
  it('puts the controls that change the result first, and forgets none', () => {
    const { used, rest } = controlGroups(readyTables('shop', 'en')),
      all = [...used, ...rest.flatMap((x) => x.rows)]
    expect(used).toHaveLength(9)
    expect(new Set(all).size).toBe(93)
    expect(rest.map((x) => x.theme)).toEqual([5, 6, 7, 8])
    const choices = controlChoices(sample)
    expect(choices.barriers.length + choices.organisational.length + choices.yours.length).toBe(93)
    expect(choices.barriers).toContain('A.8.5')
  })
  it('asks only for the cells that a record needs', () => {
    const keys = (id: string) => cellsOf(sample, 'controls', find('controls', id)).usual.map((c) => c.key)
    expect(keys('A.8.5')).not.toContain('guard')
    expect(keys('A.8.5')).not.toContain('response_target_minutes')
    const asked = cellsOf(sample, 'controls', find('controls', 'A.8.16')),
      all = [...asked.usual, ...asked.later].map((c) => c.key)
    expect(all).toContain('response_target_minutes')
    const own = { ...sample, controls: [{ id: 'X-01' }] }
    expect(cellsOf(own, 'controls', 0).usual.map((c) => c.key)).toEqual(expect.arrayContaining(['title', 'guard']))
  })
  it('names a record by what a person knows it by', () => {
    expect(recordWords(sample, 'connections', 0, s, 'en').title).toBe('Internet → Staff VPN')
    expect(recordWords(sample, 'exceptions', find('exceptions', 'EX-03'), s, 'ar')).toEqual({
      title: 'A.8.7 الحماية من البرمجيات الخبيثة',
      about: 'أجهزة المطورين',
    })
    expect(recordWords({ ...sample, assets: [{}] }, 'assets', 0, s, 'en').title).toBe('')
  })
  it('says where a problem or a record is written', () => {
    const tables = { ...sample, assets: [{ ...sample.assets[0]!, type: 'laptop' }, ...sample.assets.slice(1)] },
      trouble = checkTables(tables, 'en').troubles[0]!
    expect(troublePlace(trouble, tables, undefined, s, 'en')).toBe('Under Assets: Staff VPN')
    const origins = { ...emptyTables('en'), assets: [{ grid: 'Sheet2', line: 5 }] } as never
    expect(troublePlace(trouble, tables, origins, s, 'en')).toBe('Sheet2, row 5')
    const where = { 'EX-01': { file: 'exceptions.yaml', line: 1 } }
    expect(recordPlace('EX-01', { where }, s)).toBe('exceptions.yaml:1')
    expect(recordPlace('EX-01', { where, bundle: 'all.json' }, s)).toBe('all.json:1')
    expect(recordPlace('EX-01', { where, tables: sample }, s)).toBeNull()
    expect(recordPlace(sample.assets[0]!['id']!, { where, tables: sample, origins }, s)).toBe('Sheet2, row 5')
    expect(recordPlace('TRIAL-1', { where }, s)).toBe(s.results.trialRecord)
  })
})

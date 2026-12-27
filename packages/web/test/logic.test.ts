import { describe, expect, it } from 'vitest'
import { AT, baydar } from '../../core/test/sample.ts'
import { derive, evidenceState, exceptionState } from '../src/logic.ts'
import { readRoute } from '../src/route.ts'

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

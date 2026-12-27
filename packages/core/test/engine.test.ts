import { describe, expect, it } from 'vitest'
import {
  analyze,
  byId,
  diff,
  evaluateGuard,
  forecast,
  newlyExposed,
  withTrialException,
  type Evidence,
  type Exception,
  type GuardResult,
  type Model,
} from '@soacut/core'
import { AT, baydar } from './sample.ts'

const target = (m: Model, id: string, options = {}) =>
  analyze(m, { at: AT, ...options }).targets.find((t) => t.asset === id)!
const keys = (plan: ReturnType<typeof target>['fix_all']) => plan!.options.map((o) => o.fixes.map((f) => f.key))

describe('the fictional company', () => {
  const a = analyze(baydar(), { at: AT })
  it('the SoA says 100% and the paths disagree', () => {
    expect(a.soa).toEqual({ total: 93, applicable: 91, implemented: 91, percent: 100 })
    expect(a.claims).toEqual({ total: 20, holds: 13, unproven: 1, fails: 6 })
    expect(a.targets.map((t) => [t.asset, t.status, t.margin])).toEqual([
      ['code-repo', 'open', 0],
      ['payroll', 'open', 0],
      ['customers-db', 'unproven', 0],
      ['backups', 'closed', 1],
    ])
  })
  it('every path uses the expected connections', () => {
    expect(a.targets.map((t) => t.path.map((s) => s.connection))).toEqual([
      ['C-06', 'C-13'],
      ['C-02', 'C-07', 'C-12'],
      ['C-02', 'C-07', 'C-11'],
      ['C-02', 'C-07', 'C-19'],
    ])
  })
  it('fewest changes', () => {
    expect(keys(a.targets[1]!.fix_all)).toEqual([
      ['A.8.5@vpn-contractors'],
      ['A.8.22@legacy-server'],
      ['A.8.3@payroll'],
    ])
    expect(a.fix_all).toMatchObject({ size: 2, exact: true, truncated: false })
    expect(keys(a.fix_all)[0]).toEqual(['A.8.5@vpn-contractors', 'A.8.7@dev-laptops'])
    expect(a.fix_all!.options).toHaveLength(6)
  })
  it('backups are held by a single substitute control', () => {
    expect(a.targets[3]!.held_by.map((g) => `${g.control}@${g.asset}`)).toEqual(['A.8.16@backups'])
  })
  it('risk scores are checked against the paths', () => {
    expect(a.risks.map((r) => r.claim)).toEqual([
      'unsupported',
      'contradicted',
      'contradicted',
      'supported',
      'supported',
      'supported',
    ])
  })
  it('from an internal asset: how far a breached staff laptop reaches', () => {
    const b = analyze(baydar(), { at: AT, entries: ['staff-laptops'] })
    expect(b.targets.find((t) => t.asset === 'payroll')).toMatchObject({ status: 'closed', margin: 1 })
    expect(b.risks).toEqual([])
  })
  it('starting from a target removes it from the list, repeats change nothing', () => {
    const b = analyze(baydar(), { at: AT, entries: ['payroll', 'payroll'] })
    expect(b.targets.map((t) => t.asset)).toEqual(['backups', 'code-repo', 'customers-db'])
  })
  it('forecast', () => {
    const changed = forecast(baydar(), AT, 180).filter((e) => e.changes.length)
    expect(
      changed.map((e) => [e.date, e.causes.map((c) => c.ref), e.changes.map((c) => [c.asset, c.from, c.to])]),
    ).toEqual([['2027-05-01', ['EV-12', 'EX-04'], [['backups', 'closed', 'unproven']]]])
  })
  it('forecast with a fix applied: what still runs out later', () => {
    const events = forecast(baydar(), AT, 180, { fixes: new Set(['A.8.5@vpn-contractors']) })
    expect(events.flatMap((e) => e.changes.map((c) => [e.date, c.asset, c.kind, c.to]))).toEqual([
      ['2027-05-01', 'backups', 'weaker', 'closed'],
      ['2027-06-11', 'customers-db', 'worse', 'unproven'],
      ['2027-06-16', 'backups', 'worse', 'unproven'],
      ['2027-06-21', 'payroll', 'worse', 'unproven'],
    ])
  })
  it('a trial exception opens a path and is named as the direct cause', () => {
    const m = baydar(),
      before = analyze(m, { at: AT }),
      after = analyze(withTrialException(m, [{ control: 'A.8.16', asset: 'backups' }], AT), { at: AT })
    const [change] = diff(before, after)
    expect(change).toMatchObject({ asset: 'backups', kind: 'worse', from: 'closed', to: 'open' })
    expect(change!.because.map((g) => [g.control, g.refs])).toEqual([['A.8.16', ['TRIAL-1']]])
  })
  it('a trial that spares every target still names the server it exposes', () => {
    const m = baydar(),
      before = analyze(m, { at: AT }),
      after = analyze(withTrialException(m, [{ control: 'A.8.22', asset: 'app-server' }], AT), { at: AT })
    expect(diff(before, after)).toEqual([])
    expect(newlyExposed(m, before, after)).toEqual([{ asset: 'app-server', status: 'open' }])
  })
  it('removing a target counts as worse', () => {
    const m = baydar(),
      hidden = { ...m, assets: m.assets.map((x) => (x.id === 'payroll' ? { ...x, crown_jewel: false } : x)) }
    expect(diff(analyze(m, { at: AT }), analyze(hidden, { at: AT }))).toMatchObject([
      { asset: 'payroll', kind: 'worse', to: 'removed' },
    ])
  })
})

describe('judging one control, one reason at a time', () => {
  // One asset, one control, and one change at a time.
  const evidence = (x: Partial<Evidence> = {}): Evidence => ({
    id: 'EV-01',
    control: 'A.8.5',
    assets: ['db'],
    type: 'x',
    collected_on: '2027-01-01',
    valid_until: '2027-06-01',
    result: 'pass',
    location: 'x',
    ...x,
  })
  const exception = (x: Partial<Exception> = {}): Exception => ({
    id: 'EX-01',
    control: 'A.8.5',
    assets: ['db'],
    reason: 'x',
    approved_by: 'x',
    approved_on: '2027-01-01',
    expires_on: '2027-03-01',
    ...x,
  })
  const model = (x: Partial<Model> = {}): Model => ({
    org: { name: 'x', scope: 'x', entry_points: [{ id: 'internet', name: 'x' }] },
    assets: [{ id: 'db', name: 'db', type: 'database', owner: 'x', classification: 'restricted', crown_jewel: true }],
    connections: [{ id: 'C-01', from: 'internet', to: 'db', how: 'x', guarded_by: ['A.8.5'] }],
    controls: [
      { id: 'A.8.5', status: 'implemented', scope: 'all', owner: 'x', why: 'x' },
      { id: 'A.8.16', status: 'implemented', scope: 'all', owner: 'x', why: 'x', response_target_minutes: 60 },
      { id: 'A.6.3', status: 'implemented', scope: 'all', owner: 'x', why: 'x' },
    ],
    exceptions: [],
    evidence: [evidence()],
    risks: [],
    ...x,
  })
  const control = (x: object) => ({ controls: model().controls.map((c) => (c.id === 'A.8.5' ? { ...c, ...x } : c)) })
  const drill = (minutes: number, x: Partial<Evidence> = {}) =>
    evidence({ id: 'EV-02', control: 'A.8.16', measured_response_minutes: minutes, ...x })
  const judge = (m: Model, id = 'A.8.5') => {
    const { level, reason } = evaluateGuard(m, id, 'db', AT)
    return [level, reason]
  }

  it.each<[string, Partial<Model>, string, string]>([
    ['valid evidence', {}, 'holds', 'OK'],
    ['the last day of validity still counts', { evidence: [evidence({ valid_until: AT })] }, 'holds', 'OK'],
    ['planned', control({ status: 'planned' }), 'fails', 'NOT_IMPLEMENTED'],
    ['not applicable', control({ status: 'not_applicable' }), 'fails', 'NOT_APPLICABLE'],
    ['out of scope', control({ scope: ['other'] }), 'fails', 'OUT_OF_SCOPE'],
    ['open exception', { exceptions: [exception()] }, 'fails', 'EXCEPTION'],
    [
      'exception ran out but was never closed',
      { exceptions: [exception({ expires_on: '2027-01-14' })] },
      'fails',
      'EXCEPTION_OVERDUE',
    ],
    ['closed exception', { exceptions: [exception({ closed_on: AT })] }, 'holds', 'OK'],
    ['exception not started yet', { exceptions: [exception({ approved_on: '2027-01-16' })] }, 'holds', 'OK'],
    [
      'substitute holds',
      { exceptions: [exception({ compensating: ['A.8.16'] })], evidence: [drill(40)] },
      'holds',
      'COMPENSATED',
    ],
    [
      'substitute unproven',
      { exceptions: [exception({ compensating: ['A.8.16'] })], evidence: [] },
      'unproven',
      'EXCEPTION',
    ],
    [
      'substitute too slow',
      { exceptions: [exception({ compensating: ['A.8.16'] })], evidence: [drill(90)] },
      'fails',
      'EXCEPTION',
    ],
    ['no evidence', { evidence: [] }, 'unproven', 'EVIDENCE_MISSING'],
    [
      'evidence dated in the future does not count',
      { evidence: [evidence({ collected_on: '2027-01-16' })] },
      'unproven',
      'EVIDENCE_MISSING',
    ],
    ['expired evidence', { evidence: [evidence({ valid_until: '2027-01-14' })] }, 'unproven', 'EVIDENCE_EXPIRED'],
    [
      'failed after passing',
      { evidence: [evidence(), evidence({ id: 'EV-02', collected_on: '2027-01-10', result: 'fail' })] },
      'fails',
      'EVIDENCE_FAILED',
    ],
    [
      'passed after failing',
      { evidence: [evidence({ result: 'fail' }), evidence({ id: 'EV-02', collected_on: '2027-01-10' })] },
      'holds',
      'OK',
    ],
    [
      'failed and passed on the same day: the failure wins',
      { evidence: [evidence(), evidence({ id: 'EV-02', result: 'fail' })] },
      'fails',
      'EVIDENCE_FAILED',
    ],
  ])('%s', (_name, change, level, reason) => expect(judge(model(change))).toEqual([level, reason]))

  it.each<[string, Evidence[], string, string]>([
    ['response within target', [drill(60)], 'holds', 'OK'],
    ['response too slow', [drill(61)], 'fails', 'RESPONSE_TOO_SLOW'],
    ['an old slow drill still stands', [drill(90, { valid_until: '2027-01-02' })], 'fails', 'RESPONSE_TOO_SLOW'],
    [
      'a newer, faster drill replaces it',
      [drill(90), drill(30, { id: 'EV-03', collected_on: '2027-01-10' })],
      'holds',
      'OK',
    ],
    ['valid evidence without a measurement', [evidence({ control: 'A.8.16' })], 'unproven', 'RESPONSE_UNMEASURED'],
  ])('%s', (_name, list, level, reason) => expect(judge(model({ evidence: list }), 'A.8.16')).toEqual([level, reason]))

  it('a detecting control without a response target is never proven', () => {
    const bare = model({ evidence: [evidence({ control: 'A.8.16' })] })
    for (const c of bare.controls) delete c.response_target_minutes
    expect(judge(bare, 'A.8.16')).toEqual(['unproven', 'RESPONSE_UNMEASURED'])
  })
  it('an organisational control never stops movement, even with evidence', () =>
    expect(judge(model({ evidence: [evidence({ control: 'A.6.3' })] }), 'A.6.3')).toEqual(['fails', 'NOT_A_BARRIER']))
  it('a connection without controls is open, and the fix is to add one', () => {
    const t = target(
      model({ connections: [{ id: 'C-01', from: 'internet', to: 'db', how: 'x', guarded_by: [] }] }),
      'db',
    )
    expect(t.status).toBe('open')
    expect(keys(t.fix_all)).toEqual([['connection:C-01']])
  })
  it('a target without connections is closed but marked isolated', () =>
    expect(target(model({ connections: [] }), 'db')).toMatchObject({
      status: 'closed',
      isolated: true,
      margin: null,
      path: [],
    }))
  it('natural order', () =>
    expect(['A.8.22', 'A.8.5', 'C-10', 'C-2'].sort(byId)).toEqual(['A.8.5', 'A.8.22', 'C-2', 'C-10']))
})

describe('engine against brute force on random networks', () => {
  let seed = 20270115
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!
  const CONTROLS = ['A.8.2', 'A.8.3', 'A.8.5', 'A.8.7', 'A.8.16', 'A.8.22', 'A.6.3']

  function random(): Model {
    const assets = Array.from({ length: 5 + Math.floor(rnd() * 2) }, (_, i) => ({
      id: `n${i}`,
      name: `n${i}`,
      type: 'server' as const,
      owner: 'x',
      classification: 'internal' as const,
      crown_jewel: i < 2,
    }))
    const ids = assets.map((x) => x.id),
      some = (p: number) => CONTROLS.filter(() => rnd() < p)
    const exceptions: Exception[] = [],
      evidence: Evidence[] = []
    for (const control of CONTROLS)
      for (const asset of ids) {
        if (rnd() < 0.2)
          exceptions.push({
            id: `EX-${exceptions.length + 1}`,
            control,
            assets: [asset],
            reason: 'x',
            approved_by: 'x',
            approved_on: '2026-10-01',
            expires_on: pick(['2027-03-01', '2026-12-01']),
            compensating: some(0.25).filter((c) => c !== control),
          })
        for (let i = 0; i < 2; i++)
          if (rnd() < 0.6)
            evidence.push({
              id: `EV-${evidence.length + 1}`,
              control,
              assets: [asset],
              type: 'x',
              collected_on: pick(['2026-06-01', '2026-09-01', '2026-12-01']),
              valid_until: pick(['2027-06-01', '2027-06-01', '2026-12-31']),
              result: rnd() < 0.85 ? 'pass' : 'fail',
              location: 'x',
              ...(control === 'A.8.16' ? { measured_response_minutes: pick([30, 90]) } : {}),
            })
      }
    return {
      org: { name: 'x', scope: 'x', entry_points: [{ id: 'internet', name: 'x' }] },
      assets,
      exceptions,
      evidence,
      risks: [],
      connections: Array.from({ length: 12 + Math.floor(rnd() * 10) }, (_, i) => {
        const to = pick(ids)
        return {
          id: `C-${i + 1}`,
          from: pick(['internet', ...ids].filter((x) => x !== to)),
          to,
          how: 'x',
          guarded_by: some(0.2),
        }
      }),
      controls: CONTROLS.map((id) => ({
        id,
        status: rnd() < 0.9 ? ('implemented' as const) : ('planned' as const),
        scope: rnd() < 0.5 ? ('all' as const) : [pick(ids), 'n0'].filter((x, i, l) => l.indexOf(x) === i),
        owner: 'x',
        why: 'x',
        ...(id === 'A.8.16' ? { response_target_minutes: 60 } : {}),
      })),
    }
  }
  function* subsets(list: string[], size: number, from = 0): Generator<string[]> {
    if (!size) {
      yield []
      return
    }
    for (let i = from; i <= list.length - size; i++)
      for (const rest of subsets(list, size - 1, i + 1)) yield [list[i]!, ...rest]
  }
  const every = (g: GuardResult): GuardResult[] => [g, ...(g.via ?? []).flatMap(every)]

  it('every plan works, no smaller plan exists, and margin is exact', () => {
    let plans = 0,
      margins = 0
    for (let run = 0; run < 250; run++) {
      const m = random(),
        a = analyze(m, { at: AT }),
        guards = a.steps.flatMap((s) => s.guards).flatMap(every)
      const candidates = [
        ...new Set([
          ...guards.filter((g) => g.reason !== 'NOT_A_BARRIER').map((g) => `${g.control}@${g.asset}`),
          ...m.connections.map((c) => `connection:${c.id}`),
        ]),
      ]
      const standing = [
        ...new Set(guards.filter((g) => g.level === 'holds' && !g.via).map((g) => `${g.control}@${g.asset}`)),
      ]
      for (const t of a.targets) {
        const after = (fixes: string[]) => target(m, t.asset, { fixes: new Set(fixes), plans: false }).status
        for (const [plan, done] of [
          [t.fix_open, (s: string) => s !== 'open'],
          [t.fix_all, (s: string) => s === 'closed'],
        ] as const) {
          if (!plan) continue
          plans++
          expect(plan.exact).toBe(true)
          for (const o of plan.options) expect(done(after(o.fixes.map((f) => f.key)))).toBe(true)
          if (plan.size <= 3)
            for (let size = 0; size < plan.size; size++)
              for (const s of subsets(candidates, size))
                if (done(after(s))) throw new Error(`a smaller plan exists: ${s.join(' ')}`)
        }
        if (t.margin === null || t.margin === 0 || t.margin > 3) continue
        margins++
        // Drop a control by adding a failed test dated today.
        const drop = (list: string[]) =>
          target(
            {
              ...m,
              evidence: [
                ...m.evidence,
                ...list.map((k, i): Evidence => ({
                  id: `EV-9${i}`,
                  control: k.split('@')[0]!,
                  assets: [k.split('@')[1]!],
                  type: 'x',
                  collected_on: AT,
                  valid_until: AT,
                  result: 'fail',
                  location: 'x',
                })),
              ],
            },
            t.asset,
            { plans: false },
          ).status
        for (let size = 0; size < t.margin; size++)
          for (const s of subsets(standing, size))
            if (drop(s) !== 'closed') throw new Error(`margin is too high: ${s.join(' ')}`)
        expect([...subsets(standing, t.margin)].some((s) => drop(s) !== 'closed')).toBe(true)
      }
    }
    expect(plans).toBeGreaterThan(200)
    expect(margins).toBeGreaterThan(20)
  }, 60_000)
})

import {
  analyze,
  editsFor,
  editYaml,
  evaluateGuard,
  filesOf,
  loadIsms,
  READY_KEYS,
  readyTables,
  STATUS_RANK,
  tablesOf,
  writeEdits,
  type Edit,
  type Fix,
  type Model,
  type Tables,
} from '@soacut/core'
import { describe, expect, it } from 'vitest'
import { AT, baydar, files } from './sample.ts'

/** The same edits with something in the cells that are left to the user. */
const filled = (edits: Edit[], model: Model): Edit[] =>
  edits.map((x) => {
    const target = model.controls.find((c) => c.id === x.cells['control'])?.response_target_minutes ?? 30,
      own: Record<string, string> = {
        measured_response_minutes: String(target),
        response_target_minutes: '30',
        guarded_by: 'A.8.22',
      }
    return {
      ...x,
      cells: Object.fromEntries(Object.entries(x.cells).map(([key, cell]) => [key, cell || (own[key] ?? 'written')])),
    }
  })
const read = (tables: Tables): Model => {
  const { model, problems } = loadIsms(filesOf(tables, 'en').files)
  if (!model) throw new Error(JSON.stringify(problems.filter((x) => x.severity === 'error')))
  return model
}
/** Every plan that the tool offers for this company. */
function plansOf(model: Model, at: string): Fix[][] {
  const { targets, fix_all } = analyze(model, { at })
  return [...targets.flatMap((x) => [x.fix_open, x.fix_all]), fix_all].flatMap(
    (plan) => plan?.options.map((o) => o.fixes) ?? [],
  )
}

describe('what to write in the files after a change', () => {
  const companies: [string, Tables, string][] = [
    ['the sample', tablesOf(files()), AT],
    ...READY_KEYS.map((k): [string, Tables, string] => [k, readyTables(k, 'en'), '2027-03-01']),
  ]
  it.each(companies)('makes every plan come true: %s', (_, tables, at) => {
    const model = read(tables),
      plans = plansOf(model, at)
    expect(plans.length).toBeGreaterThan(3)
    for (const fixes of plans) {
      const edits = editsFor(model, fixes, at),
        now = read(writeEdits(tables, filled(edits, model))),
        real = analyze(now, { at, plans: false }),
        promised = analyze(model, { at, fixes: new Set(fixes.map((f) => f.key)), plans: false })
      for (const f of fixes)
        if (f.control) expect(evaluateGuard(now, f.control, f.asset!, at).level, f.key).toBe('holds')
      if (fixes.some((f) => f.connection)) continue // that control is for the user to choose
      // Closing an exception can help more than one asset, so the files may do better than the plan, never worse.
      for (const { asset, status } of promised.targets)
        expect(
          STATUS_RANK[real.targets.find((x) => x.asset === asset)!.status],
          `${asset} after ${fixes.map((f) => f.key).join()}`,
        ).toBeLessThanOrEqual(STATUS_RANK[status])
    }
  })

  const fix = (control: string, asset: string): Fix => ({
    key: `${control}@${asset}`,
    control,
    asset,
    reason: 'EXCEPTION',
    refs: [],
  })
  it('asks for nothing that is written already', () => {
    const model = baydar(),
      holding = analyze(model, { at: AT }).targets.flatMap((x) => x.held_by)[0]!
    expect(editsFor(model, [fix(holding.control, holding.asset)], AT)).toEqual([])
  })
  it('closes the exception, widens the scope, and asks for evidence only where it is missing', () => {
    const model = baydar()
    expect(editsFor(model, [fix('A.8.5', 'vpn-contractors')], AT)[0]).toEqual({
      sheet: 'exceptions',
      id: 'EX-01',
      cells: { closed_on: AT },
    })
    const wider = editsFor(model, [fix('A.8.3', 'payroll')], AT)
    expect(wider[0]).toMatchObject({ sheet: 'controls', id: 'A.8.3' })
    expect(wider[0]!.cells['scope']).toMatch(/, payroll$/)
  })
  it('writes one piece of evidence for one control on two assets', () => {
    const tables = readyTables('shop', 'en'),
      model = read(tables),
      [a, b] = model.assets.map((x) => x.id) as [string, string],
      edits = editsFor(model, [fix('A.8.5', a), fix('A.8.5', b)], AT)
    expect(edits.filter((x) => x.sheet === 'evidence').map((x) => x.cells['assets'])).toEqual([`${a}, ${b}`])
    expect(edits.filter((x) => x.sheet === 'controls')).toHaveLength(1)
  })
  it('dates a new test after the one that failed on the same day', () => {
    const model = baydar(),
      control = 'A.8.5',
      asset = 'vpn-staff'
    model.evidence.push({
      id: 'EV-99',
      control,
      assets: [asset],
      type: 'x',
      location: 'x',
      collected_on: AT,
      valid_until: '2027-12-31',
      result: 'fail',
    })
    expect(editsFor(model, [fix(control, asset)], AT)).toMatchObject([
      { sheet: 'evidence', id: null, cells: { collected_on: '2027-01-16' } },
    ])
  })
  it('writes the same as lines of YAML', () => {
    expect(
      editYaml({ sheet: 'evidence', id: null, cells: { control: 'A.8.5', assets: 'a, b', type: '', result: 'pass' } }),
    ).toEqual(['control: A.8.5', 'assets: [a, b]', 'type:', 'result: pass'])
    expect(editYaml({ sheet: 'controls', id: 'A.8.5', cells: { scope: 'all' } })).toEqual(['scope: all'])
  })
})

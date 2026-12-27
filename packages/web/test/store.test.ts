import { describe, expect, it } from 'vitest'
import { loadIsms, type Fix, type GuardResult } from '@soacut/core'
import { baydar, files } from '../../core/test/sample.ts'
import { readRoute } from '../src/route.ts'
import { reducer } from '../src/store.tsx'

type State = Parameters<typeof reducer>[0]
const loaded = loadIsms(files()),
  start: State = {
    loaded: null,
    source: 'sample',
    folder: undefined,
    failed: false,
    lang: 'ar',
    route: readRoute(''),
    trial: { exceptions: [], fixes: [] },
    panel: null,
  }
const fix = (key: string) => ({ key }) as Fix
const run = (actions: Parameters<typeof reducer>[1][], from = start) => actions.reduce(reducer, from)

describe('trial', () => {
  it('keeps one exception for each control and asset, the last one wins', () => {
    const { trial } = run([
      { type: 'addException', trial: { control: 'A.8.5', asset: 'payroll' } },
      { type: 'addException', trial: { control: 'A.8.3', asset: 'payroll' } },
      { type: 'addException', trial: { control: 'A.8.5', asset: 'payroll', compensating: ['A.8.16'] } },
    ])
    expect(trial.exceptions).toEqual([
      { control: 'A.8.3', asset: 'payroll' },
      { control: 'A.8.5', asset: 'payroll', compensating: ['A.8.16'] },
    ])
    const left = run([{ type: 'removeException', trial: { control: 'A.8.5', asset: 'payroll' } }], { ...start, trial })
    expect(left.trial.exceptions).toHaveLength(1)
  })
  it('switches a set of fixes on together and off together', () => {
    const one = run([{ type: 'toggleFixes', fixes: [fix('a')] }]),
      both = run([{ type: 'toggleFixes', fixes: [fix('a'), fix('b')] }], one)
    expect(both.trial.fixes.map((f) => f.key)).toEqual(['a', 'b'])
    expect(run([{ type: 'toggleFixes', fixes: [fix('a'), fix('b')] }], both).trial.fixes).toEqual([])
    expect(run([{ type: 'clearTrial' }], both).trial).toEqual({ exceptions: [], fixes: [] })
  })
  it('survives a saved file in the same folder, not another company', () => {
    const trying = run([
      { type: 'data', loaded, source: 'folder', folder: 'isms' },
      { type: 'toggleFixes', fixes: [fix('a')] },
    ])
    const saved = run([{ type: 'data', loaded, source: 'folder', folder: 'isms' }], trying)
    expect(saved.trial.fixes).toHaveLength(1)
    expect(run([{ type: 'data', loaded, source: 'upload' }], trying).trial.fixes).toEqual([])
  })
})

describe('data', () => {
  it('a failed reload keeps what is on screen', () => {
    expect(run([{ type: 'failed' }]).failed).toBe(true)
    const kept = run([{ type: 'data', loaded, source: 'folder' }, { type: 'failed' }])
    expect([kept.failed, kept.loaded!.model]).toEqual([false, baydar()])
  })
  it('moving to another page closes the open panel', () => {
    const guard = { control: 'A.8.5' } as GuardResult
    const open = run([{ type: 'panel', panel: { type: 'guard', guard, model: loaded.model! } }])
    expect(open.panel).not.toBeNull()
    expect(run([{ type: 'route', route: readRoute('#/map') }], open)).toMatchObject({
      panel: null,
      route: { page: 'map' },
    })
  })
})

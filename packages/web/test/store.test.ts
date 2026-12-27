import { describe, expect, it } from 'vitest'
import { loadIsms, newRow, readyTables, type Fix, type GuardResult } from '@soacut/core'
import { AT, baydar, files } from '../../core/test/sample.ts'
import { readRoute } from '../src/route.ts'
import { reducer, tablesIn } from '../src/store.tsx'

type State = Parameters<typeof reducer>[0]
type Action = Parameters<typeof reducer>[1]
const loaded = loadIsms(files()),
  sample = { files: files(), loaded, source: 'sample' } as const,
  folder = { files: files(), loaded, source: 'folder', folder: 'isms' } as const,
  nothing: State = {
    example: null,
    company: null,
    folder: null,
    failed: false,
    lost: false,
    lang: 'ar',
    route: readRoute('#/example'),
    panel: null,
    spot: null,
  }
const fix = (key: string) => ({ key }) as Fix
const run = (actions: Action[], from: State) => actions.reduce(reducer, from)
const start = run([{ type: 'data', place: 'example', company: sample }], nothing),
  own = run([{ type: 'route', route: readRoute('#/company') }], start)

describe('trial', () => {
  it('keeps one exception for each control and asset, the last one wins', () => {
    const after = run(
      [
        { type: 'addException', trial: { control: 'A.8.5', asset: 'payroll' } },
        { type: 'addException', trial: { control: 'A.8.3', asset: 'payroll' } },
        { type: 'addException', trial: { control: 'A.8.5', asset: 'payroll', compensating: ['A.8.16'] } },
      ],
      start,
    )
    expect(after.example!.trial.exceptions).toEqual([
      { control: 'A.8.3', asset: 'payroll' },
      { control: 'A.8.5', asset: 'payroll', compensating: ['A.8.16'] },
    ])
    const left = run([{ type: 'removeException', trial: { control: 'A.8.5', asset: 'payroll' } }], after)
    expect(left.example!.trial.exceptions).toHaveLength(1)
  })
  it('switches a set of fixes on together and off together', () => {
    const one = run([{ type: 'toggleFixes', fixes: [fix('a')] }], start),
      both = run([{ type: 'toggleFixes', fixes: [fix('a'), fix('b')] }], one)
    expect(both.example!.trial.fixes.map((f) => f.key)).toEqual(['a', 'b'])
    expect(run([{ type: 'toggleFixes', fixes: [fix('a'), fix('b')] }], both).example!.trial.fixes).toEqual([])
    expect(run([{ type: 'clearTrial' }], both).example!.trial).toEqual({ exceptions: [], fixes: [] })
  })
  it('belongs to the company on screen, and leaves the other one alone', () => {
    const both = run(
      [
        { type: 'data', place: 'company', company: { ...folder, source: 'upload' } },
        { type: 'toggleFixes', fixes: [fix('a')] },
      ],
      own,
    )
    expect(both.company!.trial.fixes).toHaveLength(1)
    expect(both.example!.trial.fixes).toEqual([])
  })
  it('survives a saved file in the same folder, not another company', () => {
    const trying = run(
      [
        { type: 'data', place: 'company', company: folder },
        { type: 'toggleFixes', fixes: [fix('a')] },
      ],
      own,
    )
    const again = run([{ type: 'data', place: 'company', company: folder }], trying)
    expect(again.company!.trial.fixes).toHaveLength(1)
    const other = run([{ type: 'data', place: 'company', company: { ...folder, source: 'upload' } }], trying)
    expect(other.company!.trial.fixes).toEqual([])
  })
})

describe('data', () => {
  it('a failed reload keeps what is on screen', () => {
    expect(run([{ type: 'failed' }], nothing).failed).toBe(true)
    const kept = run([{ type: 'data', place: 'company', company: folder }, { type: 'failed' }], nothing)
    expect([kept.failed, kept.company!.loaded.model]).toEqual([false, baydar()])
  })
  it('moving to another page closes the open panel', () => {
    const guard = { control: 'A.8.5' } as GuardResult,
      open = run([{ type: 'panel', panel: { type: 'guard', guard, model: loaded.model! } }], start)
    expect(open.panel).not.toBeNull()
    expect(run([{ type: 'route', route: readRoute('#/example/map') }], open)).toMatchObject({
      panel: null,
      route: { view: 'map' },
    })
  })
})

describe('filling in a company', () => {
  const made = run([{ type: 'edit', change: () => readyTables('clinic', 'ar') }], own)
  it('every change is checked and counts as not saved, and the example stays as it was', () => {
    expect(made.company).toMatchObject({ source: 'made', saved: false, troubles: [] })
    expect(made.company!.loaded.model!.connections).toHaveLength(12)
    expect(made.example).toBe(start.example)
    const saved = run([{ type: 'saved' }], made)
    expect(saved.company!.saved).toBe(true)
    const row = newRow(tablesIn(saved.company!), 'risks', AT),
      more = run([{ type: 'edit', change: (t) => ({ ...t, risks: [...t.risks, row] }) }], saved)
    expect(more.company!.saved).toBe(false)
    // The new risk has no title yet, so there is no result until it has one.
    expect(more.company!.loaded.model).toBeNull()
    expect(more.company!.troubles![0]).toMatchObject({ sheet: 'risks', column: 'title' })
  })
  it('starts empty, or from the files that are open', () => {
    const blank = run([{ type: 'edit', change: (t) => t }], own)
    expect(tablesIn(blank.company!).assets).toEqual([])
    const copy = run(
      [
        { type: 'data', place: 'company', company: folder },
        { type: 'edit', change: (t) => t },
      ],
      own,
    )
    expect(copy.company!).toMatchObject({ source: 'made' })
    expect(copy.company!.loaded.model).toEqual(baydar())
  })
  it('is not thrown away when the folder is read again', () => {
    const kept = run([{ type: 'data', place: 'company', company: folder }], made)
    expect(kept.company).toBe(made.company)
    expect(kept.folder).toBe('isms')
    const closed = run([{ type: 'close' }, { type: 'data', place: 'company', company: folder }], kept)
    expect(closed.company!.source).toBe('folder')
  })
})

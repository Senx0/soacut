import { describe, expect, it } from 'vitest'
import {
  addDays,
  analyze,
  exampleTrial,
  exceptionYaml,
  forecast,
  judgeException,
  loadIsms,
  messages,
  openExceptionOn,
  searchKey,
  timelineBars,
  today,
  trialAssets,
  trialControls,
  trialSubstitutes,
  type Lang,
  type Trial,
} from '@soacut/core'
import { AT, baydar, files } from './sample.ts'

const model = baydar()

describe('trying an exception', () => {
  const judge = (trial: Trial) => {
    const { opens, unproves, weakens, exposed } = judgeException(model, trial, { at: AT })
    return [opens, unproves, weakens, exposed].map((list) => list.map((x) => x.asset))
  }
  it.each<[string, Trial, string[][]]>([
    ['opens a target', { control: 'A.8.16', asset: 'backups' }, [['backups'], [], [], []]],
    ['changes nothing', { control: 'A.8.3', asset: 'customers-db' }, [[], [], [], []]],
    ['exposes a server, no target', { control: 'A.8.22', asset: 'app-server' }, [[], [], [], ['app-server']]],
  ])('%s', (_name, trial, expected) => expect(judge(trial)).toEqual(expected))

  it.each<[string, Trial, object]>([
    ['a target opens', { control: 'A.8.16', asset: 'backups' }, { outcome: 'changes', tone: 'open', relied: true }],
    ['another asset is exposed', { control: 'A.8.22', asset: 'app-server' }, { outcome: 'exposes', tone: 'open' }],
    ['the asset was open all along', { control: 'A.8.5', asset: 'payroll' }, { outcome: 'reached', tone: 'open' }],
    ['the asset was unproven', { control: 'A.8.3', asset: 'customers-db' }, { outcome: 'reached', tone: 'unproven' }],
    ['another control holds', { control: 'A.8.2', asset: 'jump-host' }, { outcome: 'harmless', relied: true }],
    ['no record relies on it', { control: 'A.8.2', asset: 'web-store' }, { outcome: 'harmless', relied: false }],
  ])('says what matters most first: %s', (_name, trial, expected) =>
    expect(judgeException(model, trial, { at: AT })).toMatchObject(expected),
  )
  it('an asset that goes from unproven to open is news, even when it is not a target', () => {
    const plain = {
      ...model,
      assets: model.assets.map((a) => (a.id === 'customers-db' ? { ...a, crown_jewel: false } : a)),
    }
    const result = judgeException(plain, { control: 'A.8.2', asset: 'customers-db' }, { at: AT })
    expect(result).toMatchObject({ outcome: 'exposes', tone: 'open', reached: 'unproven' })
  })
  it('offers only substitutes that hold without the excepted control', () => {
    const offered = (control: string, asset: string) =>
      judgeException(model, { control, asset }, { at: AT }).substitutes.map((c) => c.id)
    expect(offered('A.8.16', 'backups')).toEqual(['A.8.2']) // A.8.22 holds there today, but only through A.8.16
    expect(offered('A.8.22', 'app-server')).toEqual(['A.8.3', 'A.8.8', 'A.8.31'])
    expect(offered('A.8.5', 'vpn-staff')).toEqual([])
    const safe: Trial = { control: 'A.8.16', asset: 'backups', compensating: ['A.8.2'] }
    expect(judgeException(model, safe, { at: AT })).toMatchObject({ outcome: 'harmless', tone: 'closed' })
  })
  it('opens with an example that shows the point', () => {
    expect(exampleTrial(model, { at: AT })).toEqual({ control: 'A.8.16', asset: 'backups' })
    const quiet = { ...model, connections: [] }
    expect(exampleTrial(quiet, { at: AT })).toBeUndefined()
  })

  it('offers only controls and assets where an exception can matter', () => {
    const list = trialControls(model),
      a83 = list.find((c) => c.id === 'A.8.3')!
    expect(list[0]!.id).toBe('A.8.2')
    expect(list.some((c) => c.id === 'A.5.1')).toBe(false)
    expect(trialAssets(model, a83).some((a) => a.id === 'payroll')).toBe(false)
    expect(trialSubstitutes(model, a83, 'customers-db').some((c) => c.id === 'A.8.3')).toBe(false)
    expect(openExceptionOn(model, 'A.8.5', 'vpn-contractors', AT)?.id).toBe('EX-01')
    expect(openExceptionOn(model, 'A.8.5', 'vpn-staff', AT)).toBeUndefined()
  })
  it('the copied record is refused until its reason and approver are filled in', () => {
    const record = exceptionYaml(model, { control: 'A.8.16', asset: 'backups', compensating: ['A.8.3'] }, AT)
    const load = (text: string) => loadIsms({ ...files(), 'exceptions.yaml': `${files()['exceptions.yaml']}${text}` })
    expect(record.split('\n')[0]).toBe('- id: EX-07')
    expect(load(record).problems.map((p) => p.code)).toEqual(['BAD_VALUE', 'BAD_VALUE'])
    const filled = record.replace('reason:', 'reason: Upgrade').replace('approved_by:', 'approved_by: CISO')
    expect(load(filled).problems).toEqual([])
  })

  it('says it in one sentence, in both languages', () => {
    const main = (trial: Trial, lang: Lang) =>
      messages(model, lang).verdict(trial, judgeException(model, trial, { at: AT }), AT).main
    const risky: Trial = { control: 'A.8.16', asset: 'backups' }
    expect(main(risky, 'en')).toEqual(['This exception opens the path to Backups.'])
    expect(main(risky, 'ar')).toEqual(['هذا الاستثناء يفتح الطريق إلى النسخ الاحتياطية.'])
    expect(main({ control: 'A.8.5', asset: 'payroll' }, 'en')).toEqual([
      'The path to Payroll system is already open, even before this exception.',
    ])
    const quiet: Trial = { control: 'A.8.2', asset: 'web-store' },
      { main: first, notes } = messages(model, 'en').verdict(quiet, judgeException(model, quiet, { at: AT }), AT)
    expect(first).toEqual(['This exception opens no path to any target.'])
    expect(notes[0]).toContain('do not say that this control guards')
  })
  it('Arabic counts agree with their noun', () => {
    const t = messages(model, 'ar')
    expect([1, 2, 3, 11].map(t.cutBy)).toEqual([
      'يغلقه تعديل واحد',
      'يغلقه تعديلان',
      'يغلقه 3 تعديلات',
      'يغلقه 11 تعديلاً',
    ])
    expect(t.truth(2, 1)).toBe('والطريق مفتوح إلى هدفين.')
  })
})

describe('dates', () => {
  it('every bar covers the whole period and turns on the right day', () => {
    const now = analyze(model, { at: AT, plans: false }),
      bars = timelineBars(now, forecast(model, AT, 180), 180)
    for (const b of bars) expect(b.segments.reduce((n, s) => n + s.share, 0)).toBeCloseTo(1)
    expect(bars.find((b) => b.asset === 'backups')!.segments).toMatchObject([
      { from: AT, to: '2027-05-01', status: 'closed' },
      { from: '2027-05-01', to: addDays(AT, 180), status: 'unproven' },
    ])
  })
  it('today uses the local calendar', () => expect(today(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05'))
})
it('search ignores case, vowel marks, and spelling variants', () => {
  expect(searchKey('إدارةُ الأنظمة')).toBe(searchKey('اداره الانظمه'))
  expect(searchKey('مستوى VPN')).toBe(searchKey('مستوي vpn'))
})

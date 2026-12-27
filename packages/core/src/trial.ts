import {
  addDays,
  analyze,
  byId,
  diff,
  evaluateGuard,
  guardKind,
  isOpenException,
  newlyExposed,
  withTrialException,
  type AnalyzeOptions,
  type ForecastEvent,
  type Trial,
} from './engine.ts'
import type { Analysis, Control, Exception, Model, Status } from './types.ts'

/**
 * What one exception does on its own, whatever else is on trial.
 * outcome says which sentence comes first. A quiet result is not always good news: the exception may expose an asset
 * that is not a target, or its asset may have been within reach all along.
 */
export function judgeException(model: Model, trial: Trial, options: AnalyzeOptions) {
  const trialModel = withTrialException(model, [trial], options.at)
  const before = analyze(model, { ...options, plans: false }),
    after = analyze(trialModel, { ...options, plans: false }),
    changes = diff(before, after)
  const opens = changes.filter((c) => c.kind === 'worse' && c.to === 'open'),
    unproves = changes.filter((c) => c.kind === 'worse' && c.to === 'unproven'),
    weakens = changes.filter((c) => c.kind === 'weaker'),
    exposed = newlyExposed(model, before, after),
    reached = before.reach[trial.asset] ?? 'closed'
  // Judged with the exception already in place, so a control that leans on the excepted one is not offered.
  const substitutes = trialSubstitutes(model, byControl(model, trial.control), trial.asset).filter(
    (c) => evaluateGuard(trialModel, c.id, trial.asset, options.at).level === 'holds',
  )
  const first = opens[0] ?? unproves[0] ?? weakens[0]
  const outcome: 'changes' | 'exposes' | 'reached' | 'harmless' = first
    ? 'changes'
    : exposed.length
      ? 'exposes'
      : reached !== 'closed'
        ? 'reached'
        : 'harmless'
  const tone: Status = {
    changes: opens.length ? 'open' : unproves.length ? 'unproven' : 'closed',
    exposes: exposed.some((x) => x.status === 'open') ? 'open' : 'unproven',
    reached,
    harmless: 'closed',
  }[outcome] as Status
  return {
    trialModel,
    opens,
    unproves,
    weakens,
    exposed,
    reached, // before the exception
    outcome,
    tone,
    substitutes, // controls that hold on this asset today and could stand in
    /** Do the records say that anything relies on this control at this asset? */
    relied:
      model.connections.some((c) => c.to === trial.asset && c.guarded_by.includes(trial.control)) ||
      model.exceptions.some((e) => e.assets.includes(trial.asset) && e.compensating?.includes(trial.control)),
    /** The target to draw: the first one that changes, else the asset itself when it is a target. */
    target: after.targets.find((x) => x.asset === (first?.asset ?? trial.asset) && !x.isolated),
  }
}
export type Verdict = ReturnType<typeof judgeException>

const byControl = (model: Model, id: string) => model.controls.find((c) => c.id === id)!
const covers = (control: Control, asset: string) => control.scope === 'all' || control.scope.includes(asset)
/** Implemented controls able to stop an attacker, the ones guarding a connection first. */
export function trialControls(model: Model): Control[] {
  const used = new Set(model.connections.flatMap((c) => c.guarded_by))
  return model.controls
    .filter((c) => c.status === 'implemented' && guardKind(c) !== 'none')
    .sort((a, b) => Number(used.has(b.id)) - Number(used.has(a.id)) || byId(a.id, b.id))
}
export const trialAssets = (model: Model, control: Control) => model.assets.filter((a) => covers(control, a.id))
export const trialSubstitutes = (model: Model, control: Control, asset: string) =>
  trialControls(model).filter((c) => c.id !== control.id && covers(c, asset))
/** The exception already open on this control and asset, if any. */
export const openExceptionOn = (model: Model, control: string, asset: string, at: string): Exception | undefined =>
  model.exceptions.find((e) => e.control === control && e.assets.includes(asset) && isOpenException(e, at))

/**
 * The example the try page opens with: the first exception on the map that would let an attacker reach a target,
 * so the page explains itself. Without one, the first control that guards something.
 */
export function exampleTrial(model: Model, options: AnalyzeOptions): Trial | undefined {
  const before = analyze(model, { ...options, plans: false }),
    holding = before.steps
      .flatMap((x) => x.guards.flatMap((g) => [g, ...(g.via ?? [])]))
      .filter((g) => g.reason === 'OK')
      .map(({ control, asset }) => ({ control, asset }))
  const opens = (x: Trial) =>
    diff(before, analyze(withTrialException(model, [x], options.at), { ...options, plans: false })).some(
      (c) => c.kind === 'worse' && c.to === 'open',
    )
  return holding.slice(0, 40).find(opens) ?? holding[0]
}

/** A record to paste into exceptions.yaml. reason and approved_by stay empty on purpose: the checker refuses the file until someone fills them in. */
export function exceptionYaml(model: Model, trial: Trial, at: string): string {
  const next = Math.max(0, ...model.exceptions.map((e) => Number(e.id.slice(3)))) + 1
  return [
    `- id: EX-${String(next).padStart(2, '0')}`,
    `  control: ${trial.control}`,
    `  assets: [${trial.asset}]`,
    '  reason:',
    '  approved_by:',
    `  approved_on: ${at}`,
    `  expires_on: ${addDays(at, 90)}`,
    ...(trial.compensating?.length ? [`  compensating: [${trial.compensating.join(', ')}]`] : []),
    '',
  ].join('\n')
}

export interface Segment {
  from: string
  to: string
  status: Status
  share: number // of the whole period, 0 to 1
}
/** One bar per target: its status over the period. The shares of a bar add up to 1. */
export function timelineBars(now: Analysis, events: ForecastEvent[], days: number) {
  const end = addDays(now.at, days)
  return now.targets.map(({ asset, status }) => {
    const segments: Segment[] = [{ from: now.at, to: end, status, share: 0 }]
    for (const e of events) {
      const next = e.statuses[asset],
        last = segments.at(-1)!
      if (next === undefined || next === last.status) continue
      last.to = e.date
      segments.push({ from: e.date, to: end, status: next, share: 0 })
    }
    for (const s of segments) s.share = (Date.parse(s.to) - Date.parse(s.from)) / 86_400_000 / days
    return { asset, segments: segments.filter((s) => s.share > 0) }
  })
}

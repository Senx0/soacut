import {
  analyze,
  diff,
  isOpenException,
  messages,
  today,
  withTrialException,
  type AnalyzeOptions,
  type Evidence,
  type Exception,
  type Fix,
  type Lang,
  type Model,
  type Trial,
} from '@soacut/core'
import type { Route } from './route.ts'

/** What is on trial. Whole fixes are kept, not only their keys, so the list can still describe them after the date changes. */
export interface TrialState {
  exceptions: Trial[]
  fixes: Fix[]
}

/**
 * Everything the screens show, worked out from the records, the address bar, and the trial.
 * base: reality, only for comparing. plan: with trial exceptions but without trial fixes, the source of every fix list,
 * so the buttons stay in place after a path closes. now: with the whole trial, what every screen draws.
 */
export function derive(model: Model, route: Route, trial: TrialState, lang: Lang) {
  const at = route.at ?? model.org.as_of ?? today()
  const entries = model.org.entry_points.map((e) => e.id)
  // The only entry point is the normal start, not a choice: naming it must not switch off the risk checks.
  const custom = [...(entries.length > 1 ? entries : []), ...model.assets.map((a) => a.id)].find(
    (id) => id === route.start,
  )
  const options: AnalyzeOptions = { at, ...(custom ? { entries: [custom] } : {}) }
  const trialModel = trial.exceptions.length ? withTrialException(model, trial.exceptions, at) : model
  const base = analyze(model, { ...options, plans: false })
  const plan = analyze(trialModel, options)
  const applied: AnalyzeOptions = { ...options, fixes: new Set(trial.fixes.map((f) => f.key)) }
  const now = trial.fixes.length ? analyze(trialModel, applied) : plan
  // Order and default come from reality, so nothing moves under the user's finger while they try things.
  const targets = base.targets.map((b) => now.targets.find((t) => t.asset === b.asset)!)
  const target = targets.find((t) => t.asset === route.target) ?? targets[0]
  return {
    at,
    options, // date and start only
    applied, // the same plus the trial fixes, for the timeline
    custom, // set only when the user moved the start of the attack
    start: custom ? [custom] : entries,
    trialModel,
    t: messages(trialModel, lang),
    base,
    plan,
    now,
    changes: diff(base, now),
    targets,
    target,
    targetPlan: plan.targets.find((t) => t.asset === target?.asset),
  }
}
export type Derived = ReturnType<typeof derive>

export const exceptionState = (e: Exception, at: string) =>
  e.approved_on > at ? 'future' : !isOpenException(e, at) ? 'closed' : e.expires_on < at ? 'overdue' : 'open'
export const evidenceState = (e: Evidence, at: string) =>
  e.collected_on > at ? 'future' : e.result === 'fail' ? 'failed' : e.valid_until < at ? 'expired' : 'valid'

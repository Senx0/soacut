import { CATALOG_BY_ID } from './catalog.ts'
import { QUESTIONS } from './types.ts'
import type {
  Analysis,
  Answer,
  Connection,
  Control,
  Evidence,
  Exception,
  Fix,
  FixPlan,
  Guard,
  GuardResult,
  Level,
  Model,
  Note,
  Reason,
  Status,
  Step,
  TargetResult,
} from './types.ts'

/** Natural order that never changes: A.8.5 before A.8.22, C-2 before C-10. */
export function byId(a: string, b: string): number {
  const x = a.match(/\d+|\D+/g) ?? [],
    y = b.match(/\d+|\D+/g) ?? []
  for (let i = 0; i < x.length && i < y.length; i++) {
    if (x[i] === y[i]) continue
    const n = Number(x[i]) - Number(y[i])
    return Number.isNaN(n) || n === 0 ? (x[i]! < y[i]! ? -1 : 1) : n
  }
  return x.length - y.length
}
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Today on this computer, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export const LEVEL_RANK: Record<Level, number> = { holds: 0, unproven: 1, fails: 2 }
export const STATUS_RANK: Record<Status, number> = { closed: 0, unproven: 1, open: 2 }
const NO_FIXES: ReadonlySet<string> = new Set()

// ============ 1. One control, one asset, one date ============

export function guardKind(control: Control): Guard {
  return CATALOG_BY_ID.get(control.id)?.guard ?? control.guard ?? 'none'
}
export function isOpenException(e: Exception, at: string): boolean {
  return e.approved_on <= at && !(e.closed_on !== undefined && e.closed_on <= at)
}
const covers = (scope: 'all' | string[], asset: string) => scope === 'all' || scope.includes(asset)
const latest = (list: Evidence[]) =>
  [...list].sort((a, b) =>
    a.collected_on === b.collected_on ? byId(a.id, b.id) : a.collected_on < b.collected_on ? 1 : -1,
  )[0]

export function evaluateGuard(
  model: Model,
  controlId: string,
  asset: string,
  at: string,
  fixes: ReadonlySet<string> = NO_FIXES,
  seen: string[] = [],
): GuardResult {
  const key = `${controlId}@${asset}`
  const result = (
    level: Level,
    reason: Reason,
    answers: Answer[],
    refs: string[] = [],
    extra: Partial<GuardResult> = {},
  ): GuardResult => ({
    control: controlId,
    asset,
    level,
    reason,
    refs,
    checks: Object.fromEntries(QUESTIONS.map((q, i) => [q, answers[i] ?? 'skipped'])) as GuardResult['checks'],
    ...extra,
  })

  // Question 1: is it a barrier at all, and does the SoA say it is implemented?
  const control = model.controls.find((c) => c.id === controlId)
  if (!control || guardKind(control) === 'none') return result('fails', 'NOT_A_BARRIER', ['no'])
  const target = control.response_target_minutes,
    timed = target !== undefined || guardKind(control) === 'detect', // detecting is worth nothing without a fast response
    last: Answer = timed ? 'skipped' : 'not_needed'
  if (fixes.has(key)) return result('holds', 'FIXED', ['yes', 'yes', 'yes', 'yes', timed ? 'yes' : 'not_needed'])
  if (control.status === 'not_applicable') return result('fails', 'NOT_APPLICABLE', ['no'])
  if (control.status === 'planned') return result('fails', 'NOT_IMPLEMENTED', ['no'])

  // Question 2: does it cover this very asset?
  if (!covers(control.scope, asset)) return result('fails', 'OUT_OF_SCOPE', ['yes', 'no'])

  // Question 3: no open exception here, or a substitute that holds? The loader guarantees at most one open exception.
  const exception = model.exceptions.find(
    (e) => e.control === controlId && e.assets.includes(asset) && isOpenException(e, at),
  )
  if (exception) {
    const via = (exception.compensating ?? [])
      .filter((c) => c !== controlId && !seen.includes(`${c}@${asset}`))
      .map((c) => evaluateGuard(model, c, asset, at, fixes, [...seen, key]))
      .sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || byId(a.control, b.control))
    const level = via[0]?.level ?? 'fails'
    const reason: Reason =
      level === 'holds' ? 'COMPENSATED' : exception.expires_on < at ? 'EXCEPTION_OVERDUE' : 'EXCEPTION'
    return result(
      level,
      reason,
      ['yes', 'yes', level === 'holds' ? 'yes' : level === 'unproven' ? 'unproven' : 'no'],
      [exception.id],
      via.length ? { via } : {},
    )
  }

  // Question 4: did its latest test pass, and is some evidence still valid today?
  const mine = model.evidence.filter((e) => e.control === controlId && covers(e.assets, asset) && e.collected_on <= at)
  const lastFail = latest(mine.filter((e) => e.result === 'fail'))
  const passes = mine.filter((e) => e.result === 'pass' && (!lastFail || e.collected_on > lastFail.collected_on))
  if (lastFail && !passes.length)
    return result('fails', 'EVIDENCE_FAILED', ['yes', 'yes', 'yes', 'no', last], [lastFail.id])
  const valid = passes.filter((e) => e.valid_until >= at)

  // Question 5: for detecting controls, was the latest measured response within target? A slow drill stands until a newer one replaces it.
  const drill =
    target === undefined ? undefined : latest(passes.filter((e) => e.measured_response_minutes !== undefined))
  if (drill && drill.measured_response_minutes! > target!)
    return result(
      'fails',
      'RESPONSE_TOO_SLOW',
      ['yes', 'yes', 'yes', valid.length ? 'yes' : 'unproven', 'no'],
      [drill.id],
      { measured: drill.measured_response_minutes!, target: target! },
    )

  if (!mine.length) return result('unproven', 'EVIDENCE_MISSING', ['yes', 'yes', 'yes', 'unproven', last])
  if (!valid.length)
    return result('unproven', 'EVIDENCE_EXPIRED', ['yes', 'yes', 'yes', 'unproven', last], [latest(passes)!.id])
  if (timed && !(drill && drill.valid_until >= at))
    return result(
      'unproven',
      'RESPONSE_UNMEASURED',
      ['yes', 'yes', 'yes', 'yes', 'unproven'],
      drill ? [drill.id] : [],
      target === undefined ? {} : { target },
    )
  return result('holds', 'OK', ['yes', 'yes', 'yes', 'yes', timed ? 'yes' : 'not_needed'], [latest(valid)!.id])
}

// ============ 2. Steps and the map ============

interface Edge extends Step {
  keys: string[]
  fixes: Fix[]
}

function toStep(model: Model, c: Connection, at: string, fixes: ReadonlySet<string>): Step {
  const guards = c.guarded_by.map((g) => evaluateGuard(model, g, c.to, at, fixes))
  const closed = fixes.has(`connection:${c.id}`) || guards.some((g) => g.level === 'holds')
  const status: Status = closed ? 'closed' : guards.some((g) => g.level === 'unproven') ? 'unproven' : 'open'
  return { connection: c.id, from: c.from, to: c.to, status, guards }
}

/** Every single change that would close this step on its own. */
function fixesFor(step: Step): Fix[] {
  const out = new Map<string, Fix>()
  const walk = (g: GuardResult): void => {
    if (g.reason !== 'NOT_A_BARRIER') {
      const { control, asset, reason, refs, measured, target } = g
      out.set(`${control}@${asset}`, {
        key: `${control}@${asset}`,
        control,
        asset,
        reason,
        refs,
        ...(measured === undefined ? {} : { measured }),
        ...(target === undefined ? {} : { target }),
      })
    }
    g.via?.forEach(walk)
  }
  step.guards.forEach(walk)
  if (!out.size)
    out.set('', { key: `connection:${step.connection}`, connection: step.connection, reason: 'NO_GUARD', refs: [] })
  return [...out.values()].sort((a, b) => byId(a.key, b.key))
}

type Adjacency = Map<string, Edge[]>
type Passable = (e: Edge) => boolean
function index(edges: Edge[], side: 'from' | 'to'): Adjacency {
  const map: Adjacency = new Map()
  for (const e of edges) map.set(e[side], [...(map.get(e[side]) ?? []), e])
  return map
}
function flood(adj: Adjacency, start: Iterable<string>, pass: Passable, next: 'from' | 'to'): Set<string> {
  const seen = new Set(start),
    queue = [...seen]
  for (let i = 0; i < queue.length; i++)
    for (const e of adj.get(queue[i]!) ?? [])
      if (pass(e) && !seen.has(e[next])) {
        seen.add(e[next])
        queue.push(e[next])
      }
  return seen
}
/** Cheapest path by cost, then by number of steps. Ties go to the connection listed first. A null cost means the connection cannot be used. */
function cheapestPath(adj: Adjacency, start: string[], goal: string, cost: (e: Edge) => number | null): Edge[] | null {
  const best = new Map<string, { main: number; steps: number; via: Edge | null }>(
    start.map((s) => [s, { main: 0, steps: 0, via: null }]),
  )
  const done = new Set<string>()
  for (;;) {
    let at: string | undefined
    for (const [node, b] of best) {
      if (done.has(node)) continue
      const a = at === undefined ? undefined : best.get(at)!
      if (!a || b.main < a.main || (b.main === a.main && b.steps < a.steps)) at = node
    }
    if (at === undefined) return null
    if (at === goal) break
    done.add(at)
    const here = best.get(at)!
    for (const e of adj.get(at) ?? []) {
      const c = cost(e)
      if (c === null || done.has(e.to)) continue
      const next = { main: here.main + c, steps: here.steps + 1, via: e },
        old = best.get(e.to)
      if (!old || next.main < old.main || (next.main === old.main && next.steps < old.steps)) best.set(e.to, next)
    }
  }
  const path: Edge[] = []
  for (let e = best.get(goal)!.via; e; e = best.get(e.from)!.via) path.unshift(e)
  return path
}

// ============ 3. Fewest changes that cut every path ============

/** Limits that keep the search short: largest plan, connections examined, plans collected, plans returned. */
const MAX_FIXES = 8,
  WORK_LIMIT = 5_000_000,
  MAX_FOUND = 500,
  MAX_OPTIONS = 10

/**
 * Complete search. Any plan must close some step of the first path found, so try every change on that path and repeat, for size 1, then 2, then 3.
 * The first size that works is the smallest. If the search grows too large, fall back to a good plan and say exact: false.
 */
function planFixes(edges: Edge[], start: string[], goals: string[], pass: Passable): FixPlan | null {
  const adj = index(edges, 'from'),
    wanted = new Set(goals),
    byKey = new Map(edges.flatMap((e) => e.fixes.map((f) => [f.key, f] as const)))
  let work = 0
  const findPath = (applied: ReadonlySet<string>): Edge[] | null => {
    const via = new Map<string, Edge | null>(start.map((s) => [s, null])),
      queue = [...start]
    for (let i = 0; i < queue.length; i++) {
      for (const e of adj.get(queue[i]!) ?? []) {
        work++
        if (!pass(e) || via.has(e.to) || e.keys.some((k) => applied.has(k))) continue
        via.set(e.to, e)
        if (wanted.has(e.to)) {
          const path: Edge[] = []
          for (let s: Edge | null = e; s; s = via.get(s.from) ?? null) path.unshift(s)
          return path
        }
        queue.push(e.to)
      }
    }
    return null
  }
  const reachableAfter = (keys: string[]) => {
    const applied = new Set(keys)
    return (
      flood(adj, start, (e) => e.status !== 'closed' && !e.keys.some((k) => applied.has(k)), 'to').size - start.length
    )
  }
  const plan = (sets: string[][], exact: boolean): FixPlan => {
    const options = sets
      .map((s) => [...s].sort(byId))
      .map((keys) => ({ keys, still_reachable: reachableAfter(keys) }))
      .sort((a, b) => a.still_reachable - b.still_reachable || byId(a.keys.join(' '), b.keys.join(' ')))
    return {
      size: options[0]!.keys.length,
      exact,
      truncated: options.length > MAX_OPTIONS,
      options: options
        .slice(0, MAX_OPTIONS)
        .map(({ keys, still_reachable }) => ({ fixes: keys.map((k) => byKey.get(k)!), still_reachable })),
    }
  }
  if (!findPath(NO_FIXES)) return null

  for (let size = 1; size <= MAX_FIXES && work <= WORK_LIMIT; size++) {
    const found: string[][] = [],
      tried = new Set<string>()
    const search = (keys: string[]): void => {
      const id = [...keys].sort().join(' ')
      if (tried.has(id) || work > WORK_LIMIT || found.length >= MAX_FOUND) return
      tried.add(id)
      const path = findPath(new Set(keys))
      if (!path) {
        found.push(keys)
        return
      }
      if (keys.length < size) for (const k of new Set(path.flatMap((e) => e.keys))) search([...keys, k])
    }
    search([])
    if (found.length && work <= WORK_LIMIT) return plan(found, true)
  }
  // Fallback: keep taking the change that leaves the fewest assets exposed, then drop whatever turned out unnecessary.
  let keys: string[] = []
  for (let path = findPath(new Set(keys)); path; path = findPath(new Set(keys))) {
    const choices = [...new Set(path.flatMap((e) => e.keys))].sort(
      (a, b) => reachableAfter([...keys, a]) - reachableAfter([...keys, b]) || byId(a, b),
    )
    keys.push(choices[0]!)
  }
  for (const k of [...keys]) {
    const less = keys.filter((x) => x !== k)
    if (!findPath(new Set(less))) keys = less
  }
  return plan([keys], false)
}

// ============ 4. The full analysis ============

/** The controls really holding this step, without repeats. An excepted control is replaced by its substitutes. All of them must fall for the step to fall. */
function pillars(guards: GuardResult[]): GuardResult[] {
  const found = new Map<string, GuardResult>()
  const walk = (g: GuardResult): void => {
    if (g.level !== 'holds') return
    if (g.via) g.via.forEach(walk)
    else found.set(`${g.control}@${g.asset}`, g)
  }
  guards.forEach(walk)
  return [...found.values()]
}

export interface AnalyzeOptions {
  at: string
  fixes?: ReadonlySet<string>
  entries?: string[]
  plans?: boolean
}

export function analyze(model: Model, options: AnalyzeOptions): Analysis {
  const { at, fixes = NO_FIXES, plans = true } = options
  const start = [...new Set(options.entries ?? model.org.entry_points.map((e) => e.id))].sort(byId)
  const edges: Edge[] = [...model.connections]
    .sort((a, b) => byId(a.id, b.id))
    .map((c) => {
      const step = toStep(model, c, at, fixes),
        list = fixesFor(step)
      return { ...step, fixes: list, keys: list.map((f) => f.key) }
    })
  const out = index(edges, 'from'),
    into = index(edges, 'to')
  const isOpen: Passable = (e) => e.status === 'open',
    isWeak: Passable = (e) => e.status !== 'closed'
  const openSet = flood(out, start, isOpen, 'to'),
    weakSet = flood(out, start, isWeak, 'to')
  const statusOf = (asset: string): Status => (openSet.has(asset) ? 'open' : weakSet.has(asset) ? 'unproven' : 'closed')
  const strip = ({ connection, from, to, status, guards }: Edge): Step => ({ connection, from, to, status, guards })

  const targets: TargetResult[] = model.assets
    .filter((a) => a.crown_jewel && !start.includes(a.id)) // a target we start from is not a target
    .map(({ id }) => {
      const status = statusOf(id)
      const cost = (e: Edge): number | null =>
        status === 'open'
          ? isOpen(e)
            ? 0
            : null
          : status === 'unproven'
            ? isWeak(e)
              ? e.status === 'unproven'
                ? 1
                : 0
              : null
            : e.status === 'closed'
              ? Math.max(1, pillars(e.guards).length)
              : 0
      const path = cheapestPath(out, start, id, cost)
      const pass = status === 'open' ? isOpen : isWeak
      const before = status === 'open' ? openSet : weakSet,
        after = flood(into, [id], pass, 'from')
      return {
        asset: id,
        status,
        isolated: path === null,
        path: (path ?? []).map(strip),
        corridor:
          status === 'closed'
            ? []
            : edges.filter((e) => pass(e) && before.has(e.from) && after.has(e.to)).map((e) => e.connection),
        margin: path === null ? null : status === 'closed' ? path.reduce((n, e) => n + cost(e)!, 0) : 0,
        held_by: status === 'closed' ? (path ?? []).flatMap((e) => pillars(e.guards)) : [],
        fix_open: plans && status === 'open' ? planFixes(edges, start, [id], isOpen) : null,
        fix_all: plans && status !== 'closed' ? planFixes(edges, start, [id], isWeak) : null,
      }
    })
    .sort(
      (a, b) =>
        STATUS_RANK[b.status] - STATUS_RANK[a.status] ||
        (a.margin ?? 1e9) - (b.margin ?? 1e9) ||
        byId(a.asset, b.asset),
    )

  const claims = new Map(edges.flatMap((e) => e.guards).map((g) => [`${g.control}@${g.asset}`, g.level]))
  const count = (l: Level) => [...claims.values()].filter((x) => x === l).length
  const applicable = model.controls.filter((c) => c.status !== 'not_applicable'),
    done = applicable.filter((c) => c.status === 'implemented')
  const guarding = new Set(claims.keys())
  model.exceptions.forEach((e) =>
    e.compensating?.forEach((c) =>
      e.assets.forEach((a) => guarding.has(`${e.control}@${a}`) && guarding.add(`${c}@${a}`)),
    ),
  )

  const notes: Note[] = [
    ...model.exceptions
      .filter((e) => isOpenException(e, at) && e.expires_on < at)
      .map((e): Note => ({
        code: 'EXCEPTION_OVERDUE',
        ref: e.id,
        control: e.control,
        assets: e.assets,
        date: e.expires_on,
      })),
    ...model.evidence
      .filter(
        (e) => e.result === 'pass' && e.collected_on <= at && e.valid_until >= at && e.valid_until <= addDays(at, 30),
      )
      .filter((e) =>
        [...guarding].some((k) => k.startsWith(`${e.control}@`) && covers(e.assets, k.slice(e.control.length + 1))),
      )
      .map((e): Note => ({
        code: 'EVIDENCE_ENDING',
        ref: e.id,
        control: e.control,
        assets: e.assets === 'all' ? [] : e.assets,
        date: e.valid_until,
      })),
  ].sort((a, b) => byId(a.date, b.date) || byId(a.ref, b.ref))

  const exposed = targets.filter((t) => t.status !== 'closed').map((t) => t.asset)
  return {
    at,
    soa: {
      total: model.controls.length,
      applicable: applicable.length,
      implemented: done.length,
      percent: applicable.length ? Math.floor((100 * done.length) / applicable.length) : 0,
    },
    claims: { total: claims.size, holds: count('holds'), unproven: count('unproven'), fails: count('fails') },
    targets,
    reach: Object.fromEntries(model.assets.map((a) => [a.id, statusOf(a.id)])),
    steps: edges.map(strip),
    fix_all: plans && exposed.length ? planFixes(edges, start, exposed, isWeak) : null,
    // Risks are written with an outside attacker in mind, so they are skipped when starting from an internal asset.
    risks: options.entries
      ? []
      : [...model.risks]
          .sort((a, b) => byId(a.id, b.id))
          .map((r) => {
            const status = statusOf(r.asset)
            return {
              risk: r.id,
              asset: r.asset,
              residual: r.residual.likelihood * r.residual.impact,
              claim: status === 'open' ? 'contradicted' : status === 'unproven' ? 'unsupported' : 'supported',
            }
          }),
    notes,
  }
}

// ============ 5. Compare, try, look ahead ============

/** worse: the status got worse. weaker: same status, fewer controls holding it. better: everything else. */
export interface TargetChange {
  asset: string
  kind: 'worse' | 'weaker' | 'better'
  from: Status | 'absent'
  to: Status | 'removed'
  margin_from: number | null
  margin_to: number | null
  because: GuardResult[]
}

/** Difference between two analyses. Removing a target counts as worse, so nobody can hide a path by deleting its target. */
export function diff(before: Analysis, after: Analysis): TargetChange[] {
  const old = new Map(before.targets.map((t) => [t.asset, t])),
    now = new Map(after.targets.map((t) => [t.asset, t]))
  const all = (g: GuardResult): GuardResult[] => [g, ...(g.via ?? []).flatMap(all)]
  const levels = new Map(
    before.steps
      .flatMap((s) => s.guards)
      .flatMap(all)
      .map((g) => [`${g.control}@${g.asset}`, g.level]),
  )
  const fell = (g: GuardResult) => LEVEL_RANK[g.level] > LEVEL_RANK[levels.get(`${g.control}@${g.asset}`) ?? 'holds']
  // Direct cause: when a control fell because its substitute fell, report the substitute.
  const root = (g: GuardResult): GuardResult[] => {
    const deeper = (g.via ?? []).filter((v) => levels.has(`${v.control}@${v.asset}`) && fell(v))
    return deeper.length ? deeper.flatMap(root) : [g]
  }
  const changes: TargetChange[] = []
  for (const asset of [...new Set([...old.keys(), ...now.keys()])].sort(byId)) {
    const a = old.get(asset),
      b = now.get(asset)
    if (a && b && a.status === b.status && a.margin === b.margin) continue
    const from = a?.status ?? 'absent',
      to = b?.status ?? 'removed',
      step = b ? STATUS_RANK[b.status] - (a ? STATUS_RANK[a.status] : 0) : 1
    changes.push({
      asset,
      from,
      to,
      margin_from: a?.margin ?? null,
      margin_to: b?.margin ?? null,
      kind:
        step > 0 ? 'worse' : step === 0 && a && (b!.margin ?? Infinity) < (a.margin ?? Infinity) ? 'weaker' : 'better',
      because: (b?.path ?? [])
        .flatMap((s) => s.guards)
        .filter(fell)
        .flatMap(root),
    })
  }
  return changes
}

export interface Exposure {
  asset: string
  status: Status
}
/** Assets other than targets that became easier to reach. A change can leave every target alone and still expose a server. */
export function newlyExposed(model: Model, before: Analysis, after: Analysis): Exposure[] {
  return model.assets
    .filter((a) => !a.crown_jewel)
    .map((a) => ({ asset: a.id, status: after.reach[a.id]! }))
    .filter((x) => STATUS_RANK[x.status] > STATUS_RANK[before.reach[x.asset] ?? 'closed'])
}

export interface Trial {
  control: string
  asset: string
  compensating?: string[]
}
/** A copy of the records with trial exceptions added, to see their effect before approving them. */
export function withTrialException(model: Model, trials: Trial[], at: string): Model {
  const extra = trials
    .filter(
      (t) =>
        !model.exceptions.some((e) => e.control === t.control && e.assets.includes(t.asset) && isOpenException(e, at)),
    )
    .map((t, i): Exception => ({
      id: `TRIAL-${i + 1}`,
      control: t.control,
      assets: [t.asset],
      reason: { ar: 'استثناء تجريبي', en: 'Trial exception' },
      approved_by: '-',
      approved_on: at,
      expires_on: addDays(at, 90),
      compensating: t.compensating ?? [],
    }))
  return { ...model, exceptions: [...model.exceptions, ...extra] }
}

export type Cause = {
  type: 'evidence_expired' | 'evidence_added' | 'exception_overdue' | 'exception_started' | 'exception_closed'
  ref: string
}
export interface ForecastEvent {
  date: string
  causes: Cause[]
  changes: TargetChange[]
  statuses: Record<string, Status>
}

/** Reruns the analysis on every date a record changes and reports the effect on targets. Nothing is guessed. */
export function forecast(
  model: Model,
  at: string,
  days: number,
  options: Pick<AnalyzeOptions, 'entries' | 'fixes'> = {},
): ForecastEvent[] {
  const end = addDays(at, days),
    when = new Map<string, Cause[]>()
  const add = (date: string | undefined, type: Cause['type'], ref: string) => {
    if (date !== undefined && date > at && date <= end) when.set(date, [...(when.get(date) ?? []), { type, ref }])
  }
  for (const e of model.evidence) {
    add(e.collected_on, 'evidence_added', e.id)
    if (e.result === 'pass') add(addDays(e.valid_until, 1), 'evidence_expired', e.id)
  }
  for (const e of model.exceptions) {
    add(e.approved_on, 'exception_started', e.id)
    add(e.closed_on, 'exception_closed', e.id)
    if (!(e.closed_on !== undefined && e.closed_on <= addDays(e.expires_on, 1)))
      add(addDays(e.expires_on, 1), 'exception_overdue', e.id)
  }
  const run = (date: string) => analyze(model, { ...options, at: date, plans: false })
  let previous = run(at)
  return [...when.keys()].sort().map((date) => {
    const current = run(date),
      changes = diff(previous, current)
    previous = current
    return {
      date,
      causes: when.get(date)!.sort((a, b) => byId(a.ref, b.ref)),
      changes,
      statuses: Object.fromEntries(current.targets.map((t) => [t.asset, t.status])),
    }
  })
}

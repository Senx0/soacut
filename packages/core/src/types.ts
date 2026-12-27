export type Lang = 'ar' | 'en'
export type Text = string | { ar: string; en: string }

export interface EntryPoint {
  id: string
  name: Text
  description?: Text
}
export interface Org {
  name: Text
  scope: Text
  as_of?: string
  entry_points: EntryPoint[]
}

export interface Asset {
  id: string
  name: Text
  type: 'network' | 'server' | 'database' | 'application' | 'endpoint' | 'storage' | 'service'
  owner: string
  classification: 'public' | 'internal' | 'confidential' | 'restricted'
  crown_jewel?: boolean
  notes?: Text
}
export interface Connection {
  id: string
  from: string
  to: string
  how: Text
  guarded_by: string[]
}

export interface Control {
  id: string
  status: 'implemented' | 'planned' | 'not_applicable'
  scope: 'all' | string[]
  owner: string
  why: Text
  response_target_minutes?: number
  title?: Text
  guard?: Guard // custom X- controls only
}
export interface Exception {
  id: string
  control: string
  assets: string[]
  reason: Text
  approved_by: string
  approved_on: string
  expires_on: string
  closed_on?: string
  compensating?: string[]
}
export interface Evidence {
  id: string
  control: string
  assets: 'all' | string[]
  type: Text
  collected_on: string
  valid_until: string
  result: 'pass' | 'fail'
  location: string
  measured_response_minutes?: number
}
export interface Score {
  likelihood: number
  impact: number
}
export interface Risk {
  id: string
  title: Text
  asset: string
  owner: string
  inherent: Score
  treatment: 'modify' | 'accept' | 'avoid' | 'share'
  controls: string[]
  residual: Score
}

export interface Model {
  org: Org
  assets: Asset[]
  connections: Connection[]
  controls: Control[]
  exceptions: Exception[]
  evidence: Evidence[]
  risks: Risk[]
}

/** block stops movement. detect spots it and counts only if the response is fast. none is organisational and never stops an attacker. */
export type Guard = 'block' | 'detect' | 'none'
export interface CatalogEntry {
  id: string
  ar: string
  en: string
  guard: Guard
}

// ---------- Engine results ----------
export type Level = 'holds' | 'unproven' | 'fails'
export type Status = 'closed' | 'unproven' | 'open'
export type Reason =
  | 'OK'
  | 'COMPENSATED'
  | 'FIXED'
  | 'NOT_A_BARRIER'
  | 'NOT_APPLICABLE'
  | 'NOT_IMPLEMENTED'
  | 'OUT_OF_SCOPE'
  | 'EXCEPTION'
  | 'EXCEPTION_OVERDUE'
  | 'EVIDENCE_FAILED'
  | 'EVIDENCE_MISSING'
  | 'EVIDENCE_EXPIRED'
  | 'RESPONSE_TOO_SLOW'
  | 'RESPONSE_UNMEASURED'

/** The questions in order. skipped: an earlier answer already decided. not_needed: the control has no response target. */
export const QUESTIONS = ['implemented', 'coverage', 'exception', 'evidence', 'response'] as const
export type Question = (typeof QUESTIONS)[number]
export type Answer = 'yes' | 'no' | 'unproven' | 'skipped' | 'not_needed'

export interface GuardResult {
  control: string
  asset: string
  level: Level
  reason: Reason
  checks: Record<Question, Answer>
  refs: string[] // records behind the result, such as EX-01
  measured?: number
  target?: number // response reasons only
  via?: GuardResult[] // substitutes that were examined
}
export interface Step {
  connection: string
  from: string
  to: string
  status: Status
  guards: GuardResult[]
}

export interface Fix {
  key: string
  control?: string
  asset?: string
  connection?: string
  reason: Reason | 'NO_GUARD'
  refs: string[]
  measured?: number
  target?: number
}
export interface FixPlan {
  size: number
  exact: boolean
  truncated: boolean
  options: { fixes: Fix[]; still_reachable: number }[]
}

export interface TargetResult {
  asset: string
  status: Status
  isolated: boolean // no recorded path leads here at all
  path: Step[] // the main path, or the weakest one when closed
  corridor: string[] // every connection that some live path uses
  margin: number | null // how many controls must fall before a path opens, 0 if one already is
  held_by: GuardResult[] // the controls holding the weakest path, margin is their count
  fix_open: FixPlan | null // fewest changes that remove every confirmed path
  fix_all: FixPlan | null // fewest changes that close the target
}
export interface RiskResult {
  risk: string
  asset: string
  claim: 'supported' | 'unsupported' | 'contradicted'
  residual: number
}
export interface Note {
  code: 'EXCEPTION_OVERDUE' | 'EVIDENCE_ENDING'
  ref: string
  control: string
  assets: string[]
  date: string
}

export interface Analysis {
  at: string
  soa: { total: number; applicable: number; implemented: number; percent: number }
  claims: { total: number; holds: number; unproven: number; fails: number }
  targets: TargetResult[]
  reach: Record<string, Status> // status of every asset, not only targets
  steps: Step[]
  fix_all: FixPlan | null // fewest changes that close every target at once
  risks: RiskResult[]
  notes: Note[]
}

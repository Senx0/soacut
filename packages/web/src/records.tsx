import type { ReactNode } from 'react'
import { guardKind, say, searchKey, type GuardResult, type Text } from '@soacut/core'
import { evidenceState, exceptionState, recordPlace } from './logic.ts'
import { Code, Rich, StatusWord } from './parts/ui.tsx'
import type { Tab } from './route.ts'
import type { Site } from './store.tsx'

export interface Row {
  id: string
  title: ReactNode
  state?: ReactNode // the one thing to notice about this record today
  cells: [label: string, value: ReactNode][]
  search: string
  tags: string[] // for the SoA filters
}
type Tone = 'good' | 'doubt' | 'bad' | 'plain'
const Word = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className="word" data-tone={tone}>
    {children}
  </span>
)

/** Every record of one file as labelled values. The records page, and the panel behind each wall, both draw from here. */
export function rowsOf(site: Site, tab: Tab): Row[] {
  const { model, where, company, d, s } = site,
    { t, at, now } = d,
    c = s.records.columns
  const text = (x: Text) => say(x, t.lang)
  // A company that was filled in on the site has no files yet, so its records have no place to show.
  const place = (id: string): [string, ReactNode][] => {
    const written = recordPlace(
      id,
      { where, bundle: company.bundle, tables: company.tables, origins: company.origins },
      s,
    )
    return written ? [[c.place, id.startsWith('TRIAL-') ? written : <Code key="place">{written}</Code>]] : []
  }
  const nodes = (ids: 'all' | string[]) =>
    ids === 'all' ? s.records.allAssets : ids.map(t.node).join(t.pick('، ', ', ')) || '-'
  const control = (id: string) => (
    <>
      <Code>{id}</Code> {t.control(id)}
    </>
  )
  const controls = (ids: string[]) =>
    ids.length ? (
      <ul className="plain">
        {ids.map((id) => (
          <li key={id}>{control(id)}</li>
        ))}
      </ul>
    ) : (
      '-'
    )
  const row = (
    id: string,
    x: unknown,
    r: Omit<Row, 'id' | 'search' | 'tags'>,
    words: string[],
    tags: string[] = [],
  ) => ({
    ...r,
    id,
    tags,
    search: searchKey([JSON.stringify(x), ...words].join(' ')),
  })
  const score = (x: { likelihood: number; impact: number }) => <Code>{`${x.likelihood * x.impact}/25`}</Code>

  switch (tab) {
    case 'org':
      return []
    case 'assets':
      return model.assets.map((a) =>
        row(
          a.id,
          a,
          {
            title: t.node(a.id),
            state: <StatusWord status={now.reach[a.id]!} />,
            cells: [
              [
                c.name,
                a.crown_jewel ? (
                  <>
                    {t.node(a.id)} <span className="tag">{s.records.target}</span>
                  </>
                ) : (
                  t.node(a.id)
                ),
              ],
              [c.type, s.records.types[a.type]],
              [c.owner, a.owner],
              [c.classification, s.records.classifications[a.classification]],
              [c.reach, <StatusWord key="reach" status={now.reach[a.id]!} />],
              ...place(a.id),
            ],
          },
          [t.node(a.id)],
        ),
      )
    case 'connections':
      return model.connections.map((x) => {
        const step = now.steps.find((y) => y.connection === x.id)!
        return row(
          x.id,
          x,
          {
            title: `${t.node(x.from)} ${t.pick('←', '→')} ${t.node(x.to)}`,
            state: <StatusWord status={step.status}>{s.map.legend[step.status]}</StatusWord>,
            cells: [
              [c.id, <Code key="id">{x.id}</Code>],
              [c.from, t.node(x.from)],
              [c.to, t.node(x.to)],
              [c.how, text(x.how)],
              [c.guards, <Guards key="guards" site={site} guards={step.guards} />],
              [
                c.status,
                <StatusWord key="status" status={step.status}>
                  {s.map.legend[step.status]}
                </StatusWord>,
              ],
              ...place(x.id),
            ],
          },
          [t.node(x.from), t.node(x.to), ...x.guarded_by.map(t.control)],
        )
      })
    case 'controls': {
      const judged = new Map<string, GuardResult[]>()
      for (const g of now.steps.flatMap((x) => x.guards)) judged.set(g.control, [...(judged.get(g.control) ?? []), g])
      return model.controls.map((x) => {
        const uses = judged.get(x.id) ?? [],
          holds = uses.filter((g) => g.level === 'holds').length,
          tone = holds === uses.length ? 'good' : uses.some((g) => g.level === 'fails') ? 'bad' : 'doubt'
        const onMap = uses.length ? <Guards site={site} guards={uses} byAsset /> : '-'
        return row(
          x.id,
          x,
          {
            title: control(x.id),
            state: uses.length ? (
              <Word tone={tone}>{s.records.holds(holds, uses.length)}</Word>
            ) : (
              <Word tone="plain">{t.soaClaim(x.id)}</Word>
            ),
            cells: [
              [c.control, control(x.id)],
              [c.status, t.soaClaim(x.id)],
              [c.scope, nodes(x.scope)],
              [c.onMap, onMap],
              [c.owner, x.owner],
              [c.why, text(x.why)],
              ...place(x.id),
            ],
          },
          [t.control(x.id)],
          [...(uses.length ? ['guards'] : []), ...(x.status === 'implemented' ? [] : ['notImplemented']), guardKind(x)],
        )
      })
    }
    case 'exceptions':
      return d.trialModel.exceptions.map((x) => {
        const state = exceptionState(x, at),
          tone: Tone = state === 'closed' ? 'good' : state === 'open' ? 'doubt' : state === 'overdue' ? 'bad' : 'plain'
        const word = <Word tone={tone}>{s.records.exceptionState[state]}</Word>
        return row(
          x.id,
          x,
          {
            title: control(x.control),
            state: word,
            cells: [
              [c.id, <Code key="id">{x.id}</Code>],
              [c.control, control(x.control)],
              [c.assets, nodes(x.assets)],
              [c.why, text(x.reason) || '-'],
              [c.approvedBy, x.approved_by || '-'],
              [c.period, <Rich key="period">{s.records.span(x.approved_on, x.expires_on)}</Rich>],
              [c.substitutes, controls(x.compensating ?? [])],
              [c.status, word],
              ...place(x.id),
            ],
          },
          [t.control(x.control), ...x.assets.map(t.node)],
        )
      })
    case 'evidence':
      return model.evidence.map((x) => {
        const state = evidenceState(x, at),
          tone: Tone = state === 'valid' ? 'good' : state === 'expired' ? 'doubt' : state === 'failed' ? 'bad' : 'plain'
        const word = <Word tone={tone}>{s.records.evidenceState[state]}</Word>
        return row(
          x.id,
          x,
          {
            title: control(x.control),
            state: word,
            cells: [
              [c.id, <Code key="id">{x.id}</Code>],
              [c.control, control(x.control)],
              [c.assets, nodes(x.assets)],
              [c.type, text(x.type)],
              [c.validity, <Rich key="validity">{s.records.span(x.collected_on, x.valid_until)}</Rich>],
              [c.result, x.result === 'pass' ? s.records.pass : s.records.fail],
              [
                c.response,
                x.measured_response_minutes === undefined ? '-' : s.records.minutes(x.measured_response_minutes),
              ],
              [
                c.location,
                <bdi key="location" className="long">
                  {x.location}
                </bdi>,
              ],
              [c.status, word],
              ...place(x.id),
            ],
          },
          [t.control(x.control), ...(x.assets === 'all' ? [] : x.assets.map(t.node))],
        )
      })
    case 'risks':
      return model.risks.map((x) => {
        const claim = now.risks.find((y) => y.risk === x.id)?.claim
        const word = claim ? (
          <Word tone={claim === 'supported' ? 'good' : claim === 'unsupported' ? 'doubt' : 'bad'}>
            {s.records.claims[claim]}
          </Word>
        ) : (
          '-'
        )
        return row(
          x.id,
          x,
          {
            title: text(x.title),
            state: word,
            cells: [
              [c.id, <Code key="id">{x.id}</Code>],
              [c.name, text(x.title)],
              [c.asset, t.node(x.asset)],
              [c.owner, x.owner],
              [c.inherent, score(x.inherent)],
              [c.treatment, s.records.treatments[x.treatment]],
              [c.guards, controls(x.controls)],
              [c.residual, score(x.residual)],
              [c.claim, word],
              ...place(x.id),
            ],
          },
          [t.node(x.asset), ...x.controls.map(t.control)],
        )
      })
  }
}

/** Judged controls as buttons. Each opens the panel that explains the judgement. */
export function Guards({ site, guards, byAsset }: { site: Site; guards: GuardResult[]; byAsset?: boolean }) {
  const { d, s, dispatch } = site
  if (!guards.length) return <>-</>
  return (
    <ul className="plain">
      {guards.map((g) => (
        <li key={`${g.control}@${g.asset}`}>
          <button
            type="button"
            className="guard"
            data-level={g.level}
            onClick={() => dispatch({ type: 'panel', panel: { type: 'guard', guard: g, model: d.trialModel } })}
          >
            {byAsset ? (
              <span>{d.t.node(g.asset)}</span>
            ) : (
              <span>
                <Code>{g.control}</Code> {d.t.control(g.control)}
              </span>
            )}
            <b>{s.results.levels[g.level]}</b>
          </button>
        </li>
      ))}
    </ul>
  )
}

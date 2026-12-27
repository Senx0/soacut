import { useMemo } from 'react'
import { messages, QUESTIONS, say, type GuardResult, type Messages, type Model } from '@soacut/core'
import { Guards, rowsOf } from '../records.tsx'
import type { Tab } from '../route.ts'
import { useSite } from '../store.tsx'
import { Code, Rich, Sheet, StatusWord } from './ui.tsx'

const FILE_OF: Record<string, Tab> = { EX: 'exceptions', EV: 'evidence' }

/** The five questions for one control, with the answer that decided it in bold. */
function Judgement({ guard, t }: { guard: GuardResult; t: Messages }) {
  const { s } = useSite()
  const decided = QUESTIONS.find((q) => guard.checks[q] === 'no' || guard.checks[q] === 'unproven')
  return (
    <>
      <p className="judged">
        <b>
          <Code>{guard.control}</Code> {t.control(guard.control)}
        </b>
        <span>{t.node(guard.asset)}</span>
      </p>
      <p className="reason" data-level={guard.level}>
        <Rich>{t.reason(guard)}</Rich>
      </p>
      <ol className="questions">
        {QUESTIONS.map((q) => (
          <li key={q} data-answer={guard.checks[q]} data-decided={q === decided || undefined}>
            <span>{t.question(q)}</span>
            <b>{t.answer(guard.checks[q])}</b>
          </li>
        ))}
      </ol>
      {guard.via?.map((v) => (
        <section key={v.control} className="substitute">
          <h3>{s.results.substitute}</h3>
          <Judgement guard={v} t={t} />
        </section>
      ))}
    </>
  )
}

export function GuardPanel({ guard, model, onClose }: { guard: GuardResult; model: Model; onClose: () => void }) {
  const site = useSite(),
    { s, state } = site
  const t = useMemo(() => messages(model, state.lang), [model, state.lang])
  const ref = guard.refs[0]
  const record = useMemo(
    () => rowsOf(site, FILE_OF[ref?.slice(0, 2) ?? ''] ?? 'controls').find((r) => r.id === (ref ?? guard.control)),
    [site, ref, guard.control],
  )
  return (
    <Sheet title={s.results.why[guard.level]} onClose={onClose}>
      <Judgement guard={guard} t={t} />
      {ref?.startsWith('TRIAL-') && <p className="notice">{s.results.trialRecord}</p>}
      {record && (
        <section>
          <h3>{s.results.record}</h3>
          <dl className="fields">
            {record.cells
              .filter(([, value]) => value !== '-')
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        </section>
      )}
    </Sheet>
  )
}

export function AssetPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const site = useSite(),
    { model, d, s } = site,
    { t } = d
  const asset = model.assets.find((a) => a.id === id),
    entry = model.org.entry_points.find((e) => e.id === id),
    ways = d.now.steps.filter((x) => x.to === id)
  return (
    <Sheet title={t.node(id)} onClose={onClose}>
      {entry?.description && <p>{say(entry.description, t.lang)}</p>}
      {asset && (
        <>
          <p>
            <StatusWord status={d.now.reach[id]!} />
          </p>
          {asset.notes && <p>{say(asset.notes, t.lang)}</p>}
          <dl className="fields">
            <div>
              <dt>{s.records.columns.type}</dt>
              <dd>{s.records.types[asset.type]}</dd>
            </div>
            <div>
              <dt>{s.map.owner}</dt>
              <dd>{asset.owner}</dd>
            </div>
            <div>
              <dt>{s.records.columns.classification}</dt>
              <dd>{s.records.classifications[asset.classification]}</dd>
            </div>
          </dl>
          <section>
            <h3>{s.map.incoming}</h3>
            {!ways.length && <p>{s.map.noIncoming}</p>}
            <ul className="ways">
              {ways.map((w) => (
                <li key={w.connection}>
                  <p>
                    <b>{t.node(w.from)}</b>
                    <StatusWord status={w.status}>{s.map.legend[w.status]}</StatusWord>
                  </p>
                  <p>{say(model.connections.find((c) => c.id === w.connection)!.how, t.lang)}</p>
                  <Guards site={site} guards={w.guards} />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </Sheet>
  )
}

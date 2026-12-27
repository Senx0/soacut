import { useMemo, useState } from 'react'
import {
  exampleTrial,
  exceptionYaml,
  judgeException,
  messages,
  newRow,
  openExceptionOn,
  trialAssets,
  trialControls,
  trialSubstitutes,
  type Control,
  type Trial,
  type Verdict,
} from '@soacut/core'
import { Mark, Rich, StatusWord } from '../parts/ui.tsx'
import { tablesIn, useSite } from '../store.tsx'
import { Walls } from '../Walls.tsx'

/** Control names in a list, the ones that guard a path on the map first. */
function ControlOptions({ list }: { list: Control[] }) {
  const { model, d, s } = useSite()
  const guarding = new Set(model.connections.flatMap((c) => c.guarded_by))
  return [true, false].map((used) => {
    const group = list.filter((c) => guarding.has(c.id) === used)
    return (
      group.length > 0 && (
        <optgroup key={String(used)} label={used ? s.try.onMap : s.try.others}>
          {group.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} {d.t.control(c.id)}
            </option>
          ))}
        </optgroup>
      )
    )
  })
}

/** One clear sentence first, then what to do with it. */
function Decision({ trial, verdict, onOffer }: { trial: Trial; verdict: Verdict; onOffer: (id: string) => void }) {
  const { model, d, s, dispatch, state, company, edit, go } = useSite(),
    [copied, setCopied] = useState('')
  const { outcome, tone, substitutes } = verdict,
    { main, notes } = d.t.verdict(trial, verdict, d.at)
  const applied = state.trial.exceptions.some(
      (x) => x.control === trial.control && x.asset === trial.asset && x.compensating?.[0] === trial.compensating?.[0],
    ),
    record = exceptionYaml(model, trial, d.at),
    /** Whoever fills in their company here adds the exception to it. Everyone else copies it for their files. */
    here = state.route.page === 'company' && company.source !== 'folder'
  const add = () => {
    const row = tablesIn(company).exceptions.length
    edit((tables) => ({
      ...tables,
      exceptions: [
        ...tables.exceptions,
        {
          ...newRow(tables, 'exceptions', d.at),
          control: trial.control,
          assets: trial.asset,
          compensating: trial.compensating?.join(', ') ?? '',
        },
      ],
    }))
    dispatch({ type: 'spot', spot: { sheet: 'exceptions', row, column: 'reason' } })
    go({ view: 'data', tab: 'exceptions' })
  }
  return (
    <>
      <Mark status={tone} />
      {main.map((x) => (
        <p key={x} className="verdict-main">
          {x}
        </p>
      ))}
      {notes.map((x) => (
        <p key={x}>
          <Rich>{x}</Rich>
        </p>
      ))}
      {(outcome === 'changes' || outcome === 'exposes') && !trial.compensating && (
        <div className="offers">
          <p>{d.t.offer(substitutes.length)}</p>
          {substitutes.slice(0, 3).map((c) => (
            <button key={c.id} type="button" className="button" onClick={() => onOffer(c.id)}>
              {c.id} {d.t.control(c.id)}
            </button>
          ))}
        </div>
      )}
      <div className="buttons">
        <button
          type="button"
          className="button main"
          aria-pressed={applied}
          onClick={() => dispatch({ type: applied ? 'removeException' : 'addException', trial })}
        >
          {applied ? s.try.applied : s.try.apply}
        </button>
        {here ? (
          <button type="button" className="button" onClick={add}>
            {s.try.add}
          </button>
        ) : (
          <button
            type="button"
            className="button"
            onClick={() => void navigator.clipboard.writeText(record).then(() => setCopied(record))}
          >
            {copied === record ? s.try.copied : s.try.copy}
          </button>
        )}
      </div>
      {copied === record && (
        <p className="small">
          <Rich>{s.try.copyNote}</Rich>
        </p>
      )}
    </>
  )
}

/** Everything on trial now, each with its own remove button. */
function Current() {
  const { d, s, dispatch, state } = useSite(),
    { t } = d,
    { exceptions, fixes } = state.trial
  if (!exceptions.length && !fixes.length) return null
  const row = (key: string, text: string, remove: () => void) => (
    <li key={key}>
      <span>
        <Rich>{text}</Rich>
      </span>
      <button type="button" className="button" onClick={remove}>
        {s.try.remove}
      </button>
    </li>
  )
  return (
    <section className="on-trial">
      <h2>{s.try.current}</h2>
      <ul className="lines rows">
        {exceptions.map((x) =>
          row(`${x.control}@${x.asset}`, s.try.exception(`${x.control} ${t.control(x.control)}`, t.node(x.asset)), () =>
            dispatch({ type: 'removeException', trial: x }),
          ),
        )}
        {fixes.map((f) => row(f.key, t.fix(f), () => dispatch({ type: 'toggleFixes', fixes: [f] })))}
      </ul>
    </section>
  )
}

/** For someone about to sign an exception: pick it, read one sentence, decide. */
export function Try() {
  const { model, d, s, dispatch, state } = useSite(),
    { t } = d
  const [picked, setPicked] = useState<Partial<Trial>>(() => exampleTrial(model, d.options) ?? {})

  const controls = useMemo(() => trialControls(model), [model]),
    control = controls.find((c) => c.id === picked.control) ?? controls[0]
  const assets = control ? trialAssets(model, control) : [],
    asset = assets.find((a) => a.id === picked.asset) ?? assets[0]
  const substitutes = control && asset ? trialSubstitutes(model, control, asset.id) : [],
    substitute = substitutes.find((c) => c.id === picked.compensating?.[0])
  const trial = useMemo<Trial | null>(
    () =>
      control && asset
        ? { control: control.id, asset: asset.id, ...(substitute ? { compensating: [substitute.id] } : {}) }
        : null,
    [control, asset, substitute],
  )
  const already = trial && openExceptionOn(model, trial.control, trial.asset, d.at)
  const verdict = useMemo(
    () => (trial && !already ? judgeException(model, trial, d.options) : null),
    [model, trial, already, d.options],
  )
  const words = useMemo(() => verdict && messages(verdict.trialModel, state.lang), [verdict, state.lang])
  if (!trial || !control || !asset)
    return (
      <header className="lead">
        <h1>{s.try.title}</h1>
        <p>{s.try.noControls}</p>
      </header>
    )

  return (
    <>
      <header className="lead">
        <h1>{s.try.title}</h1>
        <p>{s.try.intro}</p>
      </header>
      <div className="try" data-drawn={verdict?.target ? true : undefined}>
        <form className="try-form" onSubmit={(e) => e.preventDefault()}>
          <label className="field">
            <span>{s.try.control}</span>
            <select value={control.id} onChange={(e) => setPicked({ control: e.target.value })}>
              <ControlOptions list={controls} />
            </select>
          </label>
          <label className="field">
            <span>{s.try.asset}</span>
            <select value={asset.id} onChange={(e) => setPicked({ control: control.id, asset: e.target.value })}>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {t.node(a.id)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{s.try.substitute}</span>
            <select
              value={substitute?.id ?? ''}
              onChange={(e) => {
                const compensating = e.target.value ? { compensating: [e.target.value] } : {}
                setPicked({ control: control.id, asset: asset.id, ...compensating })
              }}
            >
              <option value="">{s.try.noSubstitute}</option>
              <ControlOptions list={substitutes} />
            </select>
          </label>
        </form>

        <section className="verdict" data-status={verdict?.tone} aria-live="polite">
          {already && (
            <p className="verdict-main">
              <Rich>{s.try.already(already.id)}</Rich>
            </p>
          )}
          {verdict && (
            <Decision
              trial={trial}
              verdict={verdict}
              onOffer={(id) => setPicked({ control: control.id, asset: asset.id, compensating: [id] })}
            />
          )}
        </section>

        {verdict?.target && words && (
          <section className="night try-drawing" id="drawing">
            <h2>
              {t.node(verdict.target.asset)}
              <StatusWord status={verdict.target.status} />
            </h2>
            <p className="night-text">{s.try.drawing}</p>
            <Walls
              model={verdict.trialModel}
              t={words}
              path={verdict.target.path}
              status={verdict.target.status}
              onPick={(guard) =>
                dispatch({ type: 'panel', panel: { type: 'guard', guard, model: verdict.trialModel } })
              }
            />
          </section>
        )}
      </div>
      <Current />
    </>
  )
}

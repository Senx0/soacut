import { useCallback, useMemo, useState } from 'react'
import { say, type Status } from '@soacut/core'
import { Guards } from '../records.tsx'
import { useSite } from '../store.tsx'
import { AssetMap } from '../Map.tsx'
import { StatusWord } from '../parts/ui.tsx'

/** Every system and every recorded way to reach it. */
export function MapPage() {
  const site = useSite(),
    { model, d, s, go, dispatch } = site,
    { t, now } = d
  const [showClosed, setShowClosed] = useState(() => matchMedia('(min-width: 900px)').matches)
  // The map redraws when these change, so they must stay the same object between renders.
  const startKey = d.start.join(),
    start = useMemo(() => startKey.split(','), [startKey]),
    pick = useCallback((id: string) => dispatch({ type: 'panel', panel: { type: 'asset', id } }), [dispatch])
  const inside = model.assets.find((a) => a.id === d.custom),
    entries = model.org.entry_points,
    reached = model.assets.filter((a) => a.id !== inside?.id && now.reach[a.id] === 'open').map((a) => t.node(a.id))
  const status = (x: Status) => <StatusWord status={x}>{s.map.legend[x]}</StatusWord>
  return (
    <>
      <header className="lead">
        <h1>{s.map.title}</h1>
        <p>{s.map.intro}</p>
      </header>
      <div className="controls">
        <label className="field">
          <span>{s.map.start}</span>
          <select value={d.custom ?? ''} onChange={(e) => go({ start: e.target.value })}>
            <option value="">{entries.length > 1 ? s.map.allEntries : t.node(entries[0]!.id)}</option>
            {entries.length > 1 && (
              <optgroup label={s.map.entries}>
                {entries.map((x) => (
                  <option key={x.id} value={x.id}>
                    {t.node(x.id)}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={s.map.assets}>
              {model.assets.map((x) => (
                <option key={x.id} value={x.id}>
                  {t.node(x.id)}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
          {s.map.showClosed}
        </label>
      </div>
      {inside && <p className="notice">{s.map.reach(t.node(inside.id), reached)}</p>}
      <div className="night map-box">
        <AssetMap model={d.trialModel} t={t} analysis={now} start={start} showClosed={showClosed} onPick={pick} />
        <ul className="map-legend">
          {(['open', 'unproven', 'closed', 'idle'] as const)
            .filter((x) => showClosed || (x !== 'closed' && x !== 'idle'))
            .map((x) => (
              <li key={x} data-flow={x}>
                {s.map.legend[x]}
              </li>
            ))}
          <li data-shape="target">{s.records.target}</li>
        </ul>
      </div>
      <details className="as-list">
        <summary>{s.map.asList}</summary>
        <ul className="ways">
          {now.steps.map((x) => (
            <li key={x.connection}>
              <p>
                <b>
                  {t.node(x.from)} {t.pick('←', '→')} {t.node(x.to)}
                </b>
                {status(x.status)}
              </p>
              <p>{say(model.connections.find((c) => c.id === x.connection)!.how, t.lang)}</p>
              <Guards site={site} guards={x.guards} />
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}

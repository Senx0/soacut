import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FILES, say, searchKey } from '@soacut/core'
import { useMedia } from '../parts/ui.tsx'
import { rowsOf } from '../records.tsx'
import { writeRoute } from '../route.ts'
import { useSite } from '../store.tsx'

const FILTERS = ['all', 'guards', 'notImplemented'] as const

/** The seven files, readable and searchable. A table on a laptop, one block per record on a phone. */
export function Records() {
  const site = useSite(),
    { model, d, s, state, company } = site,
    { tab } = state.route
  const wide = useMedia('(min-width: 1000px), print'),
    paper = useMedia('print'),
    table = useRef<HTMLTableElement>(null),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const rows = useMemo(() => rowsOf(site, tab), [site, tab])
  const key = searchKey(query.trim()),
    shown = rows.filter(
      (r) => r.search.includes(key) && (tab !== 'controls' || filter === 'all' || r.tags.includes(filter)),
    ),
    { org } = model
  // Paper does not scroll sideways, so a table that is too wide for it is printed smaller. On Linux a letter can be a
  // whole number of pixels wide and shrinks less than it was told to, so look again until the table fits.
  useLayoutEffect(() => {
    const el = table.current
    if (!el) return
    el.style.zoom = ''
    const box = el.parentElement!
    for (let size = 1, looks = 0; paper && looks < 20 && box.scrollWidth > box.clientWidth; looks++) {
      size *= (box.clientWidth - 2) / box.scrollWidth
      el.style.zoom = String(size)
    }
  }, [paper])
  return (
    <>
      <header className="lead">
        <h1>{s.records.title}</h1>
        <p>{company.source === 'made' ? s.records.made : s.records.intro}</p>
      </header>
      <nav className="tabs" aria-label={s.records.title}>
        {FILES.map((f) => (
          <a
            key={f}
            href={writeRoute({ ...state.route, tab: f })}
            aria-current={f === tab ? 'page' : undefined}
            onClick={() => setQuery('')}
          >
            {s.records.tabs[f]}
          </a>
        ))}
      </nav>

      {tab === 'org' ? (
        <dl className="fields sheet-like">
          <div>
            <dt>{s.records.columns.name}</dt>
            <dd>{say(org.name, state.lang)}</dd>
          </div>
          <div>
            <dt>{s.records.columns.scope}</dt>
            <dd>{say(org.scope, state.lang)}</dd>
          </div>
          <div>
            <dt>{s.map.entries}</dt>
            <dd>{org.entry_points.map((e) => d.t.node(e.id)).join(d.t.pick('، ', ', '))}</dd>
          </div>
        </dl>
      ) : (
        <>
          <div className="controls">
            <label className="field">
              <span>{s.records.search}</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {tab === 'controls' && (
              <fieldset className="segments">
                <legend>{s.records.show}</legend>
                {FILTERS.map((f) => (
                  <label key={f}>
                    <input type="radio" name="filter" checked={filter === f} onChange={() => setFilter(f)} />
                    <span>{s.records.filters[f]}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <p className="small count" aria-live="polite">
              {s.records.count(shown.length, rows.length)}
            </p>
          </div>
          {!shown.length && <p>{rows.length ? s.records.noMatch(query) : s.records.emptyFile}</p>}
          {shown.length > 0 &&
            (wide ? (
              <div className="table-box">
                <table ref={table}>
                  <thead>
                    <tr>
                      {shown[0]!.cells.map(([label]) => (
                        <th key={label} scope="col">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id}>
                        {r.cells.map(([label, value]) => (
                          <td key={label}>{value}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="blocks">
                {shown.map((r) => (
                  <li key={r.id}>
                    <details>
                      <summary>
                        <span>{r.title}</span>
                        {r.state}
                      </summary>
                      <dl className="fields">
                        {r.cells
                          .filter(([, value]) => value !== '-')
                          .map(([label, value]) => (
                            <div key={label}>
                              <dt>{label}</dt>
                              <dd>{value}</dd>
                            </div>
                          ))}
                      </dl>
                    </details>
                  </li>
                ))}
              </ul>
            ))}
        </>
      )}
    </>
  )
}

import { useMemo, useState } from 'react'
import { addDays, forecast, timelineBars, type Status } from '@soacut/core'
import { Code, Rich, StatusWord } from '../parts/ui.tsx'
import { useSite } from '../store.tsx'

const PERIODS = [90, 180, 365]
const DAY = 86_400_000

/** The first day of each month inside the period, with its place on the bar. */
function months(at: string, days: number, lang: string) {
  // ar-SA alone is not enough: its calendar differs between browsers.
  const name = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB', {
    month: 'short',
    timeZone: 'UTC',
  })
  const list: { label: string; place: number }[] = [],
    start = Date.parse(at),
    first = new Date(start)
  for (let i = 1; ; i++) {
    const day = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1),
      place = (day - start) / DAY / days
    if (place >= 1) return list
    list.push({ label: name.format(day), place })
  }
}

/** What each end date does to the targets if nothing is renewed. */
export function Timeline() {
  const { d, s, go, state } = useSite(),
    { t } = d
  const [days, setDays] = useState(180),
    [all, setAll] = useState(false)
  const events = useMemo(() => forecast(d.trialModel, d.at, days, d.applied), [d.trialModel, d.at, d.applied, days]),
    bars = useMemo(() => timelineBars(d.now, events, days), [d.now, events, days]),
    ticks = useMemo(() => months(d.at, days, state.lang), [d.at, days, state.lang])
  const shown = events.filter((e) => all || e.changes.length)
  return (
    <>
      <header className="lead">
        <h1>{s.timeline.title}</h1>
        <p>{s.timeline.intro}</p>
      </header>
      <fieldset className="segments">
        <legend>{s.timeline.length}</legend>
        {PERIODS.map((n) => (
          <label key={n}>
            <input type="radio" name="period" checked={days === n} onChange={() => setDays(n)} />
            <span>{s.timeline.period(n)}</span>
          </label>
        ))}
      </fieldset>

      <section className="chart" aria-label={s.timeline.chart}>
        <div className="chart-months" aria-hidden="true">
          {ticks
            .filter((_, i) => days < 365 || i % 2 === 0)
            .map((m) => (
              <span key={m.place} style={{ insetInlineStart: `${m.place * 100}%` }}>
                {m.place < 0.88 && m.label}
              </span>
            ))}
        </div>
        <ul>
          {bars.map((b) => (
            <li key={b.asset}>
              <b>{t.node(b.asset)}</b>
              <div className="chart-bar">
                {b.segments.map((x) => (
                  <span
                    key={x.from}
                    data-status={x.status}
                    style={{ width: `${x.share * 100}%` }}
                    title={`${s.status[x.status]}: ${x.from} / ${x.to}`}
                  >
                    {x.share > 0.18 && <i>{s.status[x.status]}</i>}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <div className="chart-ends">
          <Code>{d.at}</Code>
          <Code>{addDays(d.at, days)}</Code>
        </div>
      </section>

      <section>
        <h2>{s.timeline.dates}</h2>
        {!events.some((e) => e.changes.length) && <p>{s.timeline.nothing}</p>}
        <ol className="events">
          {shown.map((e) => (
            <li key={e.date} data-quiet={!e.changes.length || undefined}>
              <Code>{e.date}</Code>
              <div>
                {e.changes.map((c) => (
                  <p key={c.asset} className="event-change">
                    <b>{t.node(c.asset)}</b>{' '}
                    {c.kind === 'weaker' || c.from === c.to ? (
                      s.timeline.weaker(c.margin_from ?? 0, c.margin_to ?? 0)
                    ) : (
                      <>
                        <StatusWord status={c.from as Status} /> {s.timeline.to} <StatusWord status={c.to as Status} />
                      </>
                    )}
                  </p>
                ))}
                {!e.changes.length && <p>{s.timeline.noEffect}</p>}
                <p className="small">
                  <Rich>{e.causes.map(t.cause).join(t.pick('، ', ', '))}</Rich>
                </p>
              </div>
              {e.changes.length > 0 && (
                <button type="button" className="button" onClick={() => go({ view: 'results', at: e.date })}>
                  {s.timeline.goTo}
                </button>
              )}
            </li>
          ))}
        </ol>
        {events.some((e) => !e.changes.length) && (
          <label className="check">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            {s.timeline.showAll}
          </label>
        )}
      </section>
    </>
  )
}

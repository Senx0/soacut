import { useMemo } from 'react'
import { say } from '@soacut/core'
import { showcase } from '../logic.ts'
import { Mark } from '../parts/ui.tsx'
import { pageLink } from '../route.ts'
import { useApp } from '../store.tsx'
import { Walls } from '../Walls.tsx'
import '../home.css'

/** What the name means, what the tool does, one example, and the way in. For someone who has never heard of it. */
export function Home() {
  const { state, s } = useApp(),
    { lang, example } = state,
    model = example?.loaded.model,
    show = useMemo(() => (model ? showcase(model, lang) : null), [model, lang])
  return (
    <>
      <section className="wrap hello">
        <img src="./favicon.svg" alt="" width="72" height="72" />
        <h1 className="unseen" lang="en">
          SOACUT: Statement Of Applicability, Controls Under Test
        </h1>
        <div className="name">
          {s.home.name.map(({ words, meaning }) => (
            <div key={meaning} className="name-half">
              <p className="letters" lang="en" aria-hidden="true">
                {words.map((word) => (
                  <span key={word}>
                    <b>{word[0]}</b>
                    {word}
                  </span>
                ))}
              </p>
              <p className="meaning">{meaning}</p>
            </div>
          ))}
        </div>
        <p className="does">{s.home.does}</p>
        <div className="buttons">
          <a className="button main big" href={pageLink('company')}>
            {s.home.test}
          </a>
          <a className="button big" href={pageLink('example')}>
            {s.home.example}
          </a>
        </div>
        <p className="small">{s.home.privacy}</p>
      </section>

      <section className="idea">
        <div className="wrap home-part">
          <h2>{s.home.ideaTitle}</h2>
          <div>
            {s.home.idea.map((x) => (
              <p key={x}>{x}</p>
            ))}
          </div>
        </div>
      </section>

      {model && show && (
        <section className="wrap showcase">
          <div className="showcase-text">
            <h2>{s.home.exampleTitle(say(model.org.name, lang))}</h2>
            <dl className="versus">
              <div>
                <dt>{s.home.paper}</dt>
                <dd>{s.home.paperSays(show.percent)}</dd>
              </div>
              <div data-status="open">
                <dt>{s.home.reality}</dt>
                <dd>
                  <Mark status="open" />
                  {s.home.realitySays(show.t.node(show.target.asset))}
                </dd>
              </div>
            </dl>
          </div>
          <div className="night showcase-drawing">
            <p className="night-text">{s.home.drawing}</p>
            <Walls model={model} t={show.t} path={show.target.path} status={show.target.status} />
          </div>
          <div className="showcase-more">
            {show.fixes > 0 && <p>{s.home.cut(show.fixes)}</p>}
            <a className="button" href={pageLink('example')}>
              {s.home.more}
            </a>
          </div>
        </section>
      )}

      <section className="wrap home-part how">
        <h2>{s.home.howTitle}</h2>
        <ol>
          {s.home.how.map(([title, text], i) => (
            <li key={title}>
              <span className="guide-number" aria-hidden="true">
                {i + 1}
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap home-part when">
        <h2>{s.home.whenTitle}</h2>
        <ul>
          {s.home.when.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>

      <section className="wrap ready">
        <h2>{s.home.ready}</h2>
        <a className="button main big" href={pageLink('company')}>
          {s.home.test}
        </a>
        <p className="small">{s.home.only}</p>
      </section>
    </>
  )
}

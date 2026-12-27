import { FILES, say } from '@soacut/core'
import { GUIDE } from '../guide.ts'
import { Code } from '../parts/ui.tsx'
import { writeRoute } from '../route.ts'
import { useSite } from '../store.tsx'

/** How to build an ISMS, in order, with the file or command that stands for each step. */
export function Guide() {
  const { s, state } = useSite(),
    { lang, route } = state
  const link = (name: string) => {
    const tab = FILES.find((f) => `${f}.yaml` === name)
    return tab ? <a href={writeRoute({ ...route, page: 'records', tab })}>{name}</a> : name
  }
  return (
    <>
      <header className="lead">
        <h1>{s.guide.title}</h1>
        <p>{s.guide.intro}</p>
      </header>
      <ol className="guide">
        {GUIDE.map((step, i) => (
          <li key={step.clause + i}>
            <span className="guide-number" aria-hidden="true">
              {i + 1}
            </span>
            <div className="guide-text">
              <h2>{say(step.title, lang)}</h2>
              <p className="small">
                {s.guide.clause} <Code>{step.clause}</Code>
              </p>
              <p>{say(step.action, lang)}</p>
            </div>
            <dl className="fields">
              <div>
                <dt>{s.guide.output}</dt>
                <dd>{say(step.output, lang)}</dd>
              </div>
              <div>
                <dt>{s.guide.done}</dt>
                <dd>{say(step.done, lang)}</dd>
              </div>
              <div>
                <dt>{s.guide.here}</dt>
                <dd>
                  {step.here.length ? (
                    <ul className="plain">
                      {step.here.map((name) => (
                        <li key={name}>
                          <Code>{link(name)}</Code>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    s.guide.outside
                  )}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </>
  )
}

import { GLOSSARY } from '@soacut/core'
import { useSite } from '../store.tsx'
import { ReportMenu, SaveMenu } from '../parts/Actions.tsx'
import { Problems, Troubles } from '../parts/Attach.tsx'
import { FixList, Plan } from '../parts/FixList.tsx'
import { Code, Rich, showDrawing, StatusWord } from '../parts/ui.tsx'
import { pageLink } from '../route.ts'
import { Walls } from '../Walls.tsx'

const LEVELS = ['holds', 'unproven', 'fails'] as const

/** What the SoA says, what the records show, and how to cut the path. */
export function Results() {
  const { d, s, go, dispatch, state, company, warnings } = useSite(),
    own = state.route.page === 'company',
    { now, target, targetPlan, targets, t } = d
  const count = (status: string) => targets.filter((x) => x.status === status).length,
    open = state.panel?.type === 'guard' ? state.panel.guard : null,
    risks = now.risks.filter((r) => r.claim !== 'supported')
  return (
    <>
      <header className="lead">
        <h1>
          <span>{t.says(now.soa.percent)}</span> <span>{t.truth(count('open'), count('unproven'))}</span>
        </h1>
        <p>{s.results.intro}</p>
        <div className="buttons">
          <ReportMenu />
          {own && (
            <>
              <a className="button" href={pageLink('company', 'data', 'org')}>
                {s.actions.edit}
              </a>
              {company.source !== 'folder' && <SaveMenu />}
              <a className="button" href={pageLink('company', 'start')}>
                {s.actions.other}
              </a>
            </>
          )}
        </div>
        <details className="words">
          <summary>{s.results.words}</summary>
          <dl>
            {GLOSSARY.map(([word, meaning]) => (
              <div key={word.en}>
                <dt>{word[state.lang]}</dt>
                <dd>{meaning[state.lang]}</dd>
              </div>
            ))}
          </dl>
        </details>
      </header>

      {target && (
        <div className="stage">
          <section className="stage-targets">
            <h2>{s.results.targets}</h2>
            <ul className="targets">
              {targets.map((x) => (
                <li key={x.asset}>
                  <button
                    type="button"
                    className="target"
                    aria-current={x === target ? 'true' : undefined}
                    onClick={() => {
                      go({ target: x.asset })
                      showDrawing()
                    }}
                  >
                    <b>{t.node(x.asset)}</b>
                    <StatusWord status={x.status} />
                    <span>
                      {x.status !== 'closed'
                        ? t.cutBy(x.fix_all!.size)
                        : x.isolated
                          ? s.map.noIncoming
                          : t.heldBy(x.margin!)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="night stage-drawing" id="drawing">
            <h2>
              {t.node(target.asset)}
              <StatusWord status={target.status} />
            </h2>
            <p className="night-text">
              <Rich>{target.isolated ? s.results.isolated : s.results.reading}</Rich>
            </p>
            {!target.isolated && (
              <Walls
                model={d.trialModel}
                t={t}
                path={target.path}
                status={target.status}
                selected={open ? `${open.control}@${open.asset}` : undefined}
                onPick={(guard) => dispatch({ type: 'panel', panel: { type: 'guard', guard, model: d.trialModel } })}
              />
            )}
          </section>

          <section className="stage-fixes">
            {targetPlan?.fix_all ? (
              <>
                <h2>{s.results.cutTitle}</h2>
                <FixList open={targetPlan.fix_open} all={targetPlan.fix_all} />
              </>
            ) : (
              target.held_by.length > 0 && (
                <>
                  <h2>{s.results.heldTitle}</h2>
                  <p>{s.results.heldNote(target.margin!)}</p>
                  <ul className="lines">
                    {target.held_by.map((g) => (
                      <li key={`${g.control}@${g.asset}`}>
                        <b>
                          <Code>{g.control}</Code> {t.control(g.control)}
                        </b>
                        <span className="reason-text">
                          <Rich>{t.reason(g)}</Rich>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )
            )}
          </section>
        </div>
      )}

      <div className="pairs">
        {d.plan.fix_all && targets.length > 1 && (
          <section>
            <h2>{s.results.closeAllTitle}</h2>
            <p>{s.results.closeAll(d.plan.fix_all.size)}</p>
            <Plan plan={d.plan.fix_all} rule={false} />
          </section>
        )}
        {now.claims.total > 0 && (
          <section>
            <h2>{s.results.claimsTitle}</h2>
            <p>{s.results.claims(now.claims.total)}</p>
            <div className="bricks" aria-hidden="true">
              {LEVELS.map(
                (level) =>
                  now.claims[level] > 0 && (
                    <span key={level} data-level={level} style={{ flexGrow: now.claims[level] }} />
                  ),
              )}
            </div>
            <ul className="legend">
              {LEVELS.map((level) => (
                <li key={level} data-level={level}>
                  <b>{now.claims[level]}</b> {s.results.levels[level]}
                </li>
              ))}
            </ul>
          </section>
        )}
        {risks.length > 0 && (
          <section>
            <h2>{s.results.risks}</h2>
            <ul className="lines">
              {risks.map((r) => (
                <li key={r.risk}>
                  <b>
                    <Code>{r.risk}</Code> {t.node(r.asset)}
                  </b>
                  <span className="reason-text">
                    <Rich>{t.claim(r)}</Rich>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {now.notes.length > 0 && (
          <section>
            <h2>{s.results.notes}</h2>
            <ul className="lines">
              {now.notes.map((n) => (
                <li key={n.ref + n.code}>
                  <span className="reason-text">
                    <Rich>{t.note(n)}</Rich>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {warnings.length > 0 && (
          <section>
            <h2>{s.results.warnings}</h2>
            {company.tables ? (
              <Troubles troubles={company.troubles ?? []} tables={company.tables} origins={company.origins} links />
            ) : (
              <Problems problems={warnings} bundle={company.bundle} lang={state.lang} s={s} />
            )}
          </section>
        )}
      </div>
    </>
  )
}

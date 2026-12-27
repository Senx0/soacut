import { useEffect } from 'react'
import { analyze, markdownReport, say } from '@soacut/core'
import { download, templateZip } from './files.ts'
import { Guide } from './pages/Guide.tsx'
import { MapPage } from './pages/MapPage.tsx'
import { Records } from './pages/Records.tsx'
import { Results } from './pages/Results.tsx'
import { Timeline } from './pages/Timeline.tsx'
import { Try } from './pages/Try.tsx'
import { OpenFiles, Problems } from './parts/OpenFiles.tsx'
import { AssetPanel, GuardPanel } from './parts/Panels.tsx'
import { Code, Menu } from './parts/ui.tsx'
import { PAGES, writeRoute, type Page } from './route.ts'
import { SiteContext, useSite, useSiteValue, useStore, type Store } from './store.tsx'

const SCREENS: Record<Page, () => React.ReactNode> = {
  results: Results,
  map: MapPage,
  try: Try,
  timeline: Timeline,
  records: Records,
  guide: Guide,
}

function Brand() {
  return (
    <>
      <img src="./favicon.svg" alt="" width="32" height="32" />
      SOACUT
    </>
  )
}
function Language({ state, dispatch, s }: Pick<Store, 'state' | 'dispatch' | 's'>) {
  const other = state.lang === 'ar' ? 'en' : 'ar'
  return (
    <button type="button" className="language" lang={other} onClick={() => dispatch({ type: 'lang', lang: other })}>
      {s.header.otherLanguage}
    </button>
  )
}

function Header() {
  const { model, state, dispatch, d, s, go, reload } = useSite(),
    { route, lang, source, folder, trial } = state
  const onTrial = trial.exceptions.length + trial.fixes.length > 0,
    company = folder ? s.header.folder(folder) : say(model.org.name, lang)
  const report = () => {
    const text = markdownReport(d.trialModel, analyze(d.trialModel, d.applied), lang),
      note = onTrial ? `> ${s.trial.on(trial.exceptions.length, trial.fixes.length)}\n\n` : ''
    download(`soacut-report-${d.at}.md`, note + text, 'text/markdown')
  }
  return (
    <header className="top">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault() // the address after # belongs to the pages
          document.getElementById('main')!.focus()
        }}
      >
        {s.header.skip}
      </a>
      <div className="wrap top-row">
        <a className="brand" href={writeRoute({ ...route, page: 'results' })}>
          <Brand />
        </a>
        <nav aria-label={s.header.pages}>
          {PAGES.map((page) => (
            <a key={page} href={writeRoute({ ...route, page })} aria-current={page === route.page ? 'page' : undefined}>
              {s.nav[page]}
            </a>
          ))}
        </nav>
        <Menu label={s.header.files}>
          {(close) => {
            const item = (label: string, act: () => void) => (
              <button
                type="button"
                onClick={() => {
                  close()
                  act()
                }}
              >
                {label}
              </button>
            )
            return (
              <>
                {item(s.header.open, () => dispatch({ type: 'panel', panel: { type: 'open' } }))}
                {source === 'upload' && item(s.header.sample, () => void reload())}
                {item(s.header.report, report)}
                {item(s.header.template, () => download('isms-template.zip', templateZip(lang), 'application/zip'))}
              </>
            )
          }}
        </Menu>
        <Language state={state} dispatch={dispatch} s={s} />
      </div>
      <div className="context">
        <div className="wrap context-row">
          <span title={company}>{company}</span>
          <Menu
            label={
              <>
                {s.header.asOf} <Code>{d.at}</Code>
              </>
            }
          >
            {(close) => (
              <>
                <label className="field">
                  <span>{s.header.changeDate}</span>
                  <input
                    type="date"
                    defaultValue={d.at}
                    onChange={(e) => e.target.value && go({ at: e.target.value })}
                  />
                </label>
                {route.at && (
                  <button
                    type="button"
                    onClick={() => {
                      close()
                      go({ at: undefined })
                    }}
                  >
                    {s.header.defaultDate}
                  </button>
                )}
              </>
            )}
          </Menu>
        </div>
        {onTrial && <p className="wrap on-paper">{s.trial.on(trial.exceptions.length, trial.fixes.length)}</p>}
        {d.custom && (
          <div className="wrap context-start">
            <span>{s.header.startsAt(d.t.node(d.custom))}</span>
            <button type="button" className="link" onClick={() => go({ start: undefined })}>
              {s.header.defaultStart}
            </button>
          </div>
        )}
      </div>
    </header>
  )
}

function TrialBar() {
  const { state, dispatch, s } = useSite(),
    { exceptions, fixes } = state.trial
  if (!exceptions.length && !fixes.length) return null
  return (
    <aside className="trial">
      <div className="wrap">
        <p>{s.trial.on(exceptions.length, fixes.length)}</p>
        <button type="button" className="button" onClick={() => dispatch({ type: 'clearTrial' })}>
          {s.trial.clear}
        </button>
      </div>
    </aside>
  )
}

function Site() {
  const { state, dispatch, s, d } = useSite(),
    { panel, route } = state,
    Screen = SCREENS[route.page],
    close = () => dispatch({ type: 'panel', panel: null })
  // void matters: newer browsers return a promise from scrollTo, and React would call it as a cleanup function.
  useEffect(() => void scrollTo(0, 0), [route.page])
  const count = (status: string) => d.targets.filter((x) => x.status === status).length
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="wrap">
        <Screen />
      </main>
      <footer className="wrap bottom">
        <p>{s.limits}</p>
      </footer>
      <TrialBar />
      <p className="unseen" aria-live="polite">
        {d.t.truth(count('open'), count('unproven'))}
      </p>
      {panel?.type === 'guard' && <GuardPanel guard={panel.guard} model={panel.model} onClose={close} />}
      {panel?.type === 'asset' && <AssetPanel id={panel.id} onClose={close} />}
      {panel?.type === 'open' && <OpenFiles onClose={close} />}
    </>
  )
}

export function App() {
  const store = useStore(),
    site = useSiteValue(store),
    { state, s } = store
  if (site)
    return (
      <SiteContext value={site}>
        <Site />
      </SiteContext>
    )
  if (!state.loaded && !state.failed) return null
  // No records to draw from: say what is wrong with them, in either language.
  return (
    <>
      <header className="top">
        <div className="wrap top-row">
          <span className="brand">
            <Brand />
          </span>
          <Language {...store} />
        </div>
      </header>
      <main className="wrap">
        {state.loaded ? (
          <>
            <header className="lead">
              <h1>{s.problems.title}</h1>
              <p>{s.problems.again}</p>
            </header>
            <Problems problems={state.loaded.problems} lang={state.lang} s={s} />
          </>
        ) : (
          <p>{s.failed}</p>
        )}
      </main>
    </>
  )
}

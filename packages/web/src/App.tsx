import { lazy, Suspense, useEffect } from 'react'
import { OWNER, say } from '@soacut/core'
import { tabOf } from './logic.ts'
import { Guide } from './pages/Guide.tsx'
import { Home } from './pages/Home.tsx'
import { MapPage } from './pages/MapPage.tsx'
import { Records } from './pages/Records.tsx'
import { Results } from './pages/Results.tsx'
import { Timeline } from './pages/Timeline.tsx'
import { Try } from './pages/Try.tsx'
import { Problems, Troubles } from './parts/Attach.tsx'
import { AssetPanel, GuardPanel } from './parts/Panels.tsx'
import { Code, Menu, StatusWord } from './parts/ui.tsx'
import { PAGES, pageLink, VIEWS, writeRoute, type View } from './route.ts'
import {
  placeOf,
  SiteContext,
  StoreContext,
  tablesIn,
  useApp,
  useSite,
  useSiteValue,
  useStore,
  type Company,
  type Site,
} from './store.tsx'

/** Only people who bring a company of their own need the forms and the templates, so these pages are fetched when they are opened. */
const fetched = (page: () => Promise<{ default: () => React.ReactNode }>) =>
  lazy(() => page().catch(() => ({ default: Lost })))
const Start = fetched(() => import('./pages/Start.tsx')),
  Data = fetched(() => import('./pages/Data.tsx'))
const SCREENS: Record<(typeof VIEWS)[number], () => React.ReactNode> = {
  results: Results,
  map: MapPage,
  try: Try,
  timeline: Timeline,
  records: Records,
}

function Header() {
  const { state, dispatch, s } = useApp(),
    { route, lang } = state,
    other = lang === 'ar' ? 'en' : 'ar'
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
        <a className="brand" href={pageLink('home')}>
          <img src="./favicon.svg" alt="" width="32" height="32" />
          SOACUT
        </a>
        <nav aria-label={s.header.pages}>
          {PAGES.map((page) => (
            <a key={page} href={pageLink(page)} aria-current={page === route.page ? 'page' : undefined}>
              {s.nav[page]}
            </a>
          ))}
        </nav>
        <button type="button" className="language" lang={other} onClick={() => dispatch({ type: 'lang', lang: other })}>
          {s.header.otherLanguage}
        </button>
      </div>
    </header>
  )
}

/** Above everything about one company: whose result this is, on which date, and the parts of it. */
function Area({ company, site }: { company: Company; site: Site | null }) {
  const { state, s, go } = useApp(),
    { route, lang } = state,
    own = route.page === 'company',
    views: View[] = own ? ['data', ...VIEWS] : [...VIEWS]
  const { trial } = company,
    onTrial = trial.exceptions.length + trial.fixes.length > 0,
    model = company.loaded.model,
    name = company.folder
      ? s.header.folder(company.folder)
      : model
        ? say(model.org.name, lang)
        : tablesIn(company).org[0]?.['name'] || s.data.unnamed
  return (
    <section className="area" aria-labelledby="area-title">
      <div className="wrap area-row">
        <p className="area-title" id="area-title">
          {!own ? s.area.example : route.view === 'data' ? s.area.data : s.area.company}
        </p>
        <div className="area-about small">
          <span title={name}>{name}</span>
          {site && (
            <Menu
              label={
                <>
                  {s.header.asOf} <Code>{site.d.at}</Code>
                </>
              }
            >
              {(close) => (
                <>
                  <label className="field">
                    <span>{s.header.changeDate}</span>
                    <input
                      type="date"
                      defaultValue={site.d.at}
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
          )}
        </div>
        {!own && (
          <a className="button main" href={pageLink('company')}>
            {s.home.test}
          </a>
        )}
      </div>
      <nav className="wrap area-parts" aria-label={s.area.parts}>
        {views.map((view) => (
          <a
            key={view}
            href={writeRoute({
              ...route,
              view,
              tab: view === 'data' ? 'org' : view === 'records' ? 'controls' : route.tab,
            })}
            aria-current={view === route.view ? 'page' : undefined}
          >
            {s.views[view]}
          </a>
        ))}
      </nav>
      {onTrial && <p className="wrap on-paper">{s.trial.on(trial.exceptions.length, trial.fixes.length)}</p>}
      {site?.d.custom && route.view !== 'data' && (
        <div className="wrap area-start">
          <span>{s.header.startsAt(site.d.t.node(site.d.custom))}</span>
          <button type="button" className="link" onClick={() => go({ start: undefined })}>
            {s.header.defaultStart}
          </button>
        </div>
      )}
    </section>
  )
}

/** While the data is filled in: the result so far, or how much is left before there is one. */
function Progress({ company, site }: { company: Company; site: Site | null }) {
  const { dispatch, s, go } = useApp(),
    missing = (company.troubles ?? []).filter((x) => x.severity === 'error'),
    first = missing[0]
  if (!site && !first) return null
  return (
    <aside className="trial">
      <div className="wrap" aria-live="polite">
        {site ? (
          <>
            <p className="progress night">
              {s.data.now}
              {(['open', 'unproven', 'closed'] as const).map((status) => {
                const n = site.d.targets.filter((x) => x.status === status).length
                return n > 0 && <StatusWord key={status} status={status}>{`${s.status[status]} ${n}`}</StatusWord>
              })}
            </p>
            <a className="button" href={pageLink('company')}>
              {s.data.show}
            </a>
          </>
        ) : (
          first && (
            <>
              <p>{s.data.left(missing.length)}</p>
              <button
                type="button"
                className="button"
                onClick={() => {
                  if (first.row === null) document.getElementById('main')!.focus()
                  else
                    dispatch({ type: 'spot', spot: { sheet: first.sheet, row: first.row, column: first.column ?? '' } })
                  go({ tab: tabOf(first.sheet) })
                }}
              >
                {s.data.goTo}
              </button>
            </>
          )
        )}
      </div>
    </aside>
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

/** The end of every page: whose project this is, and what a result does not say. */
function Footer() {
  const { state, s } = useApp()
  return (
    <footer className="bottom">
      <div className="wrap owner">
        <p>
          {say(OWNER.by, state.lang)} <b>{OWNER.name}</b>
        </p>
        {/* It opens apart from this page, so files that were opened here are not lost. */}
        <a href={OWNER.linkedin} target="_blank" rel="noreferrer">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor" aria-hidden="true">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
          </svg>
          <span>
            <b>LinkedIn</b> <span dir="ltr">{OWNER.linkedin.replace(/^https:\/\/www\.|\/$/g, '')}</span>
          </span>
          <svg className="away" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M5 3h8v8M13 3 3 13" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </a>
      </div>
      <div className="wrap fine">
        <p>{s.limits}</p>
        <p className="code" dir="ltr">
          © {OWNER.since} {OWNER.name}
        </p>
      </div>
    </footer>
  )
}

/** In place of a page that could not be fetched. The connection broke, or a newer version of the site has replaced its files. */
function Lost() {
  const { s } = useApp()
  return (
    <header className="lead">
      <h1>{s.lost.title}</h1>
      <p>{s.lost.about}</p>
      <div className="buttons">
        <button type="button" className="button main" onClick={() => location.reload()}>
          {s.lost.refresh}
        </button>
      </div>
    </header>
  )
}

/** The same for a file that could not be saved or read. The page above it still works. */
function LostBar() {
  const { s } = useApp()
  return (
    <aside className="trial">
      <div className="wrap" role="alert">
        <p>
          {s.lost.title}. {s.lost.about}
        </p>
        <button type="button" className="button" onClick={() => location.reload()}>
          {s.lost.refresh}
        </button>
      </div>
    </aside>
  )
}

/** A company whose records cannot be judged yet: what is missing in them, or what is wrong. */
function Unfinished({ company }: { company: Company }) {
  const { state, s } = useApp(),
    errors = company.troubles?.filter((x) => x.severity === 'error')
  return (
    <>
      <header className="lead">
        <h1>{errors ? s.company.waiting : s.problems.title}</h1>
        <p>{errors ? s.company.waitingAbout : s.problems.again}</p>
      </header>
      {errors ? (
        <Troubles troubles={errors} tables={tablesIn(company)} links />
      ) : (
        <Problems problems={company.loaded.problems} lang={state.lang} s={s} />
      )}
    </>
  )
}

/** One part of the result of one company, with its bars and panels. */
function Result({ view }: { view: (typeof VIEWS)[number] }) {
  const { state, dispatch, d } = useSite(),
    { panel } = state,
    Screen = SCREENS[view],
    close = () => dispatch({ type: 'panel', panel: null }),
    count = (status: string) => d.targets.filter((x) => x.status === status).length
  return (
    <>
      <Screen />
      <p className="unseen" aria-live="polite">
        {d.t.truth(count('open'), count('unproven'))}
      </p>
      {panel?.type === 'guard' && <GuardPanel guard={panel.guard} model={panel.model} onClose={close} />}
      {panel?.type === 'asset' && <AssetPanel id={panel.id} onClose={close} />}
    </>
  )
}

/** The page of the example or of the visitor's own company. */
function CompanyPage({ company }: { company: Company | null }) {
  const { state, s } = useApp(),
    { view } = state.route
  if (view === 'start' || view === 'data' || (!company && state.route.page === 'company'))
    return <Suspense fallback={<p>{s.data.loading}</p>}>{view === 'data' && company ? <Data /> : <Start />}</Suspense>
  if (!company) return state.failed ? <p>{s.failed}</p> : null
  return company.loaded.model ? <Result view={view} /> : <Unfinished company={company} />
}

function Frame() {
  const store = useApp(),
    site = useSiteValue(store),
    { route } = store.state,
    inside = route.page === 'example' || route.page === 'company',
    company = inside ? store.state[placeOf(route)] : null,
    shown = company && route.view !== 'start'
  // void matters: newer browsers return a promise from scrollTo, and React would call it as a cleanup function.
  useEffect(() => void scrollTo(0, 0), [route.page, route.view, route.view === 'data' ? route.tab : ''])
  return (
    <SiteContext value={site}>
      <Header />
      {shown && <Area company={company} site={site} />}
      <main id="main" tabIndex={-1} className={route.page === 'home' ? 'home' : 'wrap'}>
        {route.page === 'home' ? <Home /> : route.page === 'guide' ? <Guide /> : <CompanyPage company={company} />}
      </main>
      <Footer />
      {store.state.lost ? (
        <LostBar />
      ) : (
        shown &&
        (route.view !== 'data'
          ? site && <TrialBar />
          : company.source !== 'folder' && <Progress company={company} site={site} />)
      )}
    </SiteContext>
  )
}

export function App() {
  return (
    <StoreContext value={useStore()}>
      <Frame />
    </StoreContext>
  )
}

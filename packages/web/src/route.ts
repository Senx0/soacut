import { addDays, FILES } from '@soacut/core'

export const PAGES = ['home', 'example', 'company', 'guide'] as const
export type Page = (typeof PAGES)[number]
/** What there is to see about a company. */
export const VIEWS = ['results', 'map', 'try', 'timeline', 'records'] as const
/** data is where the visitor's own company is filled in, and start is where one is begun or opened. */
export type View = (typeof VIEWS)[number] | 'data' | 'start'
export type Tab = (typeof FILES)[number]
/** What the address bar remembers. Trials and opened files are never written here. */
export interface Route {
  page: Page
  view: View
  tab: Tab
  target?: string
  at?: string
  start?: string
}

const isDate = (v: string) => {
  try {
    return /^\d{4}-\d{2}-\d{2}$/.test(v) && addDays(v, 0) === v
  } catch {
    return false
  }
}

/** Anything unknown falls back to the default, so an old or edited link never breaks the page. */
export function readRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?'),
    q = new URLSearchParams(query),
    target = q.get('target'),
    at = q.get('at'),
    start = q.get('start')
  let [page = '', view = '', tab = ''] = path.split('/')
  // Links from before the example had a page of its own: #/map, #/records/evidence, #/?target=payroll
  if (VIEWS.some((x) => x === page)) [page, view, tab] = ['example', page, view]
  else if (!page && (target || at || start)) page = 'example'

  const known = PAGES.find((x) => x === page) ?? 'home',
    own: readonly View[] = known === 'company' ? [...VIEWS, 'data', 'start'] : VIEWS,
    shown = own.find((x) => x === view) ?? 'results'
  const route: Route = {
    page: known,
    view: shown,
    tab: FILES.find((x) => x === tab) ?? (shown === 'data' ? 'org' : 'controls'),
  }
  if (target) route.target = target
  if (at && isDate(at)) route.at = at
  if (start) route.start = start
  return route
}
export function writeRoute({ page, view, tab, target, at, start }: Route): string {
  if (page === 'home' || page === 'guide') return page === 'home' ? '#/' : '#/guide'
  const q = new URLSearchParams(
    Object.entries({ target, at, start }).filter((x): x is [string, string] => Boolean(x[1])),
  )
  return `#/${page}${view === 'results' ? '' : `/${view}`}${view === 'records' || view === 'data' ? `/${tab}` : ''}${q.size ? `?${q}` : ''}`
}
/** The front of a page, without what was chosen on another one. */
export const pageLink = (page: Page, view: View = 'results', tab: Tab = 'controls'): string =>
  writeRoute({ page, view, tab })

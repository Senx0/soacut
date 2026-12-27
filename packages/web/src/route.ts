import { addDays, FILES } from '@soacut/core'

export const PAGES = ['results', 'map', 'try', 'timeline', 'records', 'guide'] as const
export type Page = (typeof PAGES)[number]
export type Tab = (typeof FILES)[number]
/** What the address bar remembers. Trials and opened files are never written here. */
export interface Route {
  page: Page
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
    [page = '', tab = ''] = path.split('/'),
    q = new URLSearchParams(query)
  const route: Route = {
    page: PAGES.find((x) => x === page) ?? 'results',
    tab: FILES.find((x) => x === tab) ?? 'controls',
  }
  const target = q.get('target'),
    at = q.get('at'),
    start = q.get('start')
  if (target) route.target = target
  if (at && isDate(at)) route.at = at
  if (start) route.start = start
  return route
}
export function writeRoute({ page, tab, target, at, start }: Route): string {
  const q = new URLSearchParams(
    Object.entries({ target, at, start }).filter((x): x is [string, string] => Boolean(x[1])),
  )
  return `#/${page === 'results' ? '' : page}${page === 'records' ? `/${tab}` : ''}${q.size ? `?${q}` : ''}`
}

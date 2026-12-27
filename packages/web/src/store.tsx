import { createContext, use, useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  checkTables,
  emptyTables,
  loadIsms,
  tablesOf,
  type Fix,
  type GuardResult,
  type Lang,
  type LoadResult,
  type Model,
  type Origin,
  type Problem,
  type SheetKey,
  type Spot,
  type Tables,
  type Trial,
  type Trouble,
} from '@soacut/core'
import { derive, type Derived, type TrialState } from './logic.ts'
import { pageLink, readRoute, writeRoute, type Route } from './route.ts'
import { strings, type Strings } from './strings.ts'

/** folder: read from this computer by `soacut ui`. upload: attached as files. made: filled in on the site. */
export type Source = 'sample' | 'folder' | 'upload' | 'made'
/** One company: its records, where they came from, and what is being tried on them. */
export interface Company {
  files: Record<string, string>
  loaded: LoadResult
  source: Source
  folder?: string
  /** The one file that held them all, when it did. Its lines are the ones the problems count. */
  bundle?: string
  trial: TrialState
  /** The same records as tables, once they are edited here, with what is wrong in their own words. */
  tables?: Tables
  troubles?: Trouble[]
  /** Which row of the opened workbook or document each record came from. */
  origins?: Record<SheetKey, Origin[]>
  /** Whether everything written here is also in a file. */
  saved?: boolean
}
export const tablesIn = (company: Company): Tables => company.tables ?? tablesOf(company.files)
/** The one side panel that can be open. model is the data the guard was judged on, so its record numbers can be looked up. */
export type Panel = { type: 'guard'; guard: GuardResult; model: Model } | { type: 'asset'; id: string }

export interface State {
  example: Company | null
  company: Company | null
  /** The folder that `soacut ui` reads, when it is the one showing this site. */
  folder: string | null
  failed: boolean
  /** Whether code that a press needed could not be fetched. */
  lost: boolean
  lang: Lang
  route: Route
  panel: Panel | null
  /** The cell to open next, on the page where the data is filled in. */
  spot: Spot | null
}
/** The company on screen: the visitor's own on its page, the fictional one everywhere else. */
export const placeOf = (route: Route): 'example' | 'company' => (route.page === 'company' ? 'company' : 'example')

export type Action =
  | { type: 'data'; place: 'example' | 'company'; company: Omit<Company, 'trial'> }
  | { type: 'edit'; change: (tables: Tables) => Tables }
  | { type: 'saved' }
  | { type: 'close' }
  | { type: 'failed' }
  | { type: 'lost'; lost: boolean }
  | { type: 'lang'; lang: Lang }
  | { type: 'route'; route: Route }
  | { type: 'panel'; panel: Panel | null }
  | { type: 'spot'; spot: Spot | null }
  | { type: 'addException'; trial: Trial }
  | { type: 'removeException'; trial: Trial }
  | { type: 'toggleFixes'; fixes: Fix[] }
  | { type: 'clearTrial' }

const NO_TRIAL: TrialState = { exceptions: [], fixes: [] }
const sameTrial = (a: Trial, b: Trial) => a.control === b.control && a.asset === b.asset

export function reducer(state: State, a: Action): State {
  const place = placeOf(state.route),
    trial = state[place]?.trial ?? NO_TRIAL
  const onTrial = (next: TrialState): State => {
    const company = state[place]
    return company ? { ...state, [place]: { ...company, trial: next } } : state
  }
  switch (a.type) {
    case 'data': {
      const before = state[a.place],
        folder = a.company.folder ?? state.folder
      // What was filled in here is not thrown away because the folder was read again.
      if (a.company.source === 'folder' && before?.source === 'made') return { ...state, folder }
      // The same folder read again keeps what is being tried on it.
      const again = a.company.source === 'folder' && before?.source === 'folder'
      return {
        ...state,
        folder,
        [a.place]: { ...a.company, trial: again ? before.trial : NO_TRIAL },
        failed: false,
        panel: null,
      }
    }
    case 'edit': {
      const tables = a.change(state.company ? tablesIn(state.company) : emptyTables(state.lang)),
        { files, result, troubles } = checkTables(tables, state.lang)
      return {
        ...state,
        company: { files, loaded: result, source: 'made', trial: NO_TRIAL, tables, troubles, saved: false },
        panel: null,
      }
    }
    case 'saved':
      return state.company ? { ...state, company: { ...state.company, saved: true } } : state
    case 'close':
      return { ...state, company: null, panel: null }
    case 'failed':
      return { ...state, failed: !state.example && !state.company }
    case 'lost':
      return { ...state, lost: a.lost }
    case 'lang':
      return { ...state, lang: a.lang }
    case 'route':
      return { ...state, route: a.route, panel: null }
    case 'panel':
      return { ...state, panel: a.panel }
    case 'spot':
      return { ...state, spot: a.spot }
    case 'addException':
      return onTrial({ ...trial, exceptions: [...trial.exceptions.filter((x) => !sameTrial(x, a.trial)), a.trial] })
    case 'removeException':
      return onTrial({ ...trial, exceptions: trial.exceptions.filter((x) => !sameTrial(x, a.trial)) })
    case 'toggleFixes': {
      const keys = new Set(a.fixes.map((f) => f.key)),
        rest = trial.fixes.filter((f) => !keys.has(f.key)),
        allOn = trial.fixes.length - rest.length === keys.size
      return onTrial({ ...trial, fixes: allOn ? rest : [...rest, ...a.fixes] })
    }
    case 'clearTrial':
      return onTrial(NO_TRIAL)
  }
}

/** Storage can be blocked. Then the choice lasts until the page closes, and nothing else changes. */
const remember = (storage: () => Storage, key: string, value: string | null) => {
  try {
    if (value === null) storage().removeItem(key)
    else storage().setItem(key, value)
  } catch {
    // nothing to do
  }
}
const recall = (storage: () => Storage, key: string): string | null => {
  try {
    return storage().getItem(key)
  } catch {
    return null
  }
}
const LANG = 'soacut.lang',
  DRAFT = 'soacut.draft'

function firstLanguage(): Lang {
  const asked = new URLSearchParams(location.search).get('lang')
  if (asked === 'ar' || asked === 'en') return asked
  return recall(() => localStorage, LANG) === 'en' ? 'en' : 'ar'
}
/** What was written on this tab before it was refreshed. It never leaves the tab, and is gone when the tab closes. */
function draft(lang: Lang): Company | null {
  try {
    const { tables, saved } = JSON.parse(recall(() => sessionStorage, DRAFT) ?? '') as {
        tables: Tables
        saved: boolean
      },
      { files, result, troubles } = checkTables(tables, lang)
    return { files, loaded: result, troubles, tables, source: 'made', trial: NO_TRIAL, saved }
  } catch {
    return null
  }
}

type Patch = { [K in keyof Route]?: Route[K] | undefined }

/** Loads the records, follows the address bar, and keeps the language, the trials, and what was written here. */
export function useStore() {
  const [state, dispatch] = useReducer(reducer, null, (): State => {
    const lang = firstLanguage()
    return {
      example: null,
      company: draft(lang),
      folder: null,
      failed: false,
      lost: false,
      lang,
      route: readRoute(location.hash),
      panel: null,
      spot: null,
    }
  })
  const last = useRef('')

  /** Reads isms.json: the fictional company when published, the user's own folder under `soacut ui`. */
  const load = useCallback(async (first: boolean) => {
    try {
      const response = await fetch('./isms.json', { cache: 'no-store' })
      if (!response.ok) throw new Error(response.statusText)
      const text = await response.text()
      if (!first && text === last.current) return
      last.current = text
      const { _folder: folder, ...files } = JSON.parse(text) as Record<string, string>,
        loaded = loadIsms(files)
      if (!folder) return dispatch({ type: 'data', place: 'example', company: { files, loaded, source: 'sample' } })
      dispatch({ type: 'data', place: 'company', company: { files, loaded, source: 'folder', folder } })
      // Someone who opened their own folder came for its result.
      if (first && !location.hash) location.replace(pageLink('company'))
    } catch {
      dispatch({ type: 'failed' })
    }
  }, [])
  useEffect(() => void load(true), [load])

  // Under `soacut ui` the example is not there from the start, so it is fetched when a page first shows it.
  const needsExample =
    state.folder !== null && !state.example && (state.route.page !== 'company' || state.route.view === 'start')
  useEffect(() => {
    if (!needsExample) return
    void fetch('./example.json')
      .then((r) => r.json())
      .then((files: Record<string, string>) =>
        dispatch({ type: 'data', place: 'example', company: { files, loaded: loadIsms(files), source: 'sample' } }),
      )
      .catch(() => {})
  }, [needsExample])

  const source = state.company?.source
  useEffect(() => {
    const onHash = () => dispatch({ type: 'route', route: readRoute(location.hash) })
    // The user edits a file in their editor and comes back: show the new result without a refresh.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && source === 'folder') void load(false)
    }
    addEventListener('hashchange', onHash)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      removeEventListener('hashchange', onHash)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load, source])

  const { lang, route, company } = state,
    s = useMemo(() => strings(lang), [lang])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    remember(() => localStorage, LANG, lang)
  }, [lang])
  useEffect(() => {
    const inside = route.page === 'example' || route.page === 'company'
    document.title =
      route.page === 'home'
        ? s.home.title
        : `${inside ? `${s.views[route.view]}: ${s.nav[route.page]}` : s.nav[route.page]} | SOACUT`
  }, [s, route.page, route.view])

  const written = company?.source === 'made' ? company.tables : undefined,
    unsaved = Boolean(written) && !company?.saved
  useEffect(() => {
    remember(() => sessionStorage, DRAFT, written ? JSON.stringify({ tables: written, saved: !unsaved }) : null)
  }, [written, unsaved])
  useEffect(() => {
    if (!unsaved) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', ask)
    return () => removeEventListener('beforeunload', ask)
  }, [unsaved])

  const go = useCallback(
    (patch: Patch) => {
      location.hash = writeRoute({ ...route, ...patch } as Route)
    },
    [route],
  )
  /** Changes the tables of the visitor's company. The result follows by itself. */
  const edit = useCallback((change: (tables: Tables) => Tables) => dispatch({ type: 'edit', change }), [])
  /** Forgets the visitor's company. Under `soacut ui` its folder comes back. */
  const close = useCallback(() => {
    dispatch({ type: 'close' })
    void load(true)
  }, [load])
  /** Saves a file. The code for it may still have to be fetched, and the page says so when it cannot be. */
  const save = useCallback(
    (work: Promise<unknown>) =>
      void work.then(
        () => dispatch({ type: 'lost', lost: false }),
        () => dispatch({ type: 'lost', lost: true }),
      ),
    [],
  )
  return { state, dispatch, s, go, edit, close, save }
}
export type Store = ReturnType<typeof useStore>
export const StoreContext = createContext<Store | null>(null)
/** What every page can use, with or without a company to show. */
export const useApp = (): Store => use(StoreContext)!

/** Everything a screen about a company needs. d is worked out in logic.ts, screens only draw it. */
export interface Site extends Store {
  state: State & { trial: TrialState }
  company: Company
  model: Model
  where: LoadResult['where']
  warnings: Problem[]
  d: Derived
}
export const SiteContext = createContext<Site | null>(null)
export const useSite = (): Site => use(SiteContext)!
export function useSiteValue(store: Store): Site | null {
  const { state } = store,
    { route, lang } = state,
    company = state[placeOf(route)],
    model = company?.loaded.model,
    trial = company?.trial ?? NO_TRIAL
  const d = useMemo(() => (model ? derive(model, route, trial, lang) : null), [model, route, trial, lang])
  return company && model && d
    ? {
        ...store,
        state: { ...state, trial },
        company,
        model,
        where: company.loaded.where,
        warnings: company.loaded.problems,
        d,
      }
    : null
}

export type { Strings }

import { createContext, use, useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  loadIsms,
  type Fix,
  type GuardResult,
  type Lang,
  type LoadResult,
  type Model,
  type Problem,
  type Trial,
} from '@soacut/core'
import { derive, type Derived, type TrialState } from './logic.ts'
import { readRoute, writeRoute, type Route } from './route.ts'
import { strings, type Strings } from './strings.ts'

export type Source = 'sample' | 'folder' | 'upload'
/** The one side panel that can be open. model is the data the guard was judged on, so its record numbers can be looked up. */
export type Panel =
  { type: 'guard'; guard: GuardResult; model: Model } | { type: 'asset'; id: string } | { type: 'open' }

interface State {
  loaded: LoadResult | null
  source: Source
  folder: string | undefined
  failed: boolean
  lang: Lang
  route: Route
  trial: TrialState
  panel: Panel | null
}
export type Action =
  | { type: 'data'; loaded: LoadResult; source: Source; folder?: string | undefined }
  | { type: 'failed' }
  | { type: 'lang'; lang: Lang }
  | { type: 'route'; route: Route }
  | { type: 'panel'; panel: Panel | null }
  | { type: 'addException'; trial: Trial }
  | { type: 'removeException'; trial: Trial }
  | { type: 'toggleFixes'; fixes: Fix[] }
  | { type: 'clearTrial' }

const NO_TRIAL: TrialState = { exceptions: [], fixes: [] }
const sameTrial = (a: Trial, b: Trial) => a.control === b.control && a.asset === b.asset

export function reducer(state: State, a: Action): State {
  const { trial } = state
  switch (a.type) {
    case 'data': {
      const sameFolder = a.source === 'folder' && state.source === 'folder'
      return {
        ...state,
        loaded: a.loaded,
        source: a.source,
        folder: a.folder,
        failed: false,
        trial: sameFolder ? trial : NO_TRIAL,
        panel: null,
      }
    }
    case 'failed':
      return { ...state, failed: !state.loaded }
    case 'lang':
      return { ...state, lang: a.lang }
    case 'route':
      return { ...state, route: a.route, panel: null }
    case 'panel':
      return { ...state, panel: a.panel }
    case 'addException': {
      const others = trial.exceptions.filter((x) => !sameTrial(x, a.trial))
      return { ...state, trial: { ...trial, exceptions: [...others, a.trial] } }
    }
    case 'removeException':
      return { ...state, trial: { ...trial, exceptions: trial.exceptions.filter((x) => !sameTrial(x, a.trial)) } }
    case 'toggleFixes': {
      const keys = new Set(a.fixes.map((f) => f.key)),
        rest = trial.fixes.filter((f) => !keys.has(f.key))
      const allOn = trial.fixes.length - rest.length === keys.size
      return { ...state, trial: { ...trial, fixes: allOn ? rest : [...rest, ...a.fixes] } }
    }
    case 'clearTrial':
      return { ...state, trial: NO_TRIAL }
  }
}

function firstLanguage(): Lang {
  const asked = new URLSearchParams(location.search).get('lang')
  if (asked === 'ar' || asked === 'en') return asked
  try {
    return localStorage.getItem('soacut.lang') === 'en' ? 'en' : 'ar'
  } catch {
    return 'ar' // storage can be blocked
  }
}

type Patch = { [K in keyof Route]?: Route[K] | undefined }

/** Loads the records, follows the address bar, and keeps the language and the trial. */
export function useStore() {
  const [state, dispatch] = useReducer(reducer, null, () => ({
    loaded: null,
    source: 'sample' as Source,
    folder: undefined,
    failed: false,
    lang: firstLanguage(),
    route: readRoute(location.hash),
    trial: NO_TRIAL,
    panel: null,
  }))
  const last = useRef('')

  /** Reads isms.json: the fictional company when published, the user's own folder under `soacut ui`. */
  const load = useCallback(async (force: boolean) => {
    try {
      const response = await fetch('./isms.json', { cache: 'no-store' })
      if (!response.ok) throw new Error(response.statusText)
      const text = await response.text()
      if (!force && text === last.current) return
      last.current = text
      const { _folder: folder, ...files } = JSON.parse(text) as Record<string, string>
      dispatch({ type: 'data', loaded: loadIsms(files), source: folder ? 'folder' : 'sample', folder })
    } catch {
      dispatch({ type: 'failed' })
    }
  }, [])

  useEffect(() => void load(true), [load])
  useEffect(() => {
    const onHash = () => dispatch({ type: 'route', route: readRoute(location.hash) })
    // The user edits a file in their editor and comes back: show the new result without a refresh.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && state.source === 'folder') void load(false)
    }
    addEventListener('hashchange', onHash)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      removeEventListener('hashchange', onHash)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load, state.source])

  const { lang, route } = state,
    s = useMemo(() => strings(lang), [lang])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try {
      localStorage.setItem('soacut.lang', lang)
    } catch {
      // storage can be blocked, the choice then lasts until the page closes
    }
  }, [lang])
  useEffect(() => {
    document.title = `${s.nav[route.page]} | SOACUT`
  }, [s, route.page])

  const go = useCallback(
    (patch: Patch) => {
      location.hash = writeRoute({ ...route, ...patch } as Route)
    },
    [route],
  )
  return { state, dispatch, s, go, reload: () => load(true) }
}

export type Store = ReturnType<typeof useStore>

/** Everything a screen needs. d is worked out in logic.ts, screens only draw it. */
export interface Site extends Store {
  model: Model
  where: LoadResult['where']
  warnings: Problem[]
  d: Derived
}
export const SiteContext = createContext<Site | null>(null)
export const useSite = (): Site => use(SiteContext)!
export function useSiteValue(store: Store): Site | null {
  const { loaded, route, trial, lang } = store.state,
    model = loaded?.model
  const d = useMemo(() => (model ? derive(model, route, trial, lang) : null), [model, route, trial, lang])
  return model && d ? { ...store, model, where: loaded.where, warnings: loaded.problems, d } : null
}

export type { Strings }

import { useRef, useState } from 'react'
import {
  checkTables,
  loadIsms,
  tablesOf,
  type Lang,
  type Origin,
  type Picked,
  type Problem,
  type SheetKey,
  type Tables,
  type Trouble,
} from '@soacut/core'
import { tabOf, troublePlace } from '../logic.ts'
import { fromDrop, fromInput } from '../pick.ts'
import { pageLink } from '../route.ts'
import { openPicked } from '../saving.ts'
import { useApp, type Company, type Strings } from '../store.tsx'
import { Rich } from './ui.tsx'

/** Problems in the files, errors first, each with its file and line. */
export function Problems({
  problems,
  bundle,
  lang,
  s,
}: {
  problems: Problem[]
  bundle?: string | undefined
  lang: Lang
  s: Strings
}) {
  return (
    <ul className="problems">
      {[...problems]
        .sort((a, b) => Number(b.severity === 'error') - Number(a.severity === 'error'))
        .map((p, i) => (
          <li key={i} data-severity={p.severity}>
            <p className="small">
              <Rich>{s.problems.place(bundle ?? p.file, p.line)}</Rich>
            </p>
            <p>{p.message[lang]}</p>
          </li>
        ))}
    </ul>
  )
}

/** Problems in tables, in words for whoever filled them in. Outside a file that is being attached, each leads to its cell. */
export function Troubles({
  troubles,
  tables,
  origins,
  links,
}: {
  troubles: Trouble[]
  tables: Tables
  origins?: Record<SheetKey, Origin[]> | undefined
  links?: boolean
}) {
  const { state, dispatch, s } = useApp(),
    { lang } = state
  return (
    <ul className="problems">
      {troubles.map((x, i) => (
        <li key={i} data-severity={x.severity}>
          <p className="small">
            <Rich>{troublePlace(x, tables, origins, s, lang)}</Rich>
          </p>
          {links ? (
            <a
              href={pageLink('company', 'data', tabOf(x.sheet))}
              onClick={() =>
                x.row !== null &&
                dispatch({ type: 'spot', spot: { sheet: x.sheet, row: x.row, column: x.column ?? '' } })
              }
            >
              <Rich>{x.text[lang]}</Rich>
            </a>
          ) : (
            <p>
              <Rich>{x.text[lang]}</Rich>
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

const canPickFolders = 'webkitdirectory' in document.createElement('input')
type Opening = Omit<Company, 'trial'>
type Failure =
  | { reason: 'tooBig' | 'notFound' | 'otherFormat' | 'broken' }
  | { problems: Problem[]; bundle?: string | undefined; tables?: Tables }
  | { troubles: Trouble[]; tables: Tables; origins: Record<SheetKey, Origin[]> }

/** Takes the files of a company in any format, and shows its result or what is wrong in them. */
export function Attach() {
  const { s, state, dispatch, edit } = useApp(),
    { lang } = state
  const [failure, setFailure] = useState<Failure | null>(null),
    [busy, setBusy] = useState(false),
    [over, setOver] = useState(false),
    folder = useRef<HTMLInputElement>(null),
    files = useRef<HTMLInputElement>(null)

  const open = (company: Opening) => {
    dispatch({ type: 'data', place: 'company', company })
    location.hash = pageLink('company')
  }
  const read = async (reading: Promise<Picked[]>): Promise<Failure | null> => {
    const opened = await openPicked(await reading)
    if (!opened.ok) {
      if (opened.reason !== 'lost') return { reason: opened.reason }
      dispatch({ type: 'lost', lost: true })
      return null
    }
    if (opened.files) {
      const loaded = loadIsms(opened.files),
        bundle = opened.bundle ? { bundle: opened.bundle } : {}
      if (loaded.model) return (open({ files: opened.files, loaded, source: 'upload', ...bundle }), null)
      const readable = !loaded.problems.some((x) => x.code === 'BAD_YAML')
      return {
        problems: loaded.problems.filter((x) => x.severity === 'error'),
        ...bundle,
        ...(readable ? { tables: tablesOf(opened.files) } : {}),
      }
    }
    const { tables, origins } = opened,
      { files, result, troubles } = checkTables(tables, lang)
    if (result.model) return (open({ files, loaded: result, source: 'upload', tables, troubles, origins }), null)
    return { troubles: troubles.filter((x) => x.severity === 'error'), tables, origins }
  }
  const take = async (reading: Promise<Picked[]>) => {
    setFailure(null)
    setBusy(true)
    setFailure(await read(reading).catch(() => ({ reason: 'broken' as const })))
    setBusy(false)
  }
  const picker = (ref: typeof files, attributes: object) => (
    <input
      ref={ref}
      type="file"
      hidden
      {...attributes}
      onChange={(e) => {
        void take(fromInput([...e.currentTarget.files!]))
        e.currentTarget.value = '' // so the same file can be chosen again after it is fixed
      }}
    />
  )
  const fixable = failure && 'tables' in failure ? failure.tables : undefined
  return (
    <>
      <div
        className="drop"
        data-over={over || undefined}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void take(fromDrop(e.dataTransfer))
        }}
      >
        <button type="button" className="button main big" onClick={() => files.current!.click()}>
          {s.open.files}
        </button>
        {canPickFolders && (
          <button type="button" className="button" onClick={() => folder.current!.click()}>
            {s.open.folder}
          </button>
        )}
        <p className="small">{busy ? s.data.loading : s.open.drop}</p>
        {picker(files, { multiple: true, 'aria-label': s.open.files })}
        {picker(folder, { webkitdirectory: '', 'aria-label': s.open.folder })}
      </div>
      <div role="alert" className="attach-problems">
        {failure && 'reason' in failure && <p className="error">{s.open[failure.reason]}</p>}
        {failure && !('reason' in failure) && (
          <>
            <h3>{s.open.problems}</h3>
            {'troubles' in failure ? (
              <Troubles {...failure} />
            ) : (
              <Problems problems={failure.problems} bundle={failure.bundle} lang={lang} s={s} />
            )}
          </>
        )}
      </div>
      {fixable && (
        <button
          type="button"
          className="button"
          onClick={() => {
            edit(() => fixable)
            location.hash = pageLink('company')
          }}
        >
          {s.open.fixHere}
        </button>
      )}
    </>
  )
}

import { useRef, useState } from 'react'
import { loadIsms, type Lang, type Problem } from '@soacut/core'
import { fromDrop, fromInput, readSelection, type Picked } from '../files.ts'
import { useSite, type Strings } from '../store.tsx'
import { Rich, Sheet } from './ui.tsx'

/** Problems in the files, errors first, each with its file and line. */
export function Problems({ problems, lang, s }: { problems: Problem[]; lang: Lang; s: Strings }) {
  return (
    <ul className="problems">
      {[...problems]
        .sort((a, b) => Number(b.severity === 'error') - Number(a.severity === 'error'))
        .map((p, i) => (
          <li key={i} data-severity={p.severity}>
            <p className="small">
              <Rich>{s.problems.place(p.file, p.line)}</Rich>
            </p>
            <p>{p.message[lang]}</p>
          </li>
        ))}
    </ul>
  )
}

const canPickFolders = 'webkitdirectory' in document.createElement('input')

export function OpenFiles({ onClose }: { onClose: () => void }) {
  const { s, state, dispatch, go } = useSite()
  const [message, setMessage] = useState(''),
    [problems, setProblems] = useState<Problem[]>([]),
    [over, setOver] = useState(false),
    folder = useRef<HTMLInputElement>(null),
    files = useRef<HTMLInputElement>(null)

  const take = async (reading: Promise<Picked[]>) => {
    const selection = readSelection(await reading)
    setProblems([])
    setMessage('')
    if (!selection.ok) return setMessage(s.open[selection.reason])
    const loaded = loadIsms(selection.files)
    if (!loaded.model) return setProblems(loaded.problems.filter((p) => p.severity === 'error'))
    dispatch({ type: 'data', loaded, source: 'upload' })
    go({ page: 'results', target: undefined, start: undefined, at: undefined })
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
  return (
    <Sheet title={s.open.title} onClose={onClose}>
      <p>{s.open.privacy}</p>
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
        {canPickFolders && (
          <button type="button" className="button main" onClick={() => folder.current!.click()}>
            {s.open.folder}
          </button>
        )}
        <button type="button" className="button" onClick={() => files.current!.click()}>
          {s.open.files}
        </button>
        <p className="small">{s.open.drop}</p>
        {picker(folder, { webkitdirectory: '' })}
        {picker(files, { multiple: true, accept: '.yaml,.zip' })}
      </div>
      <div role="alert">
        {message && <p className="error">{message}</p>}
        {problems.length > 0 && (
          <>
            <h3>{s.open.problems}</h3>
            <Problems problems={problems} lang={state.lang} s={s} />
          </>
        )}
      </div>
    </Sheet>
  )
}

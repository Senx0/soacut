import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  inEnglish,
  isWordList,
  listOf,
  nameOf,
  textOf,
  WAYS,
  WORDS,
  type Column,
  type Lang,
  type Row,
  type SheetKey,
  type Tables,
  type Trouble,
  type Word,
} from '@soacut/core'
import { cellsOf, controlChoices } from '../logic.ts'
import type { Strings } from '../store.tsx'
import { Rich } from './ui.tsx'

/** What every cell of the forms needs: the records, what is wrong in them, and how to change them. */
export interface Form {
  tables: Tables
  troubles: Trouble[]
  lang: Lang
  s: Strings
  set: (sheet: SheetKey, index: number, change: Row) => void
}
export const FormContext = createContext<Form | null>(null)
export const useForm = (): Form => use(FormContext)!
export const cellId = (sheet: SheetKey, index: number, key: string): string => `cell-${sheet}-${index}-${key}`

/** Texts that usually take more than one line. */
const LONG = new Set(['scope', 'description', 'notes', 'reason', 'why'])

/** A written cell. The result is worked out a moment after the writing stops, so the letters never wait for it. */
function Written({
  value,
  long,
  onWrite,
  ...rest
}: {
  value: string
  long?: boolean
  onWrite: (text: string) => void
} & React.AriaAttributes & { id: string; inputMode?: 'numeric' }) {
  const [text, setText] = useState(value),
    sent = useRef(value),
    timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    latest = useRef(value)
  // A change from somewhere else, such as an undo, replaces what is shown.
  useEffect(() => {
    if (value === sent.current) return
    sent.current = latest.current = value
    setText(value)
  }, [value])
  const send = () => {
    clearTimeout(timer.current)
    if (latest.current === sent.current) return
    sent.current = latest.current
    onWrite(latest.current)
  }
  const leave = useRef(send)
  useEffect(() => {
    leave.current = send
  })
  useEffect(() => () => leave.current(), [])
  /** A press that is still going on would miss its button if the page moved under it, so the text waits until it ends. */
  const sendIn = (wait: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => (document.querySelector(':active') ? sendIn(50) : leave.current()), wait)
  }
  const props = {
    ...rest,
    value: text,
    onBlur: () => sendIn(0),
    onChange: (e: { target: { value: string } }) => {
      latest.current = e.target.value
      setText(latest.current)
      sendIn(350)
    },
  }
  return long ? <textarea rows={2} {...props} /> : <input type="text" {...props} />
}

function ControlOptions({ barriers }: { barriers?: boolean }) {
  const { tables, lang, s } = useForm(),
    groups = controlChoices(tables)
  return (['yours', 'barriers', ...(barriers ? [] : (['organisational'] as const))] as const).map(
    (name) =>
      groups[name].length > 0 && (
        <optgroup key={name} label={s.data[name]}>
          {groups[name].map((id) => (
            <option key={id} value={id}>
              {id} {nameOf(tables, id, lang)}
            </option>
          ))}
        </optgroup>
      ),
  )
}

interface CellProps {
  sheet: SheetKey
  index: number
  column: Column
  english?: boolean
}
/** One cell of a record, drawn by what it holds, with its problem right below it. */
function Cell({ sheet, index, column, english }: CellProps) {
  const form = useForm(),
    { tables, troubles, lang, s } = form,
    { kind } = column,
    key = english ? `${column.key}.en` : column.key,
    row = tables[sheet][index]!,
    value = row[key] ?? '',
    id = cellId(sheet, index, key)
  const label = (english ? inEnglish(column.label) : column.label)[lang],
    trouble = english
      ? undefined
      : troubles.find((x) => x.sheet === sheet && x.row === index && x.column === column.key),
    set = (next: string, more: Row = {}) => form.set(sheet, index, { [key]: next, ...more }),
    about = [column.written ? '' : `${id}-help`, trouble ? `${id}-trouble` : ''].filter(Boolean).join(' '),
    help = about ? { 'aria-describedby': about } : {},
    known = { ...help, 'aria-invalid': trouble?.severity === 'error' || undefined }
  const [otherWay, setOtherWay] = useState(false)

  const title = (
    <>
      {label}
      {column.required && <span aria-hidden="true"> *</span>}
    </>
  )
  const below = (
    <>
      {!column.written && <small id={`${id}-help`}>{column.help[lang]}</small>}
      {trouble && (
        <small id={`${id}-trouble`} className={value ? 'wrong' : 'missing'}>
          <Rich>{trouble.text[lang]}</Rich>
        </small>
      )}
    </>
  )
  const field = (input: ReactNode) => (
    <div className="field cell">
      <label htmlFor={id}>{title}</label>
      {input}
      {below}
    </div>
  )
  /** A list to choose one from. A value that is not in it, from a file someone wrote, stays visible until it is changed. */
  const select = (options: ReactNode, listed: boolean) =>
    field(
      <select id={id} value={value} onChange={(e) => set(e.target.value)} {...known}>
        {(!value || !column.required) && <option value="">{s.data.choose}</option>}
        {value && !listed && <option value={value}>{value}</option>}
        {options}
      </select>,
    )

  if (kind === 'yes')
    return (
      <div className="field cell">
        <label className="check">
          <input
            id={id}
            type="checkbox"
            checked={value === 'yes'}
            onChange={(e) => set(e.target.checked ? 'yes' : '')}
            {...known}
          />
          {label}
        </label>
        {below}
      </div>
    )
  if (isWordList(kind))
    return select(
      Object.entries<Word>(WORDS[kind]).map(([code, word]) => (
        <option key={code} value={code}>
          {word[lang]}
        </option>
      )),
      Object.hasOwn(WORDS[kind], value),
    )
  if (kind === 'date')
    return field(<input id={id} type="date" value={value} onChange={(e) => set(e.target.value)} {...known} />)

  const names = (rows: Row[]) =>
    rows.map((r) => (
      <option key={r['id']} value={r['id']}>
        {textOf(r, 'name', lang) || s.data.unnamed}
      </option>
    ))
  const has = (rows: Row[]) => rows.some((r) => r['id'] === value)
  if (kind === 'asset') return select(names(tables.assets), has(tables.assets))
  if (kind === 'node')
    return select(
      <>
        <optgroup label={s.map.entries}>{names(tables.entries)}</optgroup>
        <optgroup label={s.map.assets}>{names(tables.assets)}</optgroup>
      </>,
      has(tables.entries) || has(tables.assets),
    )
  if (kind === 'control')
    return select(
      <ControlOptions />,
      tables.controls.some((r) => r['id'] === value),
    )

  if (kind === 'assets' || kind === 'scope') {
    const chosen = value === 'all' ? [] : listOf(value),
      strange = chosen.filter((x) => !tables.assets.some((r) => r['id'] === x))
    const box = (name: string, checked: boolean, change: (on: boolean) => void) => (
      <label key={name} className="check">
        <input type="checkbox" checked={checked} onChange={(e) => change(e.target.checked)} />
        {name}
      </label>
    )
    const toggle = (asset: string, on: boolean) =>
      set((on ? [...chosen, asset] : chosen.filter((x) => x !== asset)).join(', '))
    return (
      <fieldset id={id} tabIndex={-1} className="field cell wide" {...help}>
        <legend>{title}</legend>
        <div className="checks">
          {kind === 'scope' && box(s.data.all, value === 'all', (on) => set(on ? 'all' : ''))}
          {value !== 'all' &&
            tables.assets.map((r) =>
              box(textOf(r, 'name', lang) || s.data.unnamed, chosen.includes(r['id']!), (on) => toggle(r['id']!, on)),
            )}
          {strange.map((x) => box(x, true, () => toggle(x, false)))}
        </div>
        {below}
      </fieldset>
    )
  }
  if (kind === 'controls') {
    const chosen = listOf(value)
    return (
      <div className="field cell wide">
        <label htmlFor={id}>{title}</label>
        {chosen.length > 0 && (
          <ul className="picked">
            {chosen.map((x) => (
              <li key={x}>
                <bdi>{x}</bdi> {nameOf(tables, x, lang) !== x && nameOf(tables, x, lang)}
                <button
                  type="button"
                  aria-label={s.data.takeOut(x)}
                  onClick={() => set(chosen.filter((y) => y !== x).join(', '))}
                >
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                    <path d="M2 2l12 12M14 2L2 14" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <select
          id={id}
          value=""
          onChange={(e) => !chosen.includes(e.target.value) && set([...chosen, e.target.value].join(', '))}
          {...known}
        >
          <option value="">{s.data.addControl}</option>
          <ControlOptions barriers={sheet !== 'risks'} />
        </select>
        {below}
      </div>
    )
  }
  if (sheet === 'connections' && key === 'how') {
    const ways = Object.entries(WAYS),
      way = ways.find(([, w]) => w.ar === value || w.en === value),
      other = !way && (otherWay || Boolean(value))
    return (
      <div className="field cell wide">
        <label htmlFor={id}>{title}</label>
        <select
          id={id}
          value={way?.[0] ?? (other ? 'other' : '')}
          onChange={(e) => {
            const next = WAYS[e.target.value as keyof typeof WAYS]
            setOtherWay(e.target.value === 'other')
            if (!next) return set('', { 'how.en': '' })
            // The controls that usually stop this way come with it, unless others were chosen by hand.
            const now = row['guarded_by'] ?? '',
              usual = !now || now === way?.[1].controls.join(', ')
            set(next[lang], { 'how.en': '', ...(usual ? { guarded_by: next.controls.join(', ') } : {}) })
          }}
          {...known}
        >
          {!way && !other && <option value="">{s.data.choose}</option>}
          {ways.map(([code, w]) => (
            <option key={code} value={code}>
              {w[lang]}
            </option>
          ))}
          <option value="other">{s.data.otherWay}</option>
        </select>
        {other && <Written id={`${id}-text`} aria-label={label} value={value} onWrite={(x) => set(x)} />}
        {below}
      </div>
    )
  }
  const digits = kind === 'minutes' ? { inputMode: 'numeric' as const } : {}
  return field(
    <Written id={id} value={value} long={LONG.has(column.key)} onWrite={(x) => set(x)} {...digits} {...known} />,
  )
}

/** One record as a form: what everyone fills in, then what few records need. */
export function RecordForm({ sheet, index, skip }: { sheet: SheetKey; index: number; skip?: string }) {
  const { tables, s } = useForm(),
    row = tables[sheet][index]!,
    { usual, later } = cellsOf(tables, sheet, index)
  const cells = (columns: Column[]) =>
    columns
      .filter((c) => c.key !== skip)
      .flatMap((column) => [
        <Cell key={column.key} sheet={sheet} index={index} column={column} />,
        ...(row[`${column.key}.en`] === undefined || column.kind !== 'text' || !row[`${column.key}.en`]
          ? []
          : [<Cell key={`${column.key}.en`} sheet={sheet} index={index} column={column} english />]),
      ])
  return (
    <div className="record-form">
      <div className="cells">{cells(usual)}</div>
      {later.length > 0 && (
        <details open={later.some((c) => row[c.key]) || undefined}>
          <summary>{s.data.more}</summary>
          <div className="cells">{cells(later)}</div>
        </details>
      )}
    </div>
  )
}

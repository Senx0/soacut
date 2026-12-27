import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  checkTables,
  isCustom,
  nameOf,
  newRow,
  removeRow,
  SHEET_KEYS,
  SHEETS,
  today,
  WORDS,
  type Row,
  type SheetKey,
  type Spot,
  type Tables,
} from '@soacut/core'
import { cellsOf, controlGroups, recordWords, stepsOf, tabOf } from '../logic.ts'
import { SaveMenu } from '../parts/Actions.tsx'
import { cellId, FormContext, RecordForm, useForm, type Form } from '../parts/Form.tsx'
import { pageLink } from '../route.ts'
import { tablesIn, useApp } from '../store.tsx'
import '../data.css'

const size = (tables: Tables) => SHEET_KEYS.reduce((sum, x) => sum + tables[x].length, 0)

/** One record: its name and what to know about it, and its form once it is opened. */
function Item({
  sheet,
  index,
  opened,
  onOpen,
  onRemove,
  skip,
  children,
}: {
  sheet: SheetKey
  index: number
  opened: boolean
  onOpen: (open: boolean) => void
  onRemove?: (() => void) | undefined
  skip?: string
  children?: ReactNode
}) {
  const { tables, troubles, lang, s } = useForm(),
    { title, about } = recordWords(tables, sheet, index, s, lang),
    missing = troubles.find((x) => x.severity === 'error' && x.sheet === sheet && x.row === index),
    target = sheet === 'assets' && tables.assets[index]?.['crown_jewel'] === 'yes'
  return (
    <li className="record" data-open={opened || undefined}>
      <div className="record-top">
        <div className="record-name">
          <b>{title || s.data.unnamed}</b>
          {target && <span className="tag">{s.records.target}</span>}
          {!opened && missing ? (
            <small className="missing">{missing.text[lang]}</small>
          ) : (
            about && <small>{about}</small>
          )}
        </div>
        {children}
        <button
          type="button"
          className="link"
          aria-expanded={opened}
          aria-label={`${opened ? s.data.closeRecord : s.data.openRecord}: ${title || s.data.unnamed}`}
          onClick={() => onOpen(!opened)}
        >
          {opened ? s.data.closeRecord : s.data.openRecord}
        </button>
      </div>
      {opened && (
        <>
          <RecordForm sheet={sheet} index={index} {...(skip ? { skip } : {})} />
          {onRemove && (
            <button type="button" className="link remove" onClick={onRemove}>
              {s.data.remove}
            </button>
          )}
        </>
      )}
    </li>
  )
}

/** Fill in the company on the site: a step for each file, and the result follows every change. */
export default function Data() {
  const { state, s, edit, dispatch, go } = useApp(),
    { route, lang, spot } = state,
    { tab } = route,
    company = state.company!
  const tables = useMemo(() => tablesIn(company), [company]),
    troubles = useMemo(() => company.troubles ?? checkTables(tables, lang).troubles, [company, tables, lang])
  const [opened, setOpened] = useState(''),
    [theme, setTheme] = useState(0),
    [undo, setUndo] = useState<{ text: string; tables: Tables } | null>(null)
  const steps = stepsOf(tables, troubles),
    step = steps.findIndex((x) => x.tab === tab),
    groups = useMemo(() => controlGroups(tables), [tables])

  // Someone sent here to one cell finds its record open and the cell ready to write in.
  const wanted = useRef<Spot | null>(null)
  useEffect(() => {
    if (!spot || tabOf(spot.sheet) !== tab) return
    wanted.current = spot
    setOpened(`${spot.sheet}:${spot.row}`)
    if (spot.sheet === 'controls') setTheme(groups.rest.find((x) => x.rows.includes(spot.row))?.theme ?? 0)
    dispatch({ type: 'spot', spot: null })
  }, [spot, tab, groups, dispatch])
  useEffect(() => {
    const cell =
      wanted.current && document.getElementById(cellId(wanted.current.sheet, wanted.current.row, wanted.current.column))
    if (!cell) return
    wanted.current = null
    cell.scrollIntoView({ block: 'center' })
    cell.focus({ preventScroll: true })
  })

  if (company.source === 'folder')
    return (
      <header className="lead">
        <h1>{s.data.folderTitle}</h1>
        <p>{s.data.folderAbout(company.folder ?? '')}</p>
        <div className="buttons">
          <button type="button" className="button" onClick={() => edit((x) => x)}>
            {s.data.copy}
          </button>
        </div>
      </header>
    )

  const form: Form = {
    tables,
    troubles,
    lang,
    s,
    set: (sheet, index, change) => {
      const id = tables[sheet][index]?.['id']
      // The last letters of a record can arrive after it was deleted. They change no other one, and leave the undo.
      setUndo((now) => (now === undo ? null : now))
      edit((all) => ({
        ...all,
        [sheet]: all[sheet].map((r, i) => (i === index && r['id'] === id ? { ...r, ...change } : r)),
      }))
    },
  }
  const add = (sheet: SheetKey, values: Row = {}) => {
    const index = tables[sheet].length,
      fresh: Tables = { ...tables, [sheet]: [...tables[sheet], { ...newRow(tables, sheet, today()), ...values }] },
      { usual } = cellsOf(fresh, sheet, index)
    setUndo(null)
    edit((all) => ({ ...all, [sheet]: [...all[sheet], fresh[sheet][index]!] }))
    dispatch({
      type: 'spot',
      spot: { sheet, row: index, column: (usual.find((c) => !fresh[sheet][index]![c.key]) ?? usual[0]!).key },
    })
    if (tabOf(sheet) !== tab) go({ tab: tabOf(sheet) })
  }
  const remove = (sheet: SheetKey, index: number) => {
    const name = recordWords(tables, sheet, index, s, lang).title || s.data.unnamed,
      rest = removeRow(tables, sheet, index)
    edit(() => rest)
    setOpened('')
    setUndo({ text: s.data.removed(name, size(tables) - size(rest) - 1), tables })
  }

  const bare = (row: Row) => row['status'] === 'implemented' && !tables.evidence.some((r) => r['control'] === row['id'])
  const prove = (row: Row) =>
    add('evidence', { control: row['id'] ?? '', assets: row['scope'] || 'all', result: 'pass' })

  const item = (
    sheet: SheetKey,
    index: number,
    more: { skip?: string; removable?: boolean } = {},
    children?: ReactNode,
  ) => (
    <Item
      key={tables[sheet][index]?.['id'] || index}
      sheet={sheet}
      index={index}
      opened={opened === `${sheet}:${index}`}
      onOpen={(on) => setOpened(on ? `${sheet}:${index}` : '')}
      onRemove={more.removable === false ? undefined : () => remove(sheet, index)}
      {...(more.skip ? { skip: more.skip } : {})}
    >
      {children}
    </Item>
  )
  const addButton = (sheet: Exclude<SheetKey, 'org'>) => (
    <button type="button" className="button" onClick={() => add(sheet)}>
      {s.data.add[sheet]}
    </button>
  )
  /** What a table is missing as a whole, such as a target. */
  const whole = (sheet: SheetKey) =>
    troubles
      .filter((x) => x.sheet === sheet && x.row === null && tables[sheet].length > 0)
      .map((x) => (
        <p key={x.code} className="notice">
          {x.text[lang]}
        </p>
      ))
  const list = (sheet: Exclude<SheetKey, 'org' | 'controls'>) => (
    <>
      {whole(sheet)}
      {tables[sheet].length ? (
        <ul className="records">{tables[sheet].map((_, i) => item(sheet, i))}</ul>
      ) : (
        <p>{s.data.empty[sheet]}</p>
      )}
      {addButton(sheet)}
    </>
  )
  /** A control with its status in reach, because that is what most people come to change. */
  const control = (index: number) => {
    const row = tables.controls[index]!,
      id = row['id'] ?? '',
      label = SHEETS.controls.columns.find((c) => c.key === 'status')!.label[lang]
    return item(
      'controls',
      index,
      { skip: 'status', removable: isCustom(id) },
      <div className="record-status">
        <select
          id={cellId('controls', index, 'status')}
          aria-label={`${label}: ${id}`}
          value={row['status'] ?? ''}
          onChange={(e) => form.set('controls', index, { status: e.target.value })}
        >
          {!Object.hasOwn(WORDS.status, row['status'] ?? '') && (
            <option value={row['status'] ?? ''}>{row['status'] || s.data.choose}</option>
          )}
          {Object.entries(WORDS.status).map(([code, word]) => (
            <option key={code} value={code}>
              {word[lang]}
            </option>
          ))}
        </select>
        {bare(row) && (
          <button type="button" className="link" onClick={() => prove(row)}>
            {s.data.proof}
          </button>
        )}
      </div>,
    )
  }

  const sheet = SHEETS[tab],
    unproven = groups.used.map((i) => tables.controls[i]!).filter(bare)
  return (
    <FormContext value={form}>
      <nav className="tabs steps" aria-label={s.data.steps}>
        {steps.map((x, i) => (
          <a
            key={x.tab}
            href={pageLink('company', 'data', x.tab)}
            aria-current={x.tab === tab ? 'step' : undefined}
            title={x.left ? s.data.left(x.left) : undefined}
          >
            <span className="step-number">{i + 1}</span>
            {SHEETS[x.tab].title[lang]}
            {x.left > 0 && <span className="step-left">{x.left}</span>}
          </a>
        ))}
      </nav>
      <header className="lead">
        <p className="small">{s.data.step(step + 1, steps.length)}</p>
        <h1>{sheet.title[lang]}</h1>
        <p>{sheet.about[lang]}</p>
      </header>

      <div className="step">
        {tab === 'org' ? (
          <>
            <section className="records only">
              <RecordForm sheet="org" index={0} />
            </section>
            <section>
              <h2>{SHEETS.entries.title[lang]}</h2>
              <p>{SHEETS.entries.about[lang]}</p>
              {list('entries')}
            </section>
          </>
        ) : tab === 'controls' ? (
          <>
            {whole('controls')}
            <section>
              <h2>{s.data.usedTitle}</h2>
              <p>{groups.used.length ? s.data.usedAbout : s.data.empty.connections}</p>
              {groups.used.length > 0 && <ul className="records">{groups.used.map(control)}</ul>}
              {addButton('controls')}
            </section>
            {groups.rest.length > 0 && (
              <section>
                <h2>{s.data.restTitle}</h2>
                <p>{s.data.restAbout}</p>
                <div className="themes">
                  {groups.rest.map((x) => (
                    <details
                      key={x.theme}
                      open={theme === x.theme}
                      onToggle={(e) => {
                        const on = e.currentTarget.open
                        setTheme((now) => (on ? x.theme : now === x.theme ? 0 : now))
                      }}
                    >
                      <summary>
                        {s.data.themes[x.theme]} ({x.rows.length})
                      </summary>
                      {theme === x.theme && <ul className="records">{x.rows.map(control)}</ul>}
                    </details>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <section>{list(tab)}</section>
        )}
        {tab === 'evidence' && unproven.length > 0 && (
          <section>
            <h2>{s.data.bareTitle}</h2>
            <p>{s.data.bareAbout}</p>
            <div className="buttons">
              {unproven.map((row) => (
                <button key={row['id']} type="button" className="button" onClick={() => prove(row)}>
                  {row['id']} {nameOf(tables, row['id']!, lang)}
                </button>
              ))}
            </div>
          </section>
        )}
        {undo && (
          <p className="notice undo" role="status">
            {undo.text}
            <button
              type="button"
              className="link"
              onClick={() => {
                edit(() => undo.tables)
                setUndo(null)
              }}
            >
              {s.data.undo}
            </button>
          </p>
        )}
        <div className="step-ends">
          {step > 0 && (
            <a className="button" href={pageLink('company', 'data', steps[step - 1]!.tab)}>
              {s.data.previous}
            </a>
          )}
          {step < steps.length - 1 ? (
            <a className="button main" href={pageLink('company', 'data', steps[step + 1]!.tab)}>
              {s.data.next}: {SHEETS[steps[step + 1]!.tab].title[lang]}
            </a>
          ) : (
            <a className="button main" href={pageLink('company')}>
              {s.data.show}
            </a>
          )}
        </div>
        <section className="keep">
          <p>{company.saved ? s.data.saved : s.data.keep}</p>
          <SaveMenu />
        </section>
      </div>
    </FormContext>
  )
}

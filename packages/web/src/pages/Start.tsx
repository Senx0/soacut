import { useEffect, useState } from 'react'
import { emptyTables, READY_KEYS, readyTables, readyWords, say, type ReadyKey } from '@soacut/core'
import { plainReport } from '../logic.ts'
import { Attach } from '../parts/Attach.tsx'
import { SaveMenu } from '../parts/Actions.tsx'
import { FORMATS, type Format } from '../pick.ts'
import { pageLink } from '../route.ts'
import { prepare, saveReport, saveTables } from '../saving.ts'
import { tablesIn, useApp } from '../store.tsx'
import '../data.css'

type Kind = ReadyKey | 'blank' | 'sample'

/** The ways to give SOACUT a company: fill it in here, attach files, or take a template first. */
export default function Start() {
  const { state, s, edit, close, save } = useApp(),
    { lang, company, example, folder } = state
  const [kind, setKind] = useState<Kind>(READY_KEYS[0]!),
    [template, setTemplate] = useState<Kind>('blank'),
    [format, setFormat] = useState<Format>('xlsx'),
    [again, setAgain] = useState(false)
  useEffect(prepare, [])

  const sample = example?.loaded.model,
    ready: Kind[] = sample ? [...READY_KEYS, 'sample'] : READY_KEYS
  const words = (x: Kind) =>
    x === 'blank' || x === 'sample'
      ? { title: s.company.kinds[x], about: s.company.kinds[`${x}About`] }
      : { title: say(readyWords(x).title, lang), about: say(readyWords(x).about, lang) }
  const tables = (x: Kind) =>
    x === 'blank' ? emptyTables(lang) : x === 'sample' ? tablesIn(example!) : readyTables(x, lang)

  // What was written here and never saved is not lost to one press.
  const guarded = company?.source === 'made' && !company.saved && !again,
    name =
      company && (company.loaded.model ? say(company.loaded.model.org.name, lang) : tablesIn(company).org[0]?.['name'])
  return (
    <>
      <header className="lead">
        <h1>{s.company.title}</h1>
        <p>{s.company.intro}</p>
      </header>
      {company && (
        <section className="notice current">
          <p>
            <b>{s.company.current(name || s.data.unnamed)}</b>
          </p>
          {guarded && <p>{s.company.replaces}</p>}
          <div className="buttons">
            <a className="button main" href={pageLink('company')}>
              {s.company.back}
            </a>
            {guarded && <SaveMenu />}
            {folder && company.source !== 'folder' && (
              <button type="button" className="button" onClick={close}>
                {s.company.folder}
              </button>
            )}
            {guarded && (
              <button type="button" className="button" onClick={() => setAgain(true)}>
                {s.company.replace}
              </button>
            )}
          </div>
        </section>
      )}
      {!guarded && (
        <div className="choices">
          <section className="choice" data-first>
            <h2>{s.company.make}</h2>
            <p>{s.company.makeAbout}</p>
            <fieldset className="chips">
              <legend>{s.company.kind}</legend>
              {[...ready, 'blank' as const].map((x) => (
                <label key={x}>
                  <input type="radio" name="kind" checked={kind === x} onChange={() => setKind(x)} />
                  <span>{words(x).title}</span>
                </label>
              ))}
            </fieldset>
            <p className="small">{words(kind).about}</p>
            <button
              type="button"
              className="button main big"
              onClick={() => {
                edit(() => tables(kind))
                location.hash = pageLink('company', 'data', 'org')
              }}
            >
              {s.company.begin}
            </button>
          </section>

          <section className="choice" data-first>
            <h2>{s.company.attach}</h2>
            <p>{s.company.attachAbout}</p>
            <Attach />
            <p className="small">{s.open.privacy}</p>
          </section>

          <section className="choice">
            <h2>{s.company.template}</h2>
            <p>{s.company.templateAbout}</p>
            <label className="field">
              <span>{s.company.which}</span>
              <select value={template} onChange={(e) => setTemplate(e.target.value as Kind)}>
                {(['blank', ...ready] as const).map((x) => (
                  <option key={x} value={x}>
                    {words(x).title}
                  </option>
                ))}
              </select>
            </label>
            <p className="small">{words(template).about}</p>
            <fieldset className="segments">
              <legend>{s.company.format}</legend>
              {FORMATS.map((x) => (
                <label key={x}>
                  <input type="radio" name="format" checked={format === x} onChange={() => setFormat(x)} />
                  <span>{s.actions.formats[x]}</span>
                </label>
              ))}
            </fieldset>
            <button
              type="button"
              className="button"
              onClick={() => save(saveTables(tables(template), format, `soacut-${template}`, lang, s))}
            >
              {s.company.download}
            </button>
          </section>

          <section className="choice">
            <h2>{s.company.report}</h2>
            <p>{s.company.reportAbout}</p>
            {sample && (
              <button
                type="button"
                className="button"
                onClick={() => save(saveReport(plainReport(sample, lang), 'soacut-report-example', lang))}
              >
                {s.company.reportExample}
              </button>
            )}
          </section>
        </div>
      )}
    </>
  )
}

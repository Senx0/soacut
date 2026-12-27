import { useEffect } from 'react'
import { analyze, markdownReport } from '@soacut/core'
import { download, FORMATS } from '../pick.ts'
import { prepare, saveReport, saveTables } from '../saving.ts'
import { tablesIn, useApp, useSite } from '../store.tsx'
import { Menu } from './ui.tsx'

/** The report of the result on screen, with a note in front when something is on trial. */
export function ReportMenu() {
  const { d, s, state, save } = useSite(),
    { lang, trial } = state
  useEffect(prepare, [])
  const text = () => {
    const report = markdownReport(d.trialModel, analyze(d.trialModel, d.applied), lang)
    return trial.exceptions.length + trial.fixes.length
      ? `> ${s.trial.on(trial.exceptions.length, trial.fixes.length)}\n\n${report}`
      : report
  }
  const name = `soacut-report-${d.at}`
  return (
    <Menu label={s.actions.report} look="button main menu-open">
      {(close) => {
        const item = (label: string, act: () => void) => (
          <button
            type="button"
            onClick={() => {
              close()
              act()
            }}
          >
            {label}
          </button>
        )
        return (
          <>
            {item(s.actions.reportWord, () => save(saveReport(text(), name, lang)))}
            {/* After the menu has closed, so it is not on the paper. */}
            {item(s.actions.reportPdf, () => setTimeout(print))}
            {item(s.actions.reportText, () => download(`${name}.md`, text(), 'text/markdown'))}
          </>
        )
      }}
    </Menu>
  )
}

/** The visitor's own company as a file, in the format they like. */
export function SaveMenu({ main }: { main?: boolean }) {
  const { state, dispatch, s, save } = useApp(),
    { company, lang } = state
  useEffect(prepare, [])
  if (!company) return null
  return (
    <Menu label={s.actions.save} look={`button menu-open${main ? ' main' : ''}`}>
      {(close) =>
        FORMATS.map((format) => (
          <button
            key={format}
            type="button"
            onClick={() => {
              close()
              save(
                saveTables(tablesIn(company), format, 'soacut-company', lang, s).then(() =>
                  dispatch({ type: 'saved' }),
                ),
              )
            }}
          >
            {s.actions.formats[format]}
          </button>
        ))
      }
    </Menu>
  )
}

import { addDays, evaluateGuard, guardKind } from './engine.ts'
import { SHEETS, type SheetKey } from './sheets.ts'
import { nextId, type Row, type Tables } from './tables.ts'
import { openExceptionOn } from './trial.ts'
import type { Control, Fix, Model } from './types.ts'

/** One record to change in the files, or a new one to add. */
export interface Edit {
  sheet: SheetKey
  /** null is a new record. */
  id: string | null
  /** What to write in its cells, the way the tables hold it. An empty cell is one that only the user can fill in. */
  cells: Row
}

const list = (cell: string | string[]): string => (cell === 'all' ? cell : (cell as string[]).join(', '))

/**
 * What to write down once these changes have really been made, so that the records say so too. It goes through the same
 * five questions as the engine: applied, covering this asset, no open exception, a test that passed, and a fast response.
 */
export function editsFor(model: Model, fixes: Fix[], at: string): Edit[] {
  const edits: Edit[] = [],
    after = structuredClone(model)
  const put = (sheet: SheetKey, id: string, cells: Row) => {
    const known = edits.find((x) => x.sheet === sheet && x.id === id)
    if (known) Object.assign(known.cells, cells)
    else edits.push({ sheet, id, cells })
  }
  for (const { control: id, asset, connection } of fixes) {
    if (connection) put('connections', connection, { guarded_by: '' })
    const control = after.controls.find((c) => c.id === id)
    if (!control || !asset) continue

    if (control.status !== 'implemented') {
      put('controls', control.id, {
        status: 'implemented',
        ...(control.status === 'not_applicable' ? { why: '' } : {}), // it says why it does not apply
      })
      control.status = 'implemented'
    }
    if (control.scope !== 'all' && !control.scope.includes(asset)) {
      control.scope = [...control.scope, asset]
      put('controls', control.id, { scope: list(control.scope) })
    }
    const exception = openExceptionOn(after, control.id, asset, at)
    if (exception) {
      exception.closed_on = at
      put('exceptions', exception.id, { closed_on: at })
    }
    if (evaluateGuard(after, control.id, asset, at).level !== 'holds') prove(control, asset)
  }

  /** A new piece of evidence, or this asset on the one that was just added for the same control. */
  function prove(control: Control, asset: string): void {
    const timed = guardKind(control) === 'detect' || control.response_target_minutes !== undefined
    if (timed && control.response_target_minutes === undefined) {
      put('controls', control.id, { response_target_minutes: '' })
      control.response_target_minutes = 0
    }
    // A test counts only after the one that failed, so on the day of that one it has to wait for the next.
    const holds = (day: string) => evaluateGuard(after, control.id, asset, day).level === 'holds'
    const add = (day: string) =>
      after.evidence.push({
        id: 'EV-0',
        control: control.id,
        assets: [asset],
        type: '',
        location: '',
        collected_on: day,
        valid_until: addDays(day, 365),
        result: 'pass',
        ...(timed ? { measured_response_minutes: control.response_target_minutes! } : {}),
      })
    let day = at
    add(day)
    if (!holds(day)) {
      after.evidence.pop()
      add((day = addDays(at, 1)))
    }
    const same = edits.find(
      (x) => x.sheet === 'evidence' && x.cells['control'] === control.id && x.cells['collected_on'] === day,
    )
    if (same) same.cells['assets'] += `, ${asset}`
    else
      edits.push({
        sheet: 'evidence',
        id: null,
        cells: {
          control: control.id,
          assets: asset,
          type: '',
          result: 'pass',
          collected_on: day,
          valid_until: addDays(day, 365),
          location: '',
          ...(timed ? { measured_response_minutes: '' } : {}),
        },
      })
  }
  return edits
}

/** The tables with these edits written in. */
export function writeEdits(tables: Tables, edits: Edit[]): Tables {
  return edits.reduce<Tables>(
    (now, { sheet, id, cells }) => ({
      ...now,
      [sheet]: id
        ? now[sheet].map((row) => (row['id'] === id ? { ...row, ...cells } : row))
        : [...now[sheet], { id: nextId(now, sheet), ...cells }],
    }),
    tables,
  )
}

/** The same edit as the lines of a YAML file. */
export const editYaml = ({ sheet, cells }: Edit): string[] =>
  SHEETS[sheet].columns
    .filter(({ key }) => cells[key] !== undefined)
    .map(({ key, kind }) => {
      const cell = cells[key]!,
        several = kind === 'assets' || kind === 'controls' || (kind === 'scope' && cell !== 'all')
      return `${key}:${cell && (several ? ` [${cell}]` : ` ${cell}`)}`
    })

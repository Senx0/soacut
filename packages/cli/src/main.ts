import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import {
  addDays,
  analyze,
  diff,
  emptyTables,
  evaluateGuard,
  FILES,
  forecast,
  markdownReport,
  messages,
  newlyExposed,
  STATUS_RANK,
  today,
  withTrialException,
  type Lang,
  type Model,
  type Trial,
} from '@soacut/core'
import { save } from '@soacut/core/formats'
import { createFolder, holdsIsms, shown, Stop } from './folder.ts'
import { home } from './home/home.ts'
import { interactive, Terminal } from './home/terminal.ts'
import { texts } from './home/texts.ts'
import { realWorld } from './home/world.ts'
import {
  plain,
  renderChanges,
  renderCheck,
  renderExplain,
  renderForecast,
  renderGithub,
  renderProblems,
  spot,
} from './render.ts'
import { serve } from './serve.ts'
import { filesFor, isFolder, readSource, statOf, type Read } from './source.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const HELP = `soacut: finds the attack paths your own ISMS records leave open

Run soacut alone to open the menu, or use a command:
  soacut <command> [file or folder] [options]

A company is an Excel, Word, CSV, JSON, YAML, or ZIP file, or the folder it is in.

  check       Show every target, its path, and the fewest changes that cut it
  validate    Check the files only
  explain     Why one control counts or not:  soacut explain A.8.2@customers-db
  try         See the effect before you decide:
                soacut try --exception A.8.16@backups
                soacut try --exception A.8.5@vpn-staff:A.8.16   (with a substitute)
                soacut try --fix A.8.5@vpn-contractors
  forecast    What changes as evidence and exceptions run out
  diff        Compare two companies, or one before and after:  soacut diff before after
  init        Create a file or a folder to fill in:  soacut init company.xlsx
  ui          Open the website on your own files, on this computer only

Options
  --at DATE              Analyse as of a date (default: as_of in org.yaml, else today)
  --from ID              Start from this entry point or asset (repeatable)
  --format FORMAT        check: text, json, md, github.  diff: text, github
  --fail-on LEVEL        check: open (default), unproven, never
  --days N               forecast: how far ahead (default 180)
  --all                  forecast: also list dates that change nothing
  --lang en|ar           Output language (default en)
  -o, --output FILE      Write to a file
  --port N, --no-open    ui: port (default 4173), and do not open the browser

Exit code: 0 fine, 1 a target reached the --fail-on level or got worse, 2 bad files or usage`

const COMMANDS = ['check', 'validate', 'explain', 'try', 'forecast', 'diff', 'init', 'ui']

/** What stopped a company from being read, in words. */
function refusal(read: Extract<Read, { ok: false }>, lang: Lang): string {
  const x = texts(lang)
  if (read.reason === 'problems') return renderProblems(read.base, read.problems, lang)
  const path = shown(read.path)
  if (read.reason === 'several')
    return [x.command.several(path), ...read.choices.map((files) => `  ${files.map(shown).join('  ')}`)].join('\n')
  return read.reason === 'missing' && !/\.\w+$/.test(path) ? x.command.noFolder(path) : x.cannot[read.reason](path)
}
function open(source: string[], lang: Lang): Extract<Read, { ok: true }> {
  const read = readSource(
    source.map((x) => resolve(x)),
    lang,
  )
  if (!read.ok) throw new Stop(refusal(read, lang))
  // Someone who named a folder should see which files in it were taken.
  if (isFolder(source[0]!) && !holdsIsms(source[0]!)) console.error(texts(lang).command.from(read.from.map(shown)))
  return read
}
export async function main(argv: string[]): Promise<number> {
  const {
    values: v,
    positionals,
    tokens,
  } = parseArgs({
    args: argv,
    allowPositionals: true,
    tokens: true,
    options: {
      at: { type: 'string' },
      from: { type: 'string', multiple: true },
      format: { type: 'string', default: 'text' },
      'fail-on': { type: 'string', default: 'open' },
      days: { type: 'string', default: '180' },
      all: { type: 'boolean', default: false },
      lang: { type: 'string' },
      output: { type: 'string', short: 'o' },
      exception: { type: 'string', multiple: true, default: [] },
      fix: { type: 'string', multiple: true, default: [] },
      port: { type: 'string', default: '4173' },
      'no-open': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', default: false },
    },
  })
  const [command, ...rest] = positionals
  if (v.version) {
    console.log('1.0.0')
    return 0
  }
  const oneOf = <T extends string>(name: string, value: string, allowed: readonly T[]): T => {
    if (!allowed.includes(value as T)) throw new Stop(`--${name} must be one of: ${allowed.join(', ')}`)
    return value as T
  }
  const lang = oneOf('lang', v.lang ?? 'en', ['en', 'ar'])
  // A file or a folder in place of a command opens the menu on it, which is also what dropping one on the tool does.
  const given = command && !COMMANDS.includes(command) && statOf(command) ? positionals.map((x) => resolve(x)) : null
  if (
    (!command || given) &&
    !v.help &&
    interactive() &&
    tokens.every((t) => t.kind === 'positional' || (t.kind === 'option' && t.name === 'lang'))
  ) {
    const window = new Terminal()
    try {
      await home(window, realWorld(join(HERE, 'web'), v.lang ? lang : undefined), given ?? undefined)
    } finally {
      window.close()
    }
    return 0
  }
  if (v.help || !command) {
    console.log(HELP)
    return v.help ? 0 : 2
  }
  if (
    v.at !== undefined &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(v.at) || Number.isNaN(Date.parse(v.at)) || addDays(v.at, 0) !== v.at)
  )
    throw new Stop('--at must be a real date as YYYY-MM-DD')
  if (v.output) plain()
  /** Writes something new. A place that cannot be written to is the user's to change, not a mistake in the tool. */
  const writing = (path: string, write: () => void) => {
    try {
      write()
    } catch (e) {
      throw e instanceof Stop ? e : new Stop(`Could not write ${path}: ${(e as Error).message}`)
    }
  }
  const emit = (text: string) => {
    if (v.output) {
      const file = v.output
      writing(file, () => {
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, text + '\n')
      })
    } else if (text) console.log(text)
  }
  const sourceFrom = (args: string[]) => (args.length ? args : [existsSync('org.yaml') ? '.' : 'isms'])
  const dateOf = (m: Model) => v.at ?? m.org.as_of ?? today()
  const startOf = (m: Model) => {
    for (const id of v.from ?? [])
      if (![...m.org.entry_points, ...m.assets].some((n) => n.id === id))
        throw new Stop(`--from: "${id}" is not an entry point or an asset`)
    return v.from ? { entries: v.from } : {}
  }
  const pair = (text: string, { model: m, tables }: { model: Model; tables: boolean }): Trial => {
    const [main, subs] = text.split(':'),
      [control, asset] = (main ?? '').split('@')
    if (!control || !asset) throw new Stop(`Write it as CONTROL@ASSET, for example A.8.5@${m.assets[0]!.id}`)
    for (const c of [control, ...(subs?.split(',') ?? [])])
      if (!m.controls.some((x) => x.id === c))
        throw new Stop(`Control "${c}" is not in ${tables ? 'the Controls table' : 'controls.yaml'}`)
    if (!m.assets.some((x) => x.id === asset))
      throw new Stop(
        tables
          ? `Asset "${asset}" is not in the Assets table. Use an id: ${m.assets.map((x) => x.id).join(', ')}`
          : `Asset "${asset}" is not in assets.yaml`,
      )
    return { control, asset, ...(subs ? { compensating: subs.split(',') } : {}) }
  }

  switch (given ? 'check' : command) {
    case 'check': {
      const format = oneOf('format', v.format!, ['text', 'json', 'md', 'github']),
        failOn = oneOf('fail-on', v['fail-on']!, ['open', 'unproven', 'never'])
      const r = open(given ?? sourceFrom(rest), lang),
        a = analyze(r.model, { at: dateOf(r.model), ...startOf(r.model) })
      if (r.warnings.length && format !== 'json') console.error(renderProblems(r.base, r.warnings, lang) + '\n')
      if (format === 'github') {
        emit(renderGithub(r.model, a, r.where, r.base, lang))
        if (process.env.GITHUB_STEP_SUMMARY)
          appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdownReport(r.model, a, lang) + '\n')
      } else
        emit(
          format === 'json'
            ? JSON.stringify(
                { tool: 'soacut', version: '1.0.0', org: r.model.org.name, warnings: r.warnings, ...a },
                null,
                2,
              )
            : format === 'md'
              ? markdownReport(r.model, a, lang)
              : renderCheck(r.model, a, lang, r.tables),
        )
      const worst = Math.max(0, ...a.targets.map((t) => STATUS_RANK[t.status]))
      return failOn !== 'never' && worst >= STATUS_RANK[failOn] ? 1 : 0
    }
    case 'validate': {
      const r = readSource(
        sourceFrom(rest).map((x) => resolve(x)),
        lang,
      )
      if (!r.ok && r.reason !== 'problems') throw new Stop(refusal(r, lang))
      const problems = r.ok ? r.warnings : r.problems,
        errors = problems.filter((p) => p.severity === 'error').length
      if (problems.length) emit(renderProblems(r.base, problems, lang))
      console.log(`errors: ${errors}, warnings: ${problems.length - errors}`)
      return errors ? 2 : 0
    }
    case 'explain': {
      const r = open(sourceFrom(rest.slice(1)), lang),
        { control, asset } = pair(rest[0] ?? '', r),
        at = dateOf(r.model)
      const g = evaluateGuard(r.model, control, asset, at),
        p = r.where[g.refs[0] ?? control]
      emit(renderExplain(r.model, g, at, p ? spot(r.base, p, lang) : null, lang))
      return 0
    }
    case 'try': {
      if (!v.exception!.length && !v.fix!.length) throw new Stop('Add at least one --exception or --fix')
      const r = open(sourceFrom(rest), lang),
        at = dateOf(r.model),
        start = startOf(r.model)
      const trials = v.exception!.map((x) => pair(x, r)),
        fixes = new Set(
          v.fix!.map((x) => {
            const p = pair(x, r)
            return `${p.control}@${p.asset}`
          }),
        )
      const model = withTrialException(r.model, trials, at)
      if (model.exceptions.length - r.model.exceptions.length < trials.length)
        console.error('Note: at least one of these already has an open exception')
      const before = analyze(r.model, { at, plans: false, ...start }),
        after = analyze(model, { at, fixes, plans: false, ...start }),
        changes = diff(before, after),
        others = newlyExposed(model, before, after)
      const text = renderChanges(
        model,
        changes,
        after.targets.map((t) => t.asset),
        lang,
      )
      emit(others.length ? `${text}\n${messages(model, lang).exposed(others)}` : text)
      return changes.some((c) => c.kind === 'worse') ? 1 : 0
    }
    case 'forecast': {
      const days = Number(v.days),
        r = open(sourceFrom(rest), lang),
        at = dateOf(r.model)
      if (!Number.isInteger(days) || days < 1 || days > 1825)
        throw new Stop('--days must be a whole number from 1 to 1825')
      emit(renderForecast(r.model, forecast(r.model, at, days, startOf(r.model)), at, addDays(at, days), v.all!, lang))
      return 0
    }
    case 'diff': {
      if (rest.length !== 2) throw new Stop('Usage: soacut diff BEFORE AFTER')
      const format = oneOf('format', v.format!, ['text', 'github']),
        x = open([rest[0]!], lang),
        y = open([rest[1]!], lang),
        at = dateOf(y.model)
      const before = analyze(x.model, { at, plans: false, ...startOf(x.model) }),
        after = analyze(y.model, { at, ...startOf(y.model) }),
        changes = diff(before, after)
      const names: Model = {
        ...y.model,
        assets: [...y.model.assets, ...x.model.assets.filter((a) => !y.model.assets.some((b) => b.id === a.id))],
      }
      if (format === 'github') {
        emit(renderGithub(y.model, after, y.where, y.base, lang, changes))
        if (process.env.GITHUB_STEP_SUMMARY)
          appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdownReport(y.model, after, lang) + '\n')
      }
      if (format === 'text')
        emit(
          renderChanges(
            names,
            changes,
            after.targets.map((t) => t.asset),
            lang,
          ),
        )
      return changes.some((c) => c.kind === 'worse') ? 1 : 0
    }
    case 'init': {
      const target = rest[0] ?? 'isms',
        format = /\.(xlsx|docx)$/i.exec(target)?.[1]?.toLowerCase() as 'xlsx' | 'docx' | undefined
      if (format) {
        if (existsSync(target)) throw new Stop(`${target} is already there, nothing was written`)
        writing(target, () => {
          mkdirSync(dirname(target), { recursive: true })
          writeFileSync(target, save(emptyTables(lang), format, 'company', lang, 'terminal').bytes, { flag: 'wx' })
        })
        console.log(`Created ${target}. Fill it in, then run: soacut check ${target}`)
        return 0
      }
      writing(target, () => createFolder(target, lang))
      console.log(`Created ${target} with ${FILES.length} files. Fill them in, then run: soacut check ${target}`)
      return 0
    }
    case 'ui': {
      const source = sourceFrom(rest).map((x) => resolve(x)),
        port = Number(v.port)
      if (!v.port || !Number.isInteger(port) || port < 0 || port > 65535)
        throw new Stop('--port must be a whole number from 0 to 65535')
      open(source, lang)
      try {
        const { url } = await serve({
          root: join(HERE, 'web'),
          port,
          launch: !v['no-open'],
          own: { folder: source.map(shown).join(', '), files: () => filesFor(source, lang) },
        })
        console.log(`SOACUT is running on ${url}  (this computer only, Ctrl+C to stop)`)
      } catch (e) {
        const { code, message } = e as NodeJS.ErrnoException
        throw new Stop(code === 'EADDRINUSE' ? `Port ${port} is already in use. Pick another one with --port` : message)
      }
      return -1
    }
    default:
      throw new Stop(`Unknown command "${command}". Run soacut --help, or soacut alone for the menu`)
  }
}

try {
  const code = await main(process.argv.slice(2))
  if (code >= 0) process.exitCode = code
} catch (e) {
  const usage = e instanceof TypeError && 'code' in e && String(e.code).startsWith('ERR_PARSE_ARGS')
  if (!(e instanceof Stop) && !usage) throw e
  console.error(usage ? (e as Error).message.split('. ')[0] : (e as Error).message)
  process.exitCode = e instanceof Stop ? e.code : 2
}

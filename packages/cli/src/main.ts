import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import {
  addDays,
  analyze,
  diff,
  evaluateGuard,
  FILES,
  forecast,
  loadIsms,
  markdownReport,
  messages,
  newlyExposed,
  STATUS_RANK,
  today,
  withTrialException,
  type Lang,
  type LoadResult,
  type Model,
  type Trial,
} from '@soacut/core'
import { createFolder, readFolder, shown, Stop } from './folder.ts'
import { home } from './home/home.ts'
import { interactive, Terminal } from './home/terminal.ts'
import { realWorld } from './home/world.ts'
import {
  plain,
  renderChanges,
  renderCheck,
  renderExplain,
  renderForecast,
  renderGithub,
  renderProblems,
} from './render.ts'
import { serve } from './serve.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const HELP = `soacut: finds the attack paths your own ISMS records leave open

Run soacut alone to open the menu, or use a command:
  soacut <command> [folder] [options]

  check       Show every target, its path, and the fewest changes that cut it
  validate    Check the files only
  explain     Why one control counts or not:  soacut explain A.8.2@customers-db
  try         See the effect before you decide:
                soacut try --exception A.8.16@backups
                soacut try --exception A.8.5@vpn-staff:A.8.16   (with a substitute)
                soacut try --fix A.8.5@vpn-contractors
  forecast    What changes as evidence and exceptions run out
  diff        Compare two folders:  soacut diff before after
  init        Create a new ISMS folder to fill in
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

function open(folder: string, lang: Lang): LoadResult & { model: Model } {
  const r = loadIsms(readFolder(folder))
  if (!r.model) throw new Stop(renderProblems(shown(folder), r.problems, lang))
  return r as LoadResult & { model: Model }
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
  if (!command && !v.help && interactive() && tokens.every((t) => t.kind === 'option' && t.name === 'lang')) {
    const window = new Terminal()
    try {
      await home(window, realWorld(join(HERE, 'web'), v.lang ? lang : undefined))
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
  const emit = (text: string) => {
    if (v.output) {
      mkdirSync(dirname(v.output), { recursive: true })
      writeFileSync(v.output, text + '\n')
    } else if (text) console.log(text)
  }
  const folderFrom = (arg: string | undefined) => arg ?? (existsSync('org.yaml') ? '.' : 'isms')
  const dateOf = (m: Model) => v.at ?? m.org.as_of ?? today()
  const startOf = (m: Model) => {
    for (const id of v.from ?? [])
      if (![...m.org.entry_points, ...m.assets].some((n) => n.id === id))
        throw new Stop(`--from: "${id}" is not an entry point or an asset`)
    return v.from ? { entries: v.from } : {}
  }
  const pair = (text: string, m: Model): Trial => {
    const [main, subs] = text.split(':'),
      [control, asset] = (main ?? '').split('@')
    if (!control || !asset) throw new Stop(`Write it as CONTROL@ASSET, for example A.8.5@${m.assets[0]!.id}`)
    for (const c of [control, ...(subs?.split(',') ?? [])])
      if (!m.controls.some((x) => x.id === c)) throw new Stop(`Control "${c}" is not in controls.yaml`)
    if (!m.assets.some((x) => x.id === asset)) throw new Stop(`Asset "${asset}" is not in assets.yaml`)
    return { control, asset, ...(subs ? { compensating: subs.split(',') } : {}) }
  }

  switch (command) {
    case 'check': {
      const format = oneOf('format', v.format!, ['text', 'json', 'md', 'github']),
        failOn = oneOf('fail-on', v['fail-on']!, ['open', 'unproven', 'never'])
      const folder = folderFrom(rest[0]),
        r = open(folder, lang),
        a = analyze(r.model, { at: dateOf(r.model), ...startOf(r.model) })
      if (r.problems.length && format !== 'json') console.error(renderProblems(shown(folder), r.problems, lang) + '\n')
      if (format === 'github') {
        emit(renderGithub(r.model, a, r.where, shown(folder), lang))
        if (process.env.GITHUB_STEP_SUMMARY)
          appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdownReport(r.model, a, lang) + '\n')
      } else
        emit(
          format === 'json'
            ? JSON.stringify(
                { tool: 'soacut', version: '1.0.0', org: r.model.org.name, warnings: r.problems, ...a },
                null,
                2,
              )
            : format === 'md'
              ? markdownReport(r.model, a, lang)
              : renderCheck(r.model, a, lang),
        )
      const worst = Math.max(0, ...a.targets.map((t) => STATUS_RANK[t.status]))
      return failOn !== 'never' && worst >= STATUS_RANK[failOn] ? 1 : 0
    }
    case 'validate': {
      const folder = folderFrom(rest[0]),
        r = loadIsms(readFolder(folder)),
        errors = r.problems.filter((p) => p.severity === 'error').length
      if (r.problems.length) emit(renderProblems(shown(folder), r.problems, lang))
      console.log(`errors: ${errors}, warnings: ${r.problems.length - errors}`)
      return errors ? 2 : 0
    }
    case 'explain': {
      const folder = folderFrom(rest[1]),
        r = open(folder, lang),
        { control, asset } = pair(rest[0] ?? '', r.model),
        at = dateOf(r.model)
      const g = evaluateGuard(r.model, control, asset, at),
        p = r.where[g.refs[0] ?? control]
      emit(renderExplain(r.model, g, at, p ? `${shown(folder)}/${p.file}:${p.line}` : null, lang))
      return 0
    }
    case 'try': {
      if (!v.exception!.length && !v.fix!.length) throw new Stop('Add at least one --exception or --fix')
      const r = open(folderFrom(rest[0]), lang),
        at = dateOf(r.model),
        start = startOf(r.model)
      const trials = v.exception!.map((x) => pair(x, r.model)),
        fixes = new Set(
          v.fix!.map((x) => {
            const p = pair(x, r.model)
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
        r = open(folderFrom(rest[0]), lang),
        at = dateOf(r.model)
      if (!Number.isInteger(days) || days < 1 || days > 1825)
        throw new Stop('--days must be a whole number from 1 to 1825')
      emit(renderForecast(r.model, forecast(r.model, at, days, startOf(r.model)), at, addDays(at, days), v.all!, lang))
      return 0
    }
    case 'diff': {
      if (rest.length !== 2) throw new Stop('Usage: soacut diff BEFORE AFTER')
      const format = oneOf('format', v.format!, ['text', 'github']),
        x = open(rest[0]!, lang),
        y = open(rest[1]!, lang),
        at = dateOf(y.model)
      const before = analyze(x.model, { at, plans: false, ...startOf(x.model) }),
        after = analyze(y.model, { at, ...startOf(y.model) }),
        changes = diff(before, after)
      const names: Model = {
        ...y.model,
        assets: [...y.model.assets, ...x.model.assets.filter((a) => !y.model.assets.some((b) => b.id === a.id))],
      }
      if (format === 'github') {
        emit(renderGithub(y.model, after, y.where, shown(rest[1]!), lang, changes))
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
      const folder = rest[0] ?? 'isms'
      createFolder(folder, lang)
      console.log(`Created ${folder} with ${FILES.length} files. Fill them in, then run: soacut check ${folder}`)
      return 0
    }
    case 'ui': {
      const folder = folderFrom(rest[0]),
        port = Number(v.port)
      if (!v.port || !Number.isInteger(port) || port < 0 || port > 65535)
        throw new Stop('--port must be a whole number from 0 to 65535')
      open(folder, lang)
      try {
        const { url } = await serve({
          root: join(HERE, 'web'),
          port,
          launch: !v['no-open'],
          own: { folder: shown(folder), files: () => readFolder(folder) },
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

import { styleText } from 'node:util'
import {
  messages,
  say,
  type Analysis,
  type Fix,
  type FixPlan,
  type ForecastEvent,
  type GuardResult,
  type Lang,
  type Messages,
  type Model,
  type Problem,
  type Status,
  type TargetChange,
} from '@soacut/core'
import type { Written } from '@soacut/core/company'

const COLOR = { open: 'red', unproven: 'yellow', closed: 'green', fails: 'red', holds: 'green' } as const
/** Colours switch off by themselves when output goes to a file or another program, or when NO_COLOR is set. */
let colored = true
export const plain = () => {
  colored = false
}
/** One style at a time: given a list, Node 22.12 colours the text even when it goes to a file. */
const paint = (key: keyof typeof COLOR, text: string) =>
  colored ? styleText(COLOR[key], styleText('bold', text)) : text
const MARK = { fails: 'x', unproven: '?', holds: '+' } as const
const same = (a: FixPlan | null, b: FixPlan | null) =>
  JSON.stringify(a?.options.map((o) => o.fixes.map((f) => f.key))) ===
  JSON.stringify(b?.options.map((o) => o.fixes.map((f) => f.key)))
const count = (a: Analysis, s: Status) => a.targets.filter((t) => t.status === s).length

function planLines(plan: FixPlan | null, title: { one: string; many: string }, t: Messages): string[] {
  if (!plan) return []
  const { pick } = t,
    best = plan.options[0]!,
    more = plan.options.length - 1
  const lines =
    plan.size === 1
      ? [`  ${title.one}`, ...plan.options.map((o, i) => `    ${i + 1}. ${t.fix(o.fixes[0]!)}`)]
      : [
          `  ${title.many.replace('#', String(plan.size))}`,
          ...best.fixes.map((f, i) => `    ${i + 1}. ${t.fix(f)}`),
          ...(more
            ? [
                `    ${pick(`وتوجد ${more}${plan.truncated ? '+' : ''} تركيبات أخرى بالعدد نفسه`, `${more}${plan.truncated ? '+' : ''} other combinations of the same size`)}`,
              ]
            : []),
        ]
  return plan.exact
    ? lines
    : [
        ...lines,
        `    ${pick('حل تقريبي: الشبكة أكبر من البحث الكامل', 'Approximate: the network is too large for a full search')}`,
      ]
}

/** Where something is written: a file and its line, the way editors open them, or a file, a page of it, and a row. */
export function spot(base: string, { file, line, table }: Written, lang: Lang): string {
  if (table === undefined) return `${base ? `${base}/` : ''}${file}${line ? `:${line}` : ''}`
  const p = <T>(ar: T, en: T): T => (lang === 'ar' ? ar : en),
    own = file.slice(file.lastIndexOf('/') + 1).startsWith(`${table}.`), // a CSV file is one table, called like the file
    page = [file, own ? '' : table].filter(Boolean).join(p('، ', ', '))
  return line ? `${page}${p('، الصف ', ', row ')}${line}` : page
}

/** tables says that the company came in tables, so nobody there knows a file called connections.yaml. */
export function renderCheck(model: Model, a: Analysis, lang: Lang, tables = false): string {
  const t = messages(model, lang),
    { pick } = t,
    out: string[] = []
  const how = new Map(model.connections.map((c) => [c.id, say(c.how, lang)]))
  out.push(`${say(model.org.name, lang)}  ${pick('بتاريخ', 'as of')} ${a.at}`, '')
  out.push(
    pick(
      `الـSoA يقول:    ${a.soa.implemented} من ${a.soa.applicable} ضابط مطبّق (${a.soa.percent}%)`,
      `The SoA says    ${a.soa.implemented} of ${a.soa.applicable} applicable controls are implemented (${a.soa.percent}%)`,
    ),
  )
  out.push(
    pick(
      `الطرق تقول:     ${count(a, 'open')} مفتوح، ${count(a, 'unproven')} غير مثبت، ${count(a, 'closed')} مغلق`,
      `The paths say   ${count(a, 'open')} open, ${count(a, 'unproven')} unproven, ${count(a, 'closed')} closed`,
    ),
  )
  out.push(
    pick(
      `الحماية:        ${a.claims.total} ادعاء على الخريطة، ${a.claims.holds} يصمد، ${a.claims.unproven} غير مثبت، ${a.claims.fails} لا يصمد`,
      `On the map      ${a.claims.total} claims of protection: ${a.claims.holds} hold, ${a.claims.unproven} unproven, ${a.claims.fails} do not hold`,
    ),
    '',
  )
  for (const x of a.targets) {
    out.push(`${paint(x.status, t.status(x.status))}  ${t.node(x.asset)}`)
    if (x.isolated)
      out.push(
        `  ${pick(`لا يوجد طريق مسجل يوصل إليه من نقطة البداية. إذا كنت تتوقع غير هذا راجع ${tables ? 'جدول الوصلات' : 'connections.yaml'}`, `No recorded path leads here from the starting point. If that surprises you, check ${tables ? 'the Connections table' : 'connections.yaml'}`)}`,
      )
    else if (x.status === 'closed') {
      out.push(
        `  ${pick(`يحميه ${x.margin} على أضعف طريق:`, `Held by ${x.margin} control${x.margin === 1 ? '' : 's'} on its weakest path:`)}`,
      )
      for (const g of x.held_by)
        out.push(`    ${paint('holds', MARK.holds)} ${g.control} ${t.control(g.control)}: ${t.reason(g)}`)
    } else {
      out.push(`  ${t.node(x.path[0]!.from)}`)
      for (const s of x.path) {
        out.push(`   |  ${how.get(s.connection)} (${s.connection})`)
        if (!s.guards.length)
          out.push(`   |  ${paint('fails', MARK.fails)} ${pick('لا يوجد أي ضابط', 'no control at all')}`)
        for (const g of s.guards)
          out.push(`   |  ${paint(g.level, MARK[g.level])} ${g.control} ${t.control(g.control)}: ${t.reason(g)}`)
        out.push(`  ${t.node(s.to)}`)
      }
      const cut = {
        one: pick('أي واحد من هذه يقطعه:', 'Any one of these cuts it:'),
        many: pick('أقل حل: # تعديلات مع بعض', 'Smallest fix: # changes together'),
      }
      if (x.fix_open && !same(x.fix_open, x.fix_all)) {
        out.push(
          ...planLines(
            x.fix_open,
            {
              one: pick('لإلغاء المفتوح المؤكد، أي واحد من هذه:', 'To cut the confirmed path, any one of these:'),
              many: pick('لإلغاء المفتوح المؤكد: # تعديلات مع بعض', 'To cut the confirmed path: # changes together'),
            },
            t,
          ),
        )
        out.push(
          ...planLines(
            x.fix_all,
            {
              one: pick('لإغلاقه تماماً، أي واحد من هذه:', 'To close it fully, any one of these:'),
              many: pick('لإغلاقه تماماً: # تعديلات مع بعض', 'To close it fully: # changes together'),
            },
            t,
          ),
        )
      } else out.push(...planLines(x.fix_all, cut, t))
    }
    out.push('')
  }
  if (a.fix_all) {
    const best = a.fix_all.options[0]!
    out.push(
      pick(
        `أقل تعديلات تغلق كل الأهداف: ${a.fix_all.size}`,
        `Fewest changes that close every target: ${a.fix_all.size}`,
      ),
      ...best.fixes.map((f, i) => `  ${i + 1}. ${t.fix(f)}`),
      pick('  يُحسب التعديل بعد كتابته في الملفات مع دليله', '  A change counts once it is in the files, with evidence'),
      '',
    )
  }
  const claims = a.risks.filter((r) => r.claim !== 'supported')
  if (claims.length) {
    out.push(pick('سجل المخاطر', 'Risk register'))
    for (const r of claims) {
      const risk = model.risks.find((x) => x.id === r.risk)!
      out.push(`  ${r.risk} ${say(risk.title, lang)}: ${t.claim(r)}`)
    }
    out.push('')
  }
  if (a.notes.length) {
    out.push(pick('ملاحظات على السجلات', 'Record notes'))
    for (const n of a.notes) out.push(`  ${t.note(n)}`)
    out.push('')
  }
  return out.join('\n').trimEnd()
}

export function renderChanges(model: Model, changes: TargetChange[], all: string[], lang: Lang): string {
  const t = messages(model, lang),
    { pick } = t
  if (!changes.length) return pick('لا يتغير شيء في أي هدف', 'Nothing changes for any target')
  const color = { worse: 'open', weaker: 'unproven', better: 'closed' } as const
  const lines = changes.flatMap((c) => [
    `${paint(color[c.kind], t.kind(c.kind))}  ${t.node(c.asset)}: ${t.change(c)}`,
    ...(c.kind === 'better' ? [] : c.because.map((g) => `    ${g.control} ${t.control(g.control)}: ${t.reason(g)}`)),
  ])
  const still = all.filter((x) => !changes.some((c) => c.asset === x)).map(t.node)
  return [
    ...lines,
    ...(still.length ? [pick(`بدون تغيير: ${still.join('، ')}`, `No change: ${still.join(', ')}`)] : []),
  ].join('\n')
}

export function renderExplain(model: Model, g: GuardResult, at: string, place: string | null, lang: Lang): string {
  const t = messages(model, lang),
    { pick } = t
  const one = (x: GuardResult, pad: string): string[] => [
    `${pad}${x.control} ${t.control(x.control)} ${pick('على', 'on')} ${t.node(x.asset)}`,
    ...Object.entries(x.checks).map(
      ([q, a], i) => `${pad}  ${i + 1}. ${t.question(q as keyof GuardResult['checks'])} ${t.answer(a)}`,
    ),
    `${pad}  ${pick('النتيجة', 'Result')}: ${paint(x.level, t.level(x.level))}`,
    `${pad}  ${pick('السبب', 'Why')}: ${t.reason(x)}`,
    ...(x.via ?? []).flatMap((v) => [
      `${pad}  ${pick('الضابط البديل', 'Substitute control')}:`,
      ...one(v, `${pad}    `),
    ]),
  ]
  return [
    `${pick('بتاريخ', 'As of')} ${at}`,
    ...one(g, ''),
    ...(place ? [`  ${pick('السجل', 'Record')}: ${place}`] : []),
  ].join('\n')
}

export function renderForecast(
  model: Model,
  events: ForecastEvent[],
  from: string,
  to: string,
  all: boolean,
  lang: Lang,
): string {
  const t = messages(model, lang),
    { pick } = t,
    shown = events.filter((e) => all || e.changes.length),
    hidden = events.length - shown.length
  const lines = shown.flatMap((e) => {
    const why = e.causes.map(t.cause).join(pick('، ', ', '))
    return e.changes.length
      ? e.changes.map((c) => `${e.date}  ${t.node(c.asset)}: ${t.change(c)} (${why})`)
      : [`${e.date}  ${pick('بدون أثر على الأهداف', 'no effect on targets')} (${why})`]
  })
  return [
    `${say(model.org.name, lang)}  ${from} -> ${to}`,
    '',
    ...(lines.length ? lines : [pick('لا يتغير أي هدف في هذه المدة', 'No target changes in this period')]),
    ...(hidden
      ? [
          '',
          pick(
            `${hidden} تواريخ أخرى تغيّر سجلات بدون أثر على الأهداف. اعرضها بـ --all`,
            `${hidden} other dates change records but no target. List them with --all`,
          ),
        ]
      : []),
  ].join('\n')
}

export function renderProblems(base: string, problems: (Written & Problem)[], lang: Lang): string {
  return problems
    .map(
      (p) =>
        `${spot(base, p, lang)}  ${p.severity === 'error' ? paint('open', 'error') : paint('unproven', 'warning')}  ${p.code}  ${p.message[lang]}`,
    )
    .join('\n')
}

/** One annotation per exposed target, on the line that caused it. GitHub shows at most 10 errors and 10 warnings per step. */
export function renderGithub(
  model: Model,
  a: Analysis,
  where: Record<string, Written>,
  base: string,
  lang: Lang,
  changes?: TargetChange[],
): string {
  const t = messages(model, lang),
    { pick } = t
  const data = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'),
    prop = (s: string) => data(s).replace(/:/g, '%3A').replace(/,/g, '%2C')
  const written = (x: Fix | GuardResult): Written => where[x.refs[0] ?? x.control ?? (x as Fix).connection!]!
  return a.targets
    .filter((x) => x.status !== 'closed')
    .flatMap((x) => {
      const change = changes?.find((c) => c.asset === x.asset)
      if (changes && change?.kind !== 'worse') return []
      const first = x.fix_all!.options[0]!.fixes[0]!,
        at = written(change?.because[0] ?? first)
      const path = [t.node(x.path[0]!.from), ...x.path.map((s) => t.node(s.to))].join(pick(' ← ', ' > '))
      return [
        `::${x.status === 'open' ? 'error' : 'warning'} file=${prop(spot(base, { file: at.file, line: 0 }, lang))},line=${at.line},title=${prop(pick(`الطريق إلى ${t.node(x.asset)}: ${t.status(x.status)}`, `Path to ${t.node(x.asset)} is ${t.status(x.status)}`))}::${data(`${path}. ${pick('أول إصلاح', 'First fix')}: ${t.fix(first)}`)}`,
      ]
    })
    .join('\n')
}

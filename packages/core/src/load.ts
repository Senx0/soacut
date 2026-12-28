import { isMap, isScalar, isSeq, LineCounter, parseDocument, type Node, type YAMLMap } from 'yaml'
import { CATALOG, CATALOG_BY_ID } from './catalog.ts'
import { byId } from './engine.ts'
import type { Model } from './types.ts'

export interface Problem {
  severity: 'error' | 'warning'
  code: string
  file: string
  line: number
  message: { ar: string; en: string }
}
export interface Place {
  file: string
  line: number
}
export interface LoadResult {
  model: Model | null
  problems: Problem[]
  where: Record<string, Place>
}

export const FILES = ['org', 'assets', 'connections', 'controls', 'exceptions', 'evidence', 'risks'] as const
type FileKey = (typeof FILES)[number]

// ============ Shape of each file ============
// A field is a named kind or a list of allowed values. A trailing ? marks it optional.
type Kind =
  | 'id'
  | 'node'
  | 'control'
  | 'text'
  | 'string'
  | 'date'
  | 'minutes'
  | 'bool'
  | 'nodes'
  | 'controls'
  | 'scope'
  | 'score'
  | 'entries'
  | readonly string[]
export const SHAPE: Record<FileKey, Record<string, Kind>> = {
  org: { name: 'text', scope: 'text', 'as_of?': 'date', entry_points: 'entries' },
  assets: {
    id: 'node',
    name: 'text',
    type: ['network', 'server', 'database', 'application', 'endpoint', 'storage', 'service'],
    owner: 'string',
    classification: ['public', 'internal', 'confidential', 'restricted'],
    'crown_jewel?': 'bool',
    'notes?': 'text',
  },
  connections: { id: 'id', from: 'node', to: 'node', how: 'text', guarded_by: 'controls' },
  controls: {
    id: 'control',
    status: ['implemented', 'planned', 'not_applicable'],
    scope: 'scope',
    owner: 'string',
    why: 'text',
    'response_target_minutes?': 'minutes',
    'title?': 'text',
    'guard?': ['block', 'detect'],
  },
  exceptions: {
    id: 'id',
    control: 'control',
    assets: 'nodes',
    reason: 'text',
    approved_by: 'string',
    approved_on: 'date',
    expires_on: 'date',
    'closed_on?': 'date',
    'compensating?': 'controls',
  },
  evidence: {
    id: 'id',
    control: 'control',
    assets: 'scope',
    type: 'text',
    collected_on: 'date',
    valid_until: 'date',
    result: ['pass', 'fail'],
    location: 'string',
    'measured_response_minutes?': 'minutes',
  },
  risks: {
    id: 'id',
    title: 'text',
    asset: 'node',
    owner: 'string',
    inherent: 'score',
    treatment: ['modify', 'accept', 'avoid', 'share'],
    controls: 'controls',
    residual: 'score',
  },
}
const ID_FORMAT: Partial<Record<FileKey, RegExp>> = {
  connections: /^C-\d+$/,
  exceptions: /^EX-\d+$/,
  evidence: /^EV-\d+$/,
  risks: /^R-\d+$/,
}
const ID_HINT: Partial<Record<FileKey, string>> = {
  connections: 'C-01',
  exceptions: 'EX-01',
  evidence: 'EV-01',
  risks: 'R-01',
}
const NODE = /^[a-z0-9]+(-[a-z0-9]+)*$/,
  CONTROL = /^(A\.[5-8]\.\d{1,2}|X-[A-Z0-9-]+)$/

/** Years before this are of another calendar: 1448-07-19 is a day in the Hijri year 1448, and would count as long past. */
const FIRST_YEAR = 1900
const isDate = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number(v.slice(0, 4)) < FIRST_YEAR) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}
const isText = (v: unknown): boolean =>
  (typeof v === 'string' && v.trim() !== '') ||
  (typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.keys(v).sort().join() === 'ar,en' &&
    Object.values(v).every((x) => typeof x === 'string' && x.trim() !== ''))
/** Texts end up in terminals and tables. Each one is a single line, without codes that a terminal would obey. */
const tidy = (text: string): string => text.replace(/[\s\x00-\x1f\x7f-\x9f]+/g, ' ').trim()
const tidyText = (v: string | Record<string, string>) =>
  typeof v === 'string' ? tidy(v) : Object.fromEntries(Object.entries(v).map(([lang, text]) => [lang, tidy(text)]))
const listOf = (v: unknown, re: RegExp, min: number): boolean =>
  Array.isArray(v) &&
  v.length >= min &&
  v.every((x) => typeof x === 'string' && re.test(x)) &&
  new Set(v).size === v.length
const isScore = (v: unknown): boolean =>
  typeof v === 'object' &&
  v !== null &&
  Object.keys(v).sort().join() === 'impact,likelihood' &&
  Object.values(v).every((x) => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 5)

const CHECK: Record<Extract<Kind, string>, { ok: (v: unknown) => boolean; ar: string; en: string }> = {
  id: { ok: (v) => typeof v === 'string', ar: 'رقم سجل', en: 'a record id' },
  node: {
    ok: (v) => typeof v === 'string' && NODE.test(v),
    ar: 'معرّف بحروف إنجليزية صغيرة وأرقام وشرطات، مثل web-store',
    en: 'a lowercase id such as web-store',
  },
  control: {
    ok: (v) => typeof v === 'string' && CONTROL.test(v),
    ar: 'رقم ضابط مثل A.8.5 أو ضابط مخصص يبدأ بـ X-',
    en: 'a control id such as A.8.5, or a custom one starting with X-',
  },
  text: { ok: isText, ar: 'نص، أو نص بلغتين { ar, en }', en: 'text, or { ar, en }' },
  string: { ok: (v) => typeof v === 'string' && v.trim() !== '', ar: 'نص غير فارغ', en: 'non-empty text' },
  date: { ok: isDate, ar: 'تاريخ ميلادي صحيح بصيغة YYYY-MM-DD', en: 'a real date as YYYY-MM-DD' },
  minutes: {
    ok: (v) => Number.isInteger(v) && (v as number) > 0,
    ar: 'عدد دقائق صحيح أكبر من صفر',
    en: 'a whole number of minutes above zero',
  },
  bool: { ok: (v) => typeof v === 'boolean', ar: 'true أو false', en: 'true or false' },
  nodes: {
    ok: (v) => listOf(v, NODE, 1),
    ar: 'قائمة أصول بلا تكرار، فيها أصل واحد على الأقل',
    en: 'a list of at least one asset id, no repeats',
  },
  controls: {
    ok: (v) => listOf(v, CONTROL, 0),
    ar: 'قائمة أرقام ضوابط بلا تكرار، ويمكن أن تكون فارغة []',
    en: 'a list of control ids, no repeats, may be []',
  },
  scope: {
    ok: (v) => v === 'all' || listOf(v, NODE, 1),
    ar: 'الكلمة all أو قائمة أصول',
    en: 'the word all, or a list of asset ids',
  },
  score: {
    ok: isScore,
    ar: '{ likelihood, impact } وكل واحد من 1 إلى 5',
    en: '{ likelihood, impact }, each from 1 to 5',
  },
  entries: {
    ok: (v) => Array.isArray(v) && v.length > 0,
    ar: 'قائمة فيها نقطة دخول واحدة على الأقل',
    en: 'a list with at least one entry point',
  },
}
const ENTRY_SHAPE: Record<string, Kind> = { id: 'node', name: 'text', 'description?': 'text' }

// ============ Loading ============

export function loadIsms(files: Record<string, string>): LoadResult {
  const problems: Problem[] = [],
    where: Record<string, Place> = Object.create(null)
  const data = {} as Record<FileKey, any>,
    at = new Map<unknown, Place & { fields: Record<string, number> }>()
  const report = (severity: Problem['severity'], code: string, file: string, line: number, ar: string, en: string) =>
    problems.push({ severity, code, file, line, message: { ar: tidy(ar), en: tidy(en) } })
  const finish = (): LoadResult => {
    problems.sort(
      (a, b) =>
        (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1) ||
        FILES.indexOf(a.file.replace('.yaml', '') as FileKey) - FILES.indexOf(b.file.replace('.yaml', '') as FileKey) ||
        a.line - b.line,
    )
    return { model: problems.some((p) => p.severity === 'error') ? null : (data as Model), problems, where }
  }

  // 1. Syntax and fields
  for (const key of FILES) {
    const file = `${key}.yaml`,
      text = files[file]
    data[key] = key === 'org' ? {} : []
    if (text === undefined) {
      report(
        'error',
        'MISSING_FILE',
        file,
        1,
        `الملف ${file} غير موجود. إذا لم تكن لديك سجلات فاكتب فيه []`,
        `${file} is missing. If you have no records, put [] in it`,
      )
      continue
    }
    const lines = new LineCounter(),
      doc = parseDocument(text, { lineCounter: lines })
    const lineOf = (n: unknown) => lines.linePos((n as Node | undefined)?.range?.[0] ?? 0).line
    if (doc.errors.length) {
      for (const e of doc.errors)
        report(
          'error',
          'BAD_YAML',
          file,
          e.linePos?.[0].line ?? 1,
          `خطأ في كتابة YAML: ${e.message.split('\n')[0]}`,
          `YAML syntax error: ${e.message.split('\n')[0]}`,
        )
      continue
    }

    try {
      doc.toJS() // broken or runaway aliases only surface here
    } catch (e) {
      const why = (e as Error).message
      report('error', 'BAD_YAML', file, 1, `خطأ في كتابة YAML: ${why}`, `YAML syntax error: ${why}`)
      continue
    }

    const checkFields = (node: YAMLMap, shape: Record<string, Kind>): any => {
      const value = node.toJS(doc),
        fields: Record<string, number> = {}
      for (const pair of node.items) {
        const name = String(isScalar(pair.key) ? pair.key.value : pair.key),
          kind = Object.hasOwn(shape, name)
            ? shape[name]
            : Object.hasOwn(shape, `${name}?`)
              ? shape[`${name}?`]
              : undefined
        fields[name] = lineOf(pair.value ?? pair.key)
        if (kind === undefined) {
          report(
            'error',
            'UNKNOWN_FIELD',
            file,
            lineOf(pair.key),
            `الحقل "${name}" غير معروف`,
            `Unknown field "${name}"`,
          )
          continue
        }
        const list = typeof kind === 'string' ? null : kind,
          rule = list ? null : CHECK[kind as Extract<Kind, string>]
        const ok = list ? list.includes(value[name]) : rule!.ok(value[name])
        if (!ok)
          report(
            'error',
            'BAD_VALUE',
            file,
            fields[name]!,
            `قيمة "${name}" غير صحيحة. المطلوب: ${list ? list.join(' أو ') : rule!.ar}`,
            `Bad value for "${name}". Expected ${list ? list.join(' or ') : rule!.en}`,
          )
        else if (kind === 'text' || kind === 'string') value[name] = tidyText(value[name])
      }
      for (const name of Object.keys(shape))
        if (!name.endsWith('?') && !(name in value))
          report('error', 'MISSING_FIELD', file, lineOf(node), `الحقل "${name}" ناقص`, `Field "${name}" is missing`)
      at.set(value, { file, line: lineOf(node), fields })
      return value
    }
    const root = doc.contents
    if (key === 'org') {
      if (!isMap(root)) {
        report(
          'error',
          'BAD_SHAPE',
          file,
          1,
          'يجب أن يحتوي الملف على حقول، لا على قائمة',
          'This file must be a set of fields',
        )
        continue
      }
      data.org = checkFields(root, SHAPE.org)
      const entries = root.get('entry_points')
      data.org.entry_points = !isSeq(entries)
        ? []
        : entries.items.flatMap((n) => {
            if (isMap(n)) return [checkFields(n, ENTRY_SHAPE)]
            report(
              'error',
              'BAD_SHAPE',
              file,
              lineOf(n),
              'نقطة الدخول يجب أن تكون حقولاً: id و name',
              'An entry point must be a set of fields: id and name',
            )
            return []
          })
      continue
    }
    if (!isSeq(root)) {
      report(
        'error',
        'BAD_SHAPE',
        file,
        1,
        'يجب أن يكون الملف قائمة سجلات، أو [] إذا كان فارغاً',
        'This file must be a list of records, or []',
      )
      continue
    }
    data[key] = root.items.flatMap((n) => {
      if (isMap(n)) return [checkFields(n, SHAPE[key])]
      report(
        'error',
        'BAD_SHAPE',
        file,
        lineOf(n),
        'كل سجل يجب أن يكون مجموعة حقول',
        'Each record must be a set of fields',
      )
      return []
    })
  }
  if (problems.length) return finish()

  // 2. Duplicate ids and references
  const m = data as Model
  const place = (record: unknown, field?: string): [string, number] => {
    const p = at.get(record)!
    return [p.file, (field && p.fields[field]) || p.line]
  }
  const nodes = new Set<string>(),
    entryIds = new Set(m.org.entry_points.map((e) => e.id))
  const register = (record: { id: string }, ids: Set<string>) => {
    const [file, line] = place(record, 'id')
    if (ids.has(record.id))
      report('error', 'DUPLICATE_ID', file, line, `المعرّف "${record.id}" مكرر`, `Duplicate id "${record.id}"`)
    ids.add(record.id)
    where[record.id] ??= { file, line }
  }
  for (const n of [...m.org.entry_points, ...m.assets]) register(n, nodes)
  const controls = new Map(m.controls.map((c) => [c.id, c])),
    seen: Partial<Record<FileKey, Set<string>>> = {}
  for (const key of ['connections', 'controls', 'exceptions', 'evidence', 'risks'] as const)
    for (const r of m[key]) {
      register(r, (seen[key] ??= new Set()))
      if (ID_FORMAT[key] && !ID_FORMAT[key]!.test(r.id))
        report(
          'error',
          'BAD_VALUE',
          ...place(r, 'id'),
          `رقم السجل "${r.id}" غير صحيح. الصيغة مثل ${ID_HINT[key]}`,
          `Bad record id "${r.id}". Use a form like ${ID_HINT[key]}`,
        )
    }
  const needNode = (record: unknown, field: string, ids: 'all' | string[], entryAllowed = false) => {
    for (const id of ids === 'all' ? [] : ids)
      if (!nodes.has(id) || (!entryAllowed && entryIds.has(id)))
        report(
          'error',
          'UNKNOWN_REF',
          ...place(record, field),
          nodes.has(id) ? `"${id}" نقطة دخول، والمطلوب هنا أصل` : `الأصل "${id}" غير موجود في assets.yaml`,
          nodes.has(id) ? `"${id}" is an entry point, an asset is needed here` : `Asset "${id}" is not in assets.yaml`,
        )
  }
  const needControl = (record: unknown, field: string, ids: string[]) => {
    for (const id of ids)
      if (!controls.has(id))
        report(
          'error',
          'UNKNOWN_REF',
          ...place(record, field),
          `الضابط "${id}" غير موجود في controls.yaml`,
          `Control "${id}" is not in controls.yaml`,
        )
  }
  for (const c of m.connections) {
    needNode(c, 'from', [c.from], true)
    needNode(c, 'to', [c.to])
    needControl(c, 'guarded_by', c.guarded_by)
    if (c.from === c.to)
      report(
        'error',
        'BAD_VALUE',
        ...place(c, 'to'),
        'يجب أن تكون الوصلة بين طرفين مختلفين',
        'A connection needs two different ends',
      )
  }
  for (const c of m.controls) {
    needNode(c, 'scope', c.scope)
    const custom = c.id.startsWith('X-')
    if (!custom && !CATALOG_BY_ID.has(c.id))
      report(
        'error',
        'UNKNOWN_REF',
        ...place(c, 'id'),
        `"${c.id}" ليس من ضوابط الملحق A`,
        `"${c.id}" is not an Annex A control`,
      )
    if (custom && (!c.title || !c.guard))
      report(
        'error',
        'MISSING_FIELD',
        ...place(c),
        'الضابط المخصص يحتاج title و guard',
        'A custom control needs title and guard',
      )
    if (!custom && (c.title || c.guard))
      report(
        'error',
        'UNKNOWN_FIELD',
        ...place(c, c.title ? 'title' : 'guard'),
        'title و guard للضوابط المخصصة X- فقط',
        'title and guard are only for custom X- controls',
      )
  }
  for (const e of m.exceptions) {
    needControl(e, 'control', [e.control])
    needNode(e, 'assets', e.assets)
    needControl(e, 'compensating', e.compensating ?? [])
    if (e.expires_on < e.approved_on)
      report(
        'error',
        'BAD_DATES',
        ...place(e, 'expires_on'),
        'تاريخ الانتهاء قبل تاريخ الموافقة',
        'expires_on is before approved_on',
      )
    if (e.closed_on !== undefined && e.closed_on < e.approved_on)
      report(
        'error',
        'BAD_DATES',
        ...place(e, 'closed_on'),
        'تاريخ الإغلاق قبل تاريخ الموافقة',
        'closed_on is before approved_on',
      )
    if (e.compensating?.includes(e.control))
      report(
        'error',
        'BAD_VALUE',
        ...place(e, 'compensating'),
        'لا يمكن أن يعوّض الضابط نفسه',
        'A control cannot compensate for itself',
      )
  }
  for (const e of m.evidence) {
    needControl(e, 'control', [e.control])
    needNode(e, 'assets', e.assets)
    if (e.valid_until < e.collected_on)
      report(
        'error',
        'BAD_DATES',
        ...place(e, 'valid_until'),
        'تاريخ الصلاحية قبل تاريخ الجمع',
        'valid_until is before collected_on',
      )
  }
  for (const r of m.risks) {
    needNode(r, 'asset', [r.asset])
    needControl(r, 'controls', r.controls)
  }
  if (!m.assets.some((a) => a.crown_jewel))
    report(
      'error',
      'NO_TARGET',
      'assets.yaml',
      1,
      'حدد هدفاً واحداً على الأقل بكتابة crown_jewel: true',
      'Mark at least one asset with crown_jewel: true',
    )
  if (problems.length) return finish()

  // 3. Rules that would make the result wrong
  const kind = (id: string) => CATALOG_BY_ID.get(id)?.guard ?? controls.get(id)!.guard!
  const needTarget = (record: unknown, field: string, ids: string[]) => {
    for (const id of ids)
      if (
        kind(id) === 'detect' &&
        controls.get(id)!.status === 'implemented' &&
        controls.get(id)!.response_target_minutes === undefined
      )
        report(
          'error',
          'NO_RESPONSE_TARGET',
          ...place(record, field),
          `الضابط ${id} يكشف ولا يمنع، لذلك يلزمه response_target_minutes في controls.yaml`,
          `${id} detects rather than blocks, so it needs response_target_minutes in controls.yaml`,
        )
  }
  for (const c of m.connections) needTarget(c, 'guarded_by', c.guarded_by)
  m.exceptions.forEach((e, i) => {
    needTarget(e, 'compensating', e.compensating ?? [])
    for (const other of m.exceptions.slice(0, i))
      if (
        other.control === e.control &&
        other.assets.some((a) => e.assets.includes(a)) &&
        e.approved_on < (other.closed_on ?? '9999') &&
        other.approved_on < (e.closed_on ?? '9999')
      )
        report(
          'error',
          'OVERLAP',
          ...place(e),
          `${e.id} و ${other.id} مفتوحان في الوقت نفسه لنفس الضابط والأصل. ادمجهما أو أغلق الأقدم`,
          `${e.id} and ${other.id} are open at the same time for the same control and asset. Merge them or close the older one`,
        )
  })
  if (problems.length) return finish()

  // 4. Warnings that do not stop the analysis
  const reachable = new Set(m.connections.map((c) => c.to))
  for (const c of m.connections) {
    if (!c.guarded_by.length)
      report(
        'warning',
        'NO_GUARD',
        ...place(c, 'guarded_by'),
        `الوصلة ${c.id} بلا أي ضابط، فتُحسب مفتوحة`,
        `${c.id} has no guard, so it counts as open`,
      )
    for (const g of c.guarded_by)
      if (kind(g) === 'none')
        report(
          'warning',
          'NOT_A_BARRIER',
          ...place(c, 'guarded_by'),
          `الضابط ${g} تنظيمي ولا يوقف حركة مهاجم، فلا يُحسب حارساً على ${c.id}`,
          `${g} is an organisational control and cannot stop movement, so it does not count on ${c.id}`,
        )
  }
  for (const e of m.exceptions) {
    const s = controls.get(e.control)!.scope
    if (s !== 'all')
      for (const a of e.assets)
        if (!s.includes(a))
          report(
            'warning',
            'USELESS_EXCEPTION',
            ...place(e, 'assets'),
            `${e.id}: الضابط ${e.control} لا يغطي "${a}" أصلاً، فلا أثر للاستثناء`,
            `${e.id}: ${e.control} does not cover "${a}" anyway, so the exception has no effect`,
          )
  }
  for (const a of m.assets)
    if (a.crown_jewel && !reachable.has(a.id))
      report(
        'warning',
        'ISOLATED_TARGET',
        ...place(a),
        `الهدف "${a.id}" بلا أي وصلة داخلة. تأكد أن connections.yaml كامل قبل أن تعتبره مغلقاً`,
        `Target "${a.id}" has no incoming connection. Check that connections.yaml is complete before you trust "closed"`,
      )
  const missing = CATALOG.filter((c) => !controls.has(c.id))
    .map((c) => c.id)
    .sort(byId)
  if (missing.length)
    report(
      'warning',
      'SOA_INCOMPLETE',
      'controls.yaml',
      1,
      `الـSoA ينقصه ${missing.length} من ضوابط الملحق A: ${missing.slice(0, 8).join('، ')}${missing.length > 8 ? '، ...' : ''}`,
      `The SoA is missing ${missing.length} Annex A controls: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ', ...' : ''}`,
    )
  return finish()
}

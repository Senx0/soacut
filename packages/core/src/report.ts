import { messages, say } from './messages.ts'
import type { Analysis, Lang, Model, Status } from './types.ts'

/** The report as Markdown: `soacut check --format md`, the GitHub job summary, and the site's download button. */
export function markdownReport(model: Model, a: Analysis, lang: Lang): string {
  const t = messages(model, lang),
    { pick } = t,
    icon = { open: '🔴', unproven: '🟡', closed: '🟢' }
  const count = (s: Status) => a.targets.filter((x) => x.status === s).length,
    arrow = pick(' ← ', ' → ')
  const how = new Map(model.connections.map((c) => [c.id, say(c.how, lang)])),
    out: string[] = []
  out.push(`## SOACUT: ${say(model.org.name, lang)}`, '')
  out.push(
    pick(
      `بتاريخ ${a.at}. الـSoA يقول ${a.soa.percent}% مطبّق. الطرق تقول ${count('open')} مفتوح، ${count('unproven')} غير مثبت، ${count('closed')} مغلق.`,
      `As of ${a.at}. The SoA says ${a.soa.percent}% implemented. The paths say ${count('open')} open, ${count('unproven')} unproven, ${count('closed')} closed.`,
    ),
    '',
  )
  out.push(
    pick('| الحالة | الهدف | الطريق | أول إصلاح |', '| Status | Target | Path | First fix |'),
    '|---|---|---|---|',
  )
  for (const x of a.targets) {
    const path = x.isolated
      ? pick('لا يوجد طريق مسجل', 'no recorded path')
      : x.status === 'closed'
        ? pick(`الضوابط التي تحميه: ${x.margin}`, `controls holding it: ${x.margin}`)
        : [t.node(x.path[0]!.from), ...x.path.map((s) => t.node(s.to))].join(arrow)
    out.push(
      `| ${icon[x.status]} ${t.status(x.status)} | ${t.node(x.asset)} | ${path} | ${x.fix_all ? x.fix_all.options[0]!.fixes.map(t.fix).join('<br>') : ''} |`,
    )
  }
  if (a.fix_all)
    out.push(
      '',
      `**${pick('أقل تعديلات تغلق كل الأهداف', 'Fewest changes that close every target')}: ${a.fix_all.size}**`,
      '',
      ...a.fix_all.options[0]!.fixes.map((f, i) => `${i + 1}. ${t.fix(f)}`),
    )
  for (const x of a.targets.filter((y) => y.status !== 'closed')) {
    out.push('', `### ${t.node(x.asset)}: ${t.status(x.status)}`, '')
    x.path.forEach((s, i) => {
      out.push(`${i + 1}. **${t.node(s.from)}${arrow}${t.node(s.to)}**: ${how.get(s.connection)} (${s.connection})`)
      if (!s.guards.length) out.push(`   - ${pick('لا يوجد أي ضابط', 'no control at all')}`)
      for (const g of s.guards) out.push(`   - ${g.control} ${t.control(g.control)}: ${t.reason(g)}`)
    })
  }
  const risks = a.risks.filter((r) => r.claim !== 'supported')
  if (risks.length)
    out.push(
      '',
      `### ${pick('سجل المخاطر', 'Risk register')}`,
      '',
      ...risks.map((r) => `- ${r.risk} ${say(model.risks.find((x) => x.id === r.risk)!.title, lang)}: ${t.claim(r)}`),
    )
  if (a.notes.length)
    out.push('', `### ${pick('ملاحظات على السجلات', 'Record notes')}`, '', ...a.notes.map((n) => `- ${t.note(n)}`))
  out.push(
    '',
    pick(
      'حسب السجلات فقط. «مغلق» تعني أن السجلات لا تُظهر طريقاً، ولا تعني أن الشركة لا تُخترق.',
      'Going by the records only. "Closed" means the records show no path, not that the company cannot be breached.',
    ),
  )
  return out.join('\n')
}

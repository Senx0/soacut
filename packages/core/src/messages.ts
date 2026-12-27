import { CATALOG_BY_ID } from './catalog.ts'
import { counted } from './plural.ts'
import type { Answer, Fix, GuardResult, Lang, Level, Model, Note, Question, RiskResult, Status, Text } from './types.ts'
import type { Cause, Exposure, TargetChange, Trial } from './engine.ts'
import type { Verdict } from './trial.ts'

export const say = (x: Text, lang: Lang): string => (typeof x === 'string' ? x : x[lang])

/** Every sentence about a result comes from here, in Arabic and English, for the terminal and the site. */
export function messages(model: Model, lang: Lang) {
  const nodes = new Map([...model.org.entry_points, ...model.assets].map((x) => [x.id, say(x.name, lang)]))
  const custom = new Map(model.controls.map((c) => [c.id, c.title]))
  const pick = <T>(ar: T, en: T): T => (lang === 'ar' ? ar : en),
    n = counted(lang)
  const node = (id: string) => nodes.get(id) ?? id
  const control = (id: string) => CATALOG_BY_ID.get(id)?.[lang] ?? (custom.get(id) ? say(custom.get(id)!, lang) : id)
  const until = (ref: string | undefined) =>
    model.exceptions.find((e) => e.id === ref)?.expires_on ??
    model.evidence.find((e) => e.id === ref)?.valid_until ??
    ''

  const status = (s: Status | 'absent' | 'removed') =>
    ({
      open: pick('مفتوح', 'OPEN'),
      unproven: pick('غير مثبت', 'UNPROVEN'),
      closed: pick('مغلق', 'CLOSED'),
      absent: pick('غير موجود', 'ABSENT'),
      removed: pick('محذوف', 'REMOVED'),
    })[s]
  const level = (l: Level) =>
    ({ holds: pick('يصمد', 'holds'), unproven: pick('غير مثبت', 'unproven'), fails: pick('لا يصمد', 'does not hold') })[
      l
    ]
  const question = (q: Question) =>
    ({
      implemented: pick(
        'هل هو مطبّق في الـSoA، ويستطيع إيقاف مهاجم؟',
        'Is it implemented in the SoA, and able to stop an attacker?',
      ),
      coverage: pick('هل يغطي هذا الأصل؟', 'Does it cover this asset?'),
      exception: pick(
        'هل هو بلا استثناء مفتوح، أو له بديل قائم؟',
        'Is it free of open exceptions, or properly compensated?',
      ),
      evidence: pick('هل دليله ناجح وساري؟', 'Is its evidence passing and still valid?'),
      response: pick('هل الاستجابة الفعلية ضمن الهدف؟', 'Is the measured response within target?'),
    })[q]
  const answer = (a: Answer) =>
    ({
      yes: pick('نعم', 'yes'),
      no: pick('لا', 'no'),
      unproven: pick('غير مثبت', 'unproven'),
      skipped: pick('لم يُسأل', 'not asked'),
      not_needed: pick('لا ينطبق', 'not needed'),
    })[a]

  /** What the SoA says about a control. This is the text on the wall. */
  const soaClaim = (id: string) =>
    ({
      implemented: pick('مطبّق', 'Implemented'),
      planned: pick('مخطط له', 'Planned'),
      not_applicable: pick('غير قابل للتطبيق', 'Not applicable'),
    })[model.controls.find((c) => c.id === id)?.status ?? 'planned']

  /** The full reason, with record numbers and dates. */
  const reason = (g: GuardResult): string => {
    const a = node(g.asset),
      ref = g.refs[0] ?? '',
      best = g.via?.[0]
    const backup =
      !best || g.level === 'holds'
        ? ''
        : g.level === 'unproven'
          ? pick(`، والبديل ${best.control} غير مثبت`, `, and its substitute ${best.control} is unproven`)
          : pick(`، والبديل ${best.control} لا يصمد`, `, and its substitute ${best.control} does not hold`)
    switch (g.reason) {
      case 'OK':
        return pick(`الدليل ${ref} ساري حتى ${until(ref)}`, `evidence ${ref} is valid until ${until(ref)}`)
      case 'COMPENSATED':
        return pick(
          `مستثنى بـ ${ref}، والبديل ${best!.control} يصمد`,
          `excepted by ${ref}, and its substitute ${best!.control} holds`,
        )
      case 'FIXED':
        return pick('مُصلَح في هذه التجربة', 'fixed in this trial')
      case 'NOT_A_BARRIER':
        return pick('ضابط تنظيمي، لا يوقف حركة مهاجم', 'organisational control, cannot stop movement')
      case 'NOT_APPLICABLE':
        return pick('مكتوب في الـSoA أنه غير قابل للتطبيق', 'marked not applicable in the SoA')
      case 'NOT_IMPLEMENTED':
        return pick('مخطط له ولم يُطبّق بعد', 'planned but not implemented')
      case 'OUT_OF_SCOPE':
        return pick(`لا يغطي ${a}`, `does not cover ${a}`)
      case 'EXCEPTION':
        return (
          pick(`مستثنى على ${a} بـ ${ref} حتى ${until(ref)}`, `${a} is excepted by ${ref} until ${until(ref)}`) + backup
        )
      case 'EXCEPTION_OVERDUE':
        return (
          pick(
            `استثناء ${ref} على ${a} انتهى في ${until(ref)} ولم يُغلق`,
            `exception ${ref} on ${a} ran out on ${until(ref)} and was never closed`,
          ) + backup
        )
      case 'EVIDENCE_FAILED':
        return pick(`رسب في آخر فحص على ${a} (${ref})`, `failed its last test on ${a} (${ref})`)
      case 'EVIDENCE_MISSING':
        return pick(`لا يوجد دليل أنه يعمل على ${a}`, `no evidence that it works on ${a}`)
      case 'EVIDENCE_EXPIRED':
        return pick(
          `دليله على ${a} انتهى في ${until(ref)} (${ref})`,
          `its evidence on ${a} expired on ${until(ref)} (${ref})`,
        )
      case 'RESPONSE_TOO_SLOW':
        return pick(
          `الاستجابة ${g.measured} دقيقة والهدف ${g.target} (${ref})`,
          `response took ${g.measured} min against a target of ${g.target} (${ref})`,
        )
      case 'RESPONSE_UNMEASURED':
        return g.target === undefined
          ? pick(
              'يكشف ولا يمنع، وليس له هدف لوقت الاستجابة في الـSoA',
              'it detects rather than blocks, and the SoA sets no response target for it',
            )
          : pick(
              `لا يوجد قياس ساري لوقت الاستجابة، والهدف ${g.target} دقيقة`,
              `no valid response measurement, target is ${g.target} min`,
            )
    }
  }
  /** The short reason written under a wall. */
  const short = (g: GuardResult): string => {
    const a = node(g.asset),
      backup = g.via?.[0]
    if (backup && g.level !== 'holds')
      return g.level === 'unproven'
        ? pick(`مستثنى، والبديل ${backup.control} غير مثبت`, `Excepted, substitute ${backup.control} unproven`)
        : pick(`مستثنى، والبديل ${backup.control} لا يصمد`, `Excepted, substitute ${backup.control} does not hold`)
    switch (g.reason) {
      case 'OK':
      case 'FIXED':
        return pick('يصمد', 'Holds')
      case 'COMPENSATED':
        return pick(`البديل ${g.via![0]!.control} يصمد`, `Substitute ${g.via![0]!.control} holds`)
      case 'NOT_A_BARRIER':
        return pick('تنظيمي، لا يوقف الحركة', 'Cannot stop movement')
      case 'NOT_APPLICABLE':
        return pick('غير قابل للتطبيق', 'Not applicable')
      case 'NOT_IMPLEMENTED':
        return pick('لم يُطبّق بعد', 'Not implemented yet')
      case 'OUT_OF_SCOPE':
        return pick(`لا يغطي: ${a}`, `Not covered: ${a}`)
      case 'EXCEPTION':
        return pick(`مستثنى: ${a}`, `Excepted: ${a}`)
      case 'EXCEPTION_OVERDUE':
        return pick(`استثناء لم يُغلق: ${a}`, `Never closed: ${a}`)
      case 'EVIDENCE_FAILED':
        return pick(`رسب في الفحص: ${a}`, `Failed test: ${a}`)
      case 'EVIDENCE_MISSING':
        return pick(`بلا دليل: ${a}`, `No evidence: ${a}`)
      case 'EVIDENCE_EXPIRED':
        return pick(`دليل منتهي: ${a}`, `Expired evidence: ${a}`)
      case 'RESPONSE_TOO_SLOW':
        return pick(`الاستجابة ${g.measured} د، الهدف ${g.target}`, `Response ${g.measured} min, target ${g.target}`)
      case 'RESPONSE_UNMEASURED':
        return pick('الاستجابة بلا قياس ساري', 'Response not measured')
    }
  }
  const fix = (f: Fix): string => {
    if (f.reason === 'NO_GUARD') {
      const c = model.connections.find((x) => x.id === f.connection)!
      return pick(
        `ضع ضابطاً يمنع أو يكشف على الوصلة ${c.id}: من ${node(c.from)} إلى ${node(c.to)}`,
        `Put a blocking or detecting control on ${c.id}: ${node(c.from)} to ${node(c.to)}`,
      )
    }
    const c = f.control!,
      a = node(f.asset!),
      ref = f.refs[0] ?? ''
    switch (f.reason) {
      case 'EXCEPTION':
      case 'EXCEPTION_OVERDUE':
        return pick(`طبّق ${c} على ${a} وأغلق الاستثناء ${ref}`, `Apply ${c} to ${a} and close ${ref}`)
      case 'OUT_OF_SCOPE':
        return pick(`وسّع نطاق ${c} ليشمل ${a}`, `Extend ${c} to cover ${a}`)
      case 'NOT_IMPLEMENTED':
        return pick(`طبّق ${c} على ${a}`, `Implement ${c} on ${a}`)
      case 'NOT_APPLICABLE':
        return pick(`أدخل ${c} في الـSoA وطبّقه على ${a}`, `Bring ${c} into the SoA and apply it to ${a}`)
      case 'EVIDENCE_MISSING':
        return pick(`اجمع دليلاً أن ${c} يعمل على ${a}`, `Collect evidence that ${c} works on ${a}`)
      case 'EVIDENCE_EXPIRED':
        return pick(`جدّد دليل ${c} على ${a} (${ref})`, `Renew the evidence for ${c} on ${a} (${ref})`)
      case 'EVIDENCE_FAILED':
        return pick(`أصلح ${c} على ${a} ثم أعد الفحص (${ref})`, `Repair ${c} on ${a}, then test it again (${ref})`)
      case 'RESPONSE_TOO_SLOW':
        return pick(
          `أنزل وقت استجابة ${c} على ${a} من ${f.measured} إلى ${f.target} دقيقة ثم أعد القياس`,
          `Bring ${c} response on ${a} from ${f.measured} down to ${f.target} min, then measure again`,
        )
      case 'RESPONSE_UNMEASURED':
        return pick(`قِس وقت استجابة ${c} على ${a}`, `Measure ${c} response time on ${a}`)
      default:
        return `${c}@${f.asset}`
    }
  }
  const claim = (r: RiskResult) =>
    ({
      supported: pick(
        `المتبقي المكتوب ${r.residual}/25 له سند في السجلات`,
        `the stated residual ${r.residual}/25 is backed by the records`,
      ),
      unsupported: pick(
        `المتبقي المكتوب ${r.residual}/25 بلا سند، لأن إغلاق الطريق غير مثبت`,
        `the stated residual ${r.residual}/25 has no proof behind it, the path is not proven closed`,
      ),
      contradicted: pick(
        `المتبقي المكتوب ${r.residual}/25 يخالف السجلات، لأن الطريق مفتوح`,
        `the stated residual ${r.residual}/25 does not match the records, the path is open`,
      ),
    })[r.claim]
  const change = (c: TargetChange): string =>
    c.from === c.to
      ? pick(
          `${status(c.to)}، والضوابط التي تحميه ${c.margin_from ?? '-'} ← ${c.margin_to ?? '-'}`,
          `still ${status(c.to)}, controls holding it ${c.margin_from ?? '-'} -> ${c.margin_to ?? '-'}`,
        )
      : pick(`من ${status(c.from)} إلى ${status(c.to)}`, `${status(c.from)} -> ${status(c.to)}`)
  const kind = (k: TargetChange['kind']) =>
    ({ worse: pick('أسوأ', 'WORSE'), weaker: pick('أضعف', 'WEAKER'), better: pick('أفضل', 'BETTER') })[k]
  const exposed = (list: Exposure[]) => {
    const names = list.map((x) => `${node(x.asset)} (${status(x.status)})`).join(pick('، ', ', '))
    return pick(`أصول أخرى صارت مكشوفة: ${names}`, `Other assets now exposed: ${names}`)
  }
  const note = (x: Note) =>
    x.code === 'EXCEPTION_OVERDUE'
      ? pick(
          `${x.ref} (${x.control}) انتهت مدته في ${x.date} ولم يُغلق`,
          `${x.ref} (${x.control}) ran out on ${x.date} and was never closed`,
        )
      : pick(`${x.ref} (${x.control}) ينتهي في ${x.date}`, `${x.ref} (${x.control}) ends on ${x.date}`)
  const cause = (c: Cause) =>
    ({
      evidence_expired: pick(`انتهى الدليل ${c.ref}`, `evidence ${c.ref} expired`),
      evidence_added: pick(`دليل جديد ${c.ref}`, `new evidence ${c.ref}`),
      exception_overdue: pick(`انتهت مدة الاستثناء ${c.ref}`, `exception ${c.ref} ran out`),
      exception_started: pick(`بدأ الاستثناء ${c.ref}`, `exception ${c.ref} started`),
      exception_closed: pick(`أُغلق الاستثناء ${c.ref}`, `exception ${c.ref} closed`),
    })[c.type]
  /** The headline: what the SoA claims, then what the paths show. The second sentence follows the first. */
  const says = (percent: number) => pick(`الـSoA يقول ${percent}% مطبّق.`, `The SoA says ${percent}% implemented.`)
  const truth = (open: number, unproven: number) =>
    open
      ? pick(`والطريق مفتوح إلى ${n.targets(open)}.`, `The path is open to ${n.targets(open)}.`)
      : unproven
        ? pick(
            `ولا شيء يثبت أن الطريق مغلق إلى ${n.targets(unproven)}.`,
            `Nothing proves the path is closed to ${n.targets(unproven)}.`,
          )
        : pick('والسجلات لا تُظهر أي طريق مفتوح.', 'And the records show no open path.')
  const cutBy = (size: number) => pick(`يغلقه ${n.changes(size)}`, `Takes ${n.changes(size)} to close`)
  const heldBy = (size: number) => pick(`يحميه ${n.controls(size)}`, `Held by ${n.controls(size)}`)

  /** What to tell someone about to sign this exception. main says what happens, notes say what to keep in mind. */
  const verdict = (trial: Trial, v: Verdict, at: string): { main: string[]; notes: string[] } => {
    const names = (list: { asset: string }[]) => list.map((x) => node(x.asset)).join(pick('، ', ', ')),
      asset = node(trial.asset),
      noChange = pick(`ولا تتغير به حالة أي هدف بتاريخ ${at}.`, `It changes the status of no target as of ${at}.`)
    switch (v.outcome) {
      case 'changes':
        return {
          main: [
            ...(v.opens.length
              ? [
                  pick(
                    `هذا الاستثناء يفتح الطريق إلى ${names(v.opens)}.`,
                    `This exception opens the path to ${names(v.opens)}.`,
                  ),
                ]
              : []),
            ...(v.unproves.length
              ? [
                  pick(
                    `بعد هذا الاستثناء لا شيء يثبت أن الطريق مغلق إلى ${names(v.unproves)}.`,
                    `After this exception, nothing proves the path to ${names(v.unproves)} is closed.`,
                  ),
                ]
              : []),
            ...v.weakens.map((x) =>
              pick(
                `هذا الاستثناء يضعف حماية ${node(x.asset)}: كان يحميه ${n.controls(x.margin_from!)}، والآن ${n.controls(x.margin_to!)}.`,
                `This exception weakens ${node(x.asset)}: it was held by ${n.controls(x.margin_from!)}, now ${n.controls(x.margin_to!)}.`,
              ),
            ),
          ],
          notes: v.exposed.length
            ? [pick(`ويكشف معه للمهاجم: ${names(v.exposed)}.`, `It also exposes to the attacker: ${names(v.exposed)}.`)]
            : [],
        }
      case 'exposes':
        return {
          main: [
            pick(
              `هذا الاستثناء يكشف للمهاجم: ${names(v.exposed)}.`,
              `This exception exposes to the attacker: ${names(v.exposed)}.`,
            ),
          ],
          notes: [noChange],
        }
      case 'reached':
        return {
          main: [
            v.reached === 'open'
              ? pick(
                  `الطريق إلى ${asset} مفتوح أصلاً، قبل هذا الاستثناء.`,
                  `The path to ${asset} is already open, even before this exception.`,
                )
              : pick(
                  `لا شيء يثبت أن الطريق إلى ${asset} مغلق، حتى قبل هذا الاستثناء.`,
                  `Nothing proves the path to ${asset} is closed, even before this exception.`,
                ),
          ],
          notes: [noChange],
        }
      case 'harmless':
        return {
          main: [pick('هذا الاستثناء لا يفتح طريقاً إلى أي هدف.', 'This exception opens no path to any target.')],
          notes: [
            ...(v.relied
              ? []
              : [
                  pick(
                    'السجلات لا تذكر أن هذا الضابط يحرس أي وصلة إلى هذا الأصل.',
                    'The records do not say that this control guards any connection to this asset.',
                  ),
                ]),
            pick(
              `هذه النتيجة بتاريخ ${at}. إذا كانت مدة الاستثناء طويلة فراجع الجدول الزمني، لأن دليلاً آخر قد ينتهي قبله.`,
              `This is the result as of ${at}. If the exception will last long, check the timeline: other evidence may run out before it does.`,
            ),
          ],
        }
    }
  }
  /** Before the controls that could replace the excepted one, if there are any. */
  const offer = (count: number) =>
    count
      ? n.plural(
          count,
          {
            one: 'إذا كان الاستثناء ضرورياً، فهذا ضابط يصمد على الأصل نفسه ويمكن أن يكون بديلاً:',
            other: 'إذا كان الاستثناء ضرورياً، فهذه ضوابط تصمد على الأصل نفسه ويمكن أن تكون بديلاً:',
          },
          {
            one: 'If the exception is necessary, this control holds on the same asset and could stand in:',
            other: 'If the exception is necessary, these controls hold on the same asset and could stand in:',
          },
        )
      : pick(
          'لا يوجد اليوم ضابط آخر يصمد على هذا الأصل ليكون بديلاً.',
          'No other control holds on this asset today, so there is no ready substitute.',
        )

  return {
    lang,
    pick,
    node,
    control,
    soaClaim,
    status,
    level,
    question,
    answer,
    reason,
    short,
    fix,
    claim,
    change,
    kind,
    exposed,
    note,
    cause,
    says,
    truth,
    cutBy,
    heldBy,
    verdict,
    offer,
  }
}
export type Messages = ReturnType<typeof messages>

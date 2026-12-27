import { counted, type Lang } from '@soacut/core'

/**
 * All interface copy, in both languages. Statuses, reasons, and fixes are not here: they come from messages() in the core.
 * Digits are always 0-9. Never build a sentence by joining pieces inside a component, add it here instead.
 */
export function strings(lang: Lang) {
  const p = (ar: string, en: string): string => (lang === 'ar' ? ar : en)
  const { plural, changes, controls, places } = counted(lang)
  const exceptions = (n: number) =>
    plural(
      n,
      { one: 'استثناء واحد', two: 'استثناءان', few: '# استثناءات', many: '# استثناءً', other: '# استثناء' },
      { one: 'one exception', other: '# exceptions' },
    )
  const fixes = (n: number) =>
    plural(
      n,
      { one: 'إصلاح واحد', two: 'إصلاحان', few: '# إصلاحات', many: '# إصلاحاً', other: '# إصلاح' },
      { one: 'one fix', other: '# fixes' },
    )
  const minutes = (n: number) =>
    plural(
      n,
      { one: 'دقيقة واحدة', two: 'دقيقتان', few: '# دقائق', other: '# دقيقة' },
      { one: 'one minute', other: '# minutes' },
    )
  const list = (items: string[]) => items.join(p('، ', ', '))
  /** Keeps a folder path in its own order inside Arabic text. */
  const isolate = (text: string) => `\u2066${text}\u2069`

  return {
    nav: {
      results: p('النتيجة', 'Results'),
      map: p('الخريطة', 'Map'),
      try: p('جرّب استثناء', 'Try exception'),
      timeline: p('الجدول الزمني', 'Timeline'),
      records: p('السجلات', 'Records'),
      guide: p('دليل الـISMS', 'ISMS guide'),
    },
    status: {
      open: p('مفتوح', 'Open'),
      unproven: p('غير مثبت', 'Unproven'),
      closed: p('مغلق', 'Closed'),
    },
    header: {
      pages: p('شاشات الموقع', 'Pages'),
      skip: p('تجاوز إلى المحتوى', 'Skip to content'),
      otherLanguage: p('English', 'العربية'),
      asOf: p('بتاريخ', 'As of'),
      changeDate: p('اعرض الوضع بتاريخ آخر', 'Show another date'),
      defaultDate: p('ارجع للتاريخ الأصلي', 'Back to the original date'),
      files: p('الملفات', 'Files'),
      open: p('افتح ملفاتك', 'Open your files'),
      sample: p('ارجع للشركة الوهمية', 'Back to the fictional company'),
      template: p('نزّل قالباً فارغاً', 'Download an empty template'),
      report: p('نزّل التقرير', 'Download the report'),
      folder: (name: string) => p(`من المجلد ${isolate(name)}`, `From folder ${isolate(name)}`),
      startsAt: (name: string) =>
        p(
          `كل النتائج الآن تفترض أن الاختراق بدأ من ${name}.`,
          `Every result now assumes the breach started at ${name}.`,
        ),
      defaultStart: p('ارجع للبداية الأصلية', 'Back to the original start'),
    },
    results: {
      intro: p(
        'قرأ SOACUT سجلات الشركة ومشى مثل المهاجم. عند كل ضابط يسأل خمسة أسئلة: إذا صمد الضابط توقف، وإذا لم يصمد عبر وأكمل.',
        'SOACUT read the company’s records and walked in like an attacker. At every control it asks five questions: if the control holds it stops, if not it walks on.',
      ),
      words: p('معاني الكلمات', 'What the words mean'),
      claimsTitle: p('كم من الحماية المكتوبة يصمد؟', 'How much of the written protection holds?'),
      claims: (total: number) =>
        p(
          `السجلات تقول إن ضابطاً يحمي الطريق في ${places(total)}. هذه نتيجة فحصها.`,
          `The records say a control protects the way in ${places(total)}. This is how they did.`,
        ),
      levels: {
        holds: p('يصمد', 'Holds'),
        unproven: p('غير مثبت', 'Unproven'),
        fails: p('لا يصمد', 'Does not hold'),
      },
      targets: p('اختر هدفاً لترى طريقه', 'Pick a target to see its path'),
      isolated: p(
        'لا يوجد طريق مسجل يوصل إلى هذا الهدف. إذا كنت تتوقع غير ذلك فراجع connections.yaml.',
        'No recorded path leads to this target. If that surprises you, check connections.yaml.',
      ),
      reading: p(
        'كل جدار ضابط، والفتحة فيه سبب أنه لا يُحسب. الخط طريق المهاجم. اضغط على أي جدار لترى التفاصيل.',
        'Each wall is a control, and the gap in it is why it does not count. The line is the attacker’s path. Press any wall for the details.',
      ),
      cutTitle: p('كيف يُغلق هذا الطريق؟', 'How to close this path'),
      heldTitle: p('ما الذي يحمي هذا الهدف؟', 'What protects this target?'),
      heldNote: (n: number) =>
        p(
          `أضعف طريق إليه يحرسه ${controls(n)}. إذا ${n === 1 ? 'سقط' : n === 2 ? 'سقطا معاً' : 'سقطت كلها'} انفتح الطريق.`,
          `Its weakest path is held by ${controls(n)}. If ${n === 1 ? 'it falls' : 'they all fall'}, the path opens.`,
        ),
      anyOne: p('واحد من هذه يكفي:', 'Any one of these is enough:'),
      onlyOne: p('يكفي هذا الإصلاح:', 'This fix is enough:'),
      together: (n: number) => p(`يلزم ${changes(n)} معاً:`, `It takes ${changes(n)} together:`),
      cutOpen: p('لإلغاء الطريق المفتوح المؤكد', 'To remove the confirmed open path'),
      closeFully: p('لإغلاق الهدف تماماً', 'To close the target fully'),
      more: (n: number, plus: boolean) =>
        p(`حلول أخرى بالعدد نفسه (${n}${plus ? '+' : ''})`, `Other options of the same size (${n}${plus ? '+' : ''})`),
      approximate: p(
        'حل تقريبي، لأن الشبكة أكبر من البحث الكامل.',
        'Approximate, because the network is too large for a full search.',
      ),
      tryIt: p('جرّبه', 'Try it'),
      undo: p('ألغِ التجربة', 'Undo'),
      assumes: p(
        'التجربة تفترض أن الإصلاح تم وسُجّل دليله.',
        'The trial assumes the fix is done and its evidence recorded.',
      ),
      closeAllTitle: p('إغلاق كل الأهداف', 'Closing every target'),
      closeAll: (n: number) =>
        p(`أقل عدد يكفي لإغلاقها كلها: ${changes(n)}.`, `The fewest that close them all: ${changes(n)}.`),
      tryAll: (n: number) => (n === 1 ? p('جرّبه', 'Try it') : p('جرّبها معاً', 'Try them together')),
      why: {
        fails: p('لماذا لا يُحسب هذا الضابط؟', 'Why does this control not count?'),
        unproven: p('لماذا هذا الضابط غير مثبت؟', 'Why is this control unproven?'),
        holds: p('لماذا يصمد هذا الضابط؟', 'Why does this control hold?'),
      },
      noControl: p('لا يوجد أي ضابط على هذه الوصلة', 'No control on this connection'),
      substitute: p('الضابط البديل', 'Substitute control'),
      record: p('السجل', 'Record'),
      trialRecord: p('استثناء تجريبي، وليس في ملفاتك', 'A trial exception, not in your files'),
      risks: p('أرقام في سجل المخاطر لا تتفق مع الطرق', 'Risk scores that do not match the paths'),
      notes: p('سجلات تحتاج متابعة', 'Records that need attention'),
      warnings: p('تنبيهات في ملفاتك لا توقف التحليل', 'Warnings in your files that do not stop the analysis'),
    },
    map: {
      title: p('خريطة الطرق', 'Map of the paths'),
      intro: p(
        'كل مربع أصل من أصول الشركة، وكل سهم طريقة للوصول إليه. اضغط على أي مربع لترى تفاصيله.',
        'Each box is one of the company’s assets, and each arrow is a way to reach it. Press any box for its details.',
      ),
      start: p('ابدأ من', 'Start from'),
      entries: p('نقاط الدخول', 'Entry points'),
      allEntries: p('كل نقاط الدخول', 'All entry points'),
      assets: p('أصل داخلي لو اختُرق', 'An internal asset, if breached'),
      showClosed: p('أظهر الوصلات المغلقة', 'Show closed connections'),
      drawing: p('خريطة الأصول والوصلات', 'Map of assets and connections'),
      wide: p(
        'الخريطة أعرض من الشاشة. حرّكها يميناً ويساراً لترى بقيتها.',
        'The map is wider than the screen. Scroll it sideways to see the rest.',
      ),
      legend: {
        open: p('مفتوحة', 'Open'),
        unproven: p('غير مثبتة', 'Unproven'),
        closed: p('مغلقة', 'Closed'),
        idle: p('ضعيفة، ولا يصل أحد إلى بدايتها اليوم', 'Weak, but nobody reaches its start today'),
      },
      reach: (from: string, names: string[]) =>
        names.length
          ? p(
              `إذا بدأ الاختراق من ${from}، يصل المهاجم إلى: ${list(names)}.`,
              `If the breach starts at ${from}, the attacker reaches: ${list(names)}.`,
            )
          : p(
              `إذا بدأ الاختراق من ${from}، لا يصل المهاجم إلى أي أصل آخر.`,
              `If the breach starts at ${from}, the attacker reaches nothing else.`,
            ),
      incoming: p('الطرق الداخلة إليه', 'Ways in'),
      noIncoming: p('لا توجد وصلة داخلة مسجلة', 'No incoming connection is recorded'),
      asList: p('الوصلات كقائمة', 'Connections as a list'),
      owner: p('المالك', 'Owner'),
    },
    try: {
      title: p('قبل أن توافق على استثناء', 'Before you approve an exception'),
      intro: p(
        'الاستثناء يعني ألا ينطبق ضابط على أصل معيّن لفترة. اخترهما لترى هل يفتح ذلك طريقاً. ملفاتك لا تتغير.',
        'An exception means a control will not apply to an asset for a while. Pick both to see whether that opens a path. Your files do not change.',
      ),
      control: p('الضابط', 'Control'),
      asset: p('الأصل', 'Asset'),
      substitute: p('ضابط بديل (اختياري)', 'Substitute control (optional)'),
      noSubstitute: p('بدون بديل', 'No substitute'),
      onMap: p('تحرس طريقاً على الخريطة', 'Guarding a path on the map'),
      others: p('بقية الضوابط', 'Other controls'),
      noControls: p(
        'لا يوجد في الـSoA ضابط مطبّق يمكن تجربة استثنائه.',
        'The SoA has no implemented control to try an exception on.',
      ),
      apply: p('اعرض أثره في كل الشاشات', 'Show its effect on every page'),
      applied: p('أثره ظاهر في كل الشاشات', 'Showing on every page'),
      already: (ref: string) => p(`عليه استثناء مفتوح أصلاً: ${ref}`, `It already has an open exception: ${ref}`),
      drawing: p(
        'الطريق بعد هذا الاستثناء. اضغط على أي جدار لترى التفاصيل.',
        'The path after this exception. Press any wall for the details.',
      ),
      copy: p('انسخه كسجل جاهز', 'Copy it as a record'),
      copyNote: p(
        'الصقه في exceptions.yaml، ثم املأ السبب واسم من وافق.',
        'Paste it into exceptions.yaml, then fill in the reason and the approver.',
      ),
      copied: p('تم النسخ', 'Copied'),
      current: p('التجربة الحالية', 'Current trial'),
      exception: (control: string, asset: string) =>
        p(`استثناء ${control} على ${asset}`, `Exception for ${control} on ${asset}`),
      remove: p('احذف', 'Remove'),
    },
    trial: {
      on: (e: number, f: number) =>
        p(
          `وضع التجربة: ${[e ? exceptions(e) : '', f ? fixes(f) : ''].filter(Boolean).join(' و')}. ملفاتك لم تتغير.`,
          `Trial mode: ${[e ? exceptions(e) : '', f ? fixes(f) : ''].filter(Boolean).join(' and ')}. Your files have not changed.`,
        ),
      clear: p('امسح التجربة', 'Clear the trial'),
    },
    timeline: {
      title: p('متى يتغير الوضع؟', 'When does this change?'),
      intro: p(
        'كل دليل وكل استثناء له تاريخ انتهاء. هذا أثر كل تاريخ على الأهداف إذا لم يتجدد شيء.',
        'Every piece of evidence and every exception has an end date. This is what each date does to the targets if nothing is renewed.',
      ),
      period: (days: number) => p(`${days} يوماً`, `${days} days`),
      showAll: p('أظهر التواريخ التي لا تغيّر أي هدف', 'Show dates that change no target'),
      goTo: p('اعرض الشركة بهذا التاريخ', 'Show the company on this date'),
      nothing: p('لا يتغير أي هدف في هذه المدة.', 'No target changes in this period.'),
      length: p('المدة', 'Period'),
      chart: p('حالة كل هدف خلال المدة', 'Status of each target over the period'),
      dates: p('التواريخ المهمة', 'Dates that matter'),
      to: p('إلى', 'to'),
      weaker: (from: number, to: number) =>
        p(`كان يحميه ${controls(from)}، ويصير ${controls(to)}`, `held by ${controls(from)}, then ${controls(to)}`),
      noEffect: p('بلا أثر على الأهداف', 'No effect on targets'),
    },
    records: {
      title: p('السجلات', 'Records'),
      intro: p(
        'هذه الملفات السبعة هي كل ما يقرأه SOACUT. مع كل سجل اسم ملفه ورقم سطره.',
        'These seven files are all SOACUT reads. Every record shows its file and line.',
      ),
      count: (n: number, total: number) => p(`يظهر ${n} من ${total}`, `Showing ${n} of ${total}`),
      search: p('ابحث في السجلات', 'Search the records'),
      noMatch: (q: string) => p(`لا توجد نتائج لـ «${q}»`, `Nothing matches “${q}”`),
      emptyFile: p('لا توجد سجلات في هذا الملف.', 'There are no records in this file.'),
      tabs: {
        org: p('الشركة', 'Company'),
        assets: p('الأصول', 'Assets'),
        connections: p('الوصلات', 'Connections'),
        controls: p('الـSoA', 'SoA'),
        exceptions: p('الاستثناءات', 'Exceptions'),
        evidence: p('الأدلة', 'Evidence'),
        risks: p('المخاطر', 'Risks'),
      },
      show: p('اعرض', 'Show'),
      filters: {
        all: p('الكل', 'All'),
        guards: p('على الخريطة', 'On the map'),
        notImplemented: p('غير مطبّق', 'Not implemented'),
      },
      columns: {
        id: p('الرقم', 'Number'),
        name: p('الاسم', 'Name'),
        asset: p('الأصل', 'Asset'),
        type: p('النوع', 'Type'),
        owner: p('المالك', 'Owner'),
        classification: p('التصنيف', 'Classification'),
        reach: p('حسب الطرق', 'By the paths'),
        from: p('من', 'From'),
        to: p('إلى', 'To'),
        how: p('كيف', 'How'),
        guards: p('الضوابط', 'Controls'),
        status: p('الحالة', 'Status'),
        scope: p('النطاق', 'Scope'),
        why: p('السبب', 'Reason'),
        onMap: p('على الخريطة', 'On the map'),
        control: p('الضابط', 'Control'),
        assets: p('الأصول', 'Assets'),
        approvedBy: p('وافق عليه', 'Approved by'),
        period: p('المدة', 'Period'),
        substitutes: p('البدائل', 'Substitutes'),
        validity: p('الصلاحية', 'Validity'),
        result: p('النتيجة', 'Result'),
        location: p('ملف الدليل', 'Evidence file'),
        response: p('الاستجابة', 'Response'),
        inherent: p('قبل المعالجة', 'Before treatment'),
        treatment: p('المعالجة', 'Treatment'),
        residual: p('المتبقي', 'Residual'),
        claim: p('هل له سند؟', 'Is it backed?'),
        place: p('مكان السجل', 'Record at'),
      },
      minutes,
      span: (from: string, to: string) => p(`من ${from} إلى ${to}`, `${from} to ${to}`),
      holds: (n: number, total: number) => p(`يصمد في ${n} من ${total}`, `Holds in ${n} of ${total}`),
      pass: p('ناجح', 'Passed'),
      fail: p('راسب', 'Failed'),
      claims: {
        supported: p('له سند', 'Backed'),
        unsupported: p('بلا سند', 'No proof'),
        contradicted: p('يخالف السجلات', 'Contradicted'),
      },
      types: {
        network: p('شبكة', 'Network'),
        server: p('سيرفر', 'Server'),
        database: p('قاعدة بيانات', 'Database'),
        application: p('تطبيق', 'Application'),
        endpoint: p('أجهزة', 'Endpoints'),
        storage: p('تخزين', 'Storage'),
        service: p('خدمة', 'Service'),
      },
      classifications: {
        public: p('عام', 'Public'),
        internal: p('داخلي', 'Internal'),
        confidential: p('سري', 'Confidential'),
        restricted: p('مقيّد', 'Restricted'),
      },
      treatments: {
        modify: p('تخفيف', 'Modify'),
        accept: p('قبول', 'Accept'),
        avoid: p('تجنب', 'Avoid'),
        share: p('مشاركة', 'Share'),
      },
      target: p('هدف', 'Target'),
      allAssets: p('كل الأصول', 'All assets'),
      exceptionState: {
        open: p('قائم', 'In force'),
        overdue: p('انتهى ولم يُغلق', 'Ran out, never closed'),
        closed: p('مغلق', 'Closed'),
        future: p('لم يبدأ', 'Not started'),
      },
      evidenceState: {
        valid: p('ساري', 'Valid'),
        expired: p('منتهي', 'Expired'),
        failed: p('راسب', 'Failed'),
        future: p('لم يبدأ', 'Not started'),
      },
    },
    open: {
      title: p('افتح ملفات الـISMS', 'Open your ISMS files'),
      privacy: p(
        'ملفاتك تبقى داخل متصفحك. لا يوجد سيرفر يستقبلها، وتختفي عند إغلاق الصفحة.',
        'Your files stay inside your browser. No server receives them, and they are gone when you close the page.',
      ),
      folder: p('اختر المجلد', 'Choose the folder'),
      files: p('اختر الملفات السبعة، أو ملف zip واحداً', 'Choose the seven files, or one zip'),
      drop: p('أو اسحبها إلى هنا', 'Or drop them here'),
      problems: p('أصلح هذه أولاً، ثم افتح الملفات من جديد', 'Fix these first, then open the files again'),
      tooBig: p(
        'الحجم أكبر من 5 ميجابايت. اختر ملفات الـISMS السبعة فقط.',
        'That is larger than 5 MB. Choose only the seven ISMS files.',
      ),
      notFound: p(
        'لم نجد org.yaml فيما اخترته. تأكد أنك اخترت مجلد الـISMS نفسه.',
        'There is no org.yaml in what you chose. Check that you picked the ISMS folder itself.',
      ),
      close: p('إغلاق', 'Close'),
    },
    guide: {
      title: p('كيف تبني ISMS خطوة بخطوة', 'How to build an ISMS, step by step'),
      intro: p(
        'خمس عشرة خطوة، ومع كل خطوة بند المعيار والملف الذي يمثلها هنا. الصياغة لهذا المشروع، وليست نص المعيار.',
        'Fifteen steps, each with its clause and the file that holds it here. The wording is this project’s own, not the text of the standard.',
      ),
      clause: p('البند', 'Clause'),
      output: p('الناتج', 'Output'),
      here: p('هنا في SOACUT', 'Here in SOACUT'),
      outside: p('خارج SOACUT', 'Outside SOACUT'),
      done: p('تكتمل عندما', 'Done when'),
    },
    problems: {
      title: p('في الملفات أخطاء توقف التحليل', 'Errors in the files stop the analysis'),
      again: p(
        'صحّحها في ملفاتك ثم ارجع لهذه الصفحة، وستتحدث وحدها.',
        'Fix them in your files and come back to this page. It updates by itself.',
      ),
      place: (file: string, line: number) => p(`${file}، السطر ${line}`, `${file}, line ${line}`),
    },
    failed: p('تعذر تحميل البيانات. حدّث الصفحة.', 'The data could not be loaded. Refresh the page.'),
    limits: p(
      'SOACUT يقرأ السجلات فقط. «مغلق» تعني أن السجلات لا تُظهر طريقاً، ولا تعني أن الشركة لا تُخترق.',
      'SOACUT only reads records. “Closed” means the records show no path, not that the company cannot be breached.',
    ),
  }
}
export type Strings = ReturnType<typeof strings>

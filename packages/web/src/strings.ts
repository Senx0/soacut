import { counted, WORDS, type Lang, type Word } from '@soacut/core'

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
  /** The words of one kind of value, from the core, because the files and the templates use them too. */
  const words = <K extends string>(all: Record<K, Word>) =>
    Object.fromEntries(Object.entries<Word>(all).map(([code, word]) => [code, word[lang]])) as Record<K, string>
  /** Keeps a folder path in its own order inside Arabic text. */
  const isolate = (text: string) => `\u2066${text}\u2069`

  return {
    list,
    nav: {
      home: p('الرئيسية', 'Home'),
      example: p('مثال جاهز', 'Example'),
      company: p('شركتك', 'Your company'),
      guide: p('دليل الـISMS', 'ISMS guide'),
    },
    views: {
      data: p('البيانات', 'Data'),
      results: p('النتيجة', 'Results'),
      map: p('الخريطة', 'Map'),
      try: p('جرّب استثناء', 'Try exception'),
      timeline: p('الجدول الزمني', 'Timeline'),
      records: p('السجلات', 'Records'),
      start: p('ملفات جديدة', 'New files'),
    },
    home: {
      title: p('SOACUT: اختبر ضوابط شركتك', 'SOACUT: put your controls to the test'),
      /** Each letter of the name with its word, in the two halves that mean something on their own. */
      name: [
        {
          words: ['Statement', 'Of', 'Applicability'],
          meaning: p('بيان التطبيق: قائمة ضوابط الحماية في الشركة', 'A company’s own list of its security controls'),
        },
        {
          words: ['Controls', 'Under', 'Test'],
          meaning: p(
            'ضوابط تحت الاختبار. وCUT تعني «قص»: نقص طريق المهاجم',
            'Each one put to the test, to cut the attacker’s path',
          ),
        },
      ],
      does: p(
        'يقرأ سجلات الأمن في شركتك ويمشي فيها مثل المهاجم، ثم يقول لك: هل بقي طريق إلى أهم ما عندك؟ وكيف تقطعه؟',
        'It walks through your company’s security records like an attacker, then tells you if a path to what matters most is still open, and how to cut it.',
      ),
      test: p('اختبر شركتك', 'Test your company'),
      example: p('شاهد مثالاً جاهزاً', 'See an example'),
      privacy: p(
        'مجاني وبلا تسجيل. بيانات شركتك تبقى داخل متصفحك.',
        'Free, with no sign-up. Your company’s data stays inside your browser.',
      ),
      ideaTitle: p('الفكرة باختصار', 'The idea in short'),
      idea: [
        p(
          'تخيّل شركتك مبنى، وكل ضابط أمن باباً فيه. الورق يقول إن كل الأبواب مقفلة.',
          'Picture your company as a building, and every security control as a door in it. The paperwork says every door is locked.',
        ),
        p(
          'SOACUT لا يكتفي بهذا: يبدأ من الشارع، ويراجع باباً بعد باب، ويريك هل يصل أحد إلى الخزنة.',
          'SOACUT does not stop there: it starts from the street, checks one door after another, and shows you whether anyone can reach the safe.',
        ),
      ],
      exampleTitle: (name: string) => p(`مثال: ${name}`, `An example: ${name}`),
      paper: p('المكتوب على الورق', 'What the paperwork says'),
      paperSays: (percent: number) => p(`${percent}% من الضوابط مطبّقة`, `${percent}% of the controls are implemented`),
      reality: p('وعند اختبار السجلات', 'What the records show when tested'),
      realitySays: (target: string) => p(`طريق مفتوح إلى ${target}`, `An open path to: ${target}`),
      drawing: p(
        'كل جدار ضابط، والفتحة فيه سبب أنه لا يوقف أحداً. الخط طريق المهاجم.',
        'Each wall is a control, and the gap in it is why it stops nobody. The line is the attacker’s path.',
      ),
      cut: (n: number) =>
        n === 1
          ? p('وإصلاح واحد يقطع هذا الطريق.', 'And one fix cuts this path.')
          : p(`وأي واحد من ${fixes(n)} يقطع هذا الطريق.`, `And any one of ${fixes(n)} cuts this path.`),
      more: p('شاهد نتيجة المثال كاملة', 'See the full example'),
      howTitle: p('كيف يعمل؟', 'How it works'),
      how: [
        [
          p('أعطه سجلات شركتك', 'Give it your records'),
          p(
            'عبّئها هنا خطوة خطوة، أو ارفق ملفاتك الجاهزة، أو نزّل قالباً.',
            'Fill them in here step by step, attach files you already have, or download a template.',
          ),
        ],
        [
          p('يسأل عند كل ضابط', 'It asks at every control'),
          p(
            'هل هو مطبّق؟ هل يغطي هذا النظام؟ هل عليه استثناء؟ هل دليله ساري؟ هل الرد سريع؟',
            'Is it implemented? Does it cover this system? Is there an exception? Is its evidence still valid? Is the response fast enough?',
          ),
        ],
        [
          p('ترى النتيجة وتنزّل التقرير', 'You see the result and take the report'),
          p(
            'لكل هدف حكم واحد: مفتوح أو غير مثبت أو مغلق، ومعه أقل إصلاح يغلقه.',
            'One verdict for every target: open, unproven, or closed, with the smallest fix that closes it.',
          ),
        ],
      ],
      whenTitle: p('متى تستخدمه؟', 'When to use it'),
      when: [
        p('قبل التدقيق، لتعرف الفجوات قبل المدقق', 'Before an audit, to find the gaps before the auditor does'),
        p('قبل الموافقة على استثناء، لتعرف ماذا يفتح', 'Before approving an exception, to see what it opens'),
        p('بعد إضافة نظام أو مورّد جديد', 'After adding a new system or supplier'),
        p('كل شهر، لأن الأدلة والاستثناءات تنتهي', 'Every month, because evidence and exceptions run out'),
      ],
      only: p(
        'لا يخترق شيئاً ولا يفحص الشبكة. يقرأ المكتوب فقط، فنتيجته صحيحة بقدر صحة السجلات.',
        'It breaks into nothing and scans no network. It only reads what is written, so its result is as true as the records.',
      ),
      ready: p('جاهز؟ جرّبه على شركتك', 'Ready? Try it on your company'),
    },
    area: {
      example: p('نتيجة مثال لشركة وهمية', 'Example: a fictional company'),
      company: p('نتيجة شركتك', 'Your company’s result'),
      data: p('بيانات شركتك', 'Your company’s data'),
      parts: p('أقسام النتيجة', 'Parts of the result'),
    },
    company: {
      title: p('اختبر شركتك', 'Test your company'),
      intro: p(
        'أعطِ SOACUT سجلات شركتك، ونتيجتك تظهر في هذه الصفحة. اختر الأسهل لك.',
        'Give SOACUT your company’s records, and your result appears on this page. Pick whichever is easier.',
      ),
      make: p('أنشئ ملفاتك هنا', 'Make your files here'),
      makeAbout: p(
        'ليس عندك ملفات؟ عبّئ بيانات شركتك هنا خطوة خطوة. ابدأ بقالب يشبه عملك، ثم غيّر ما يختلف.',
        'No files yet? Fill in your company’s data here, step by step. Start from a template close to you and change what differs.',
      ),
      kind: p('ما الأقرب لشركتك؟', 'What is closest to your company?'),
      which: p('القالب', 'Template'),
      begin: p('ابدأ التعبئة', 'Start filling in'),
      attach: p('ارفق ملفاتك', 'Attach your files'),
      attachAbout: p(
        'عندك قالب معبّأ أو ملفات ISMS؟ ارفقها هنا بصيغة Excel أو Word أو CSV أو JSON أو YAML.',
        'Have a filled-in template or ISMS files? Attach them here, in Excel, Word, CSV, JSON, or YAML.',
      ),
      template: p('نزّل قالباً', 'Download a template'),
      templateAbout: p(
        'قالب كامل فيه كل الجداول والقوائم وشرح كل خانة. عبّئه على جهازك ثم ارفقه هنا.',
        'A complete template with every table, list, and explanation. Fill it in on your computer, then attach it here.',
      ),
      format: p('الصيغة', 'Format'),
      download: p('نزّل القالب', 'Download it'),
      report: p('نزّل التقرير', 'Download the report'),
      reportAbout: p(
        'زر التقرير يظهر فوق نتيجتك، بصيغة Word أو PDF. وهذا تقرير الشركة الوهمية لترى شكله من الآن.',
        'The report button sits above your result, as Word or PDF. Here is the fictional company’s report, to see what it looks like.',
      ),
      reportExample: p('نزّل تقرير المثال', 'Download the example report'),
      kinds: {
        blank: p('قالب فارغ', 'An empty template'),
        blankAbout: p(
          'الإنترنت نقطة دخول، وضوابط الملحق A كلها جاهزة، والبقية تكتبها أنت.',
          'The internet as an entry point and every Annex A control in place. The rest is yours to write.',
        ),
        sample: p('الشركة الوهمية كاملة', 'The full fictional company'),
        sampleAbout: p(
          'سبعة ملفات معبّأة بالكامل، لترى كيف يُكتب كل سجل.',
          'All seven files filled in, to see how every record is written.',
        ),
      },
      current: (name: string) => p(`شركتك المفتوحة الآن: ${name}`, `Open now: ${name}`),
      back: p('ارجع إليها', 'Back to it'),
      replaces: p(
        'البدء من جديد يمسح ما كتبته هنا. احفظه أولاً إذا كنت تحتاجه.',
        'Starting over clears what you wrote here. Save it first if you need it.',
      ),
      replace: p('ابدأ من جديد', 'Start over'),
      folder: p('ارجع إلى ملفات المجلد', 'Back to the files in the folder'),
      waiting: p('أكمل هذه، ثم تظهر نتيجتك هنا', 'Finish these, and your result appears here'),
      waitingAbout: p('اضغط على أي سطر لتصل إلى خانته.', 'Press any line to go to its cell.'),
    },
    actions: {
      report: p('نزّل التقرير', 'Download the report'),
      reportWord: p('ملف Word', 'Word file'),
      reportPdf: p('PDF (من نافذة الطباعة)', 'PDF (from the print window)'),
      reportText: p('نص Markdown', 'Markdown text'),
      save: p('احفظ الملفات', 'Save the files'),
      other: p('افتح ملفات أخرى', 'Open other files'),
      edit: p('عدّل البيانات', 'Edit the data'),
      formats: {
        xlsx: 'Excel',
        docx: 'Word',
        csv: 'CSV',
        json: 'JSON',
        yaml: 'YAML',
      },
    },
    data: {
      steps: p('خطوات التعبئة', 'Steps'),
      step: (n: number, total: number) => p(`الخطوة ${n} من ${total}`, `Step ${n} of ${total}`),
      now: p('النتيجة الآن', 'The result now'),
      show: p('اعرض النتيجة', 'Show the result'),
      left: (n: number) =>
        plural(
          n,
          {
            one: 'بقيت خانة واحدة قبل النتيجة',
            two: 'بقيت خانتان قبل النتيجة',
            few: 'بقيت # خانات قبل النتيجة',
            many: 'بقيت # خانة قبل النتيجة',
            other: 'بقيت # خانة قبل النتيجة',
          },
          { one: 'One cell left before the result', other: '# cells left before the result' },
        ),
      add: {
        entries: p('أضف نقطة دخول', 'Add an entry point'),
        assets: p('أضف أصلاً', 'Add an asset'),
        connections: p('أضف وصلة', 'Add a connection'),
        controls: p('أضف ضابطاً خاصاً بكم', 'Add a control of your own'),
        exceptions: p('أضف استثناء', 'Add an exception'),
        evidence: p('أضف دليلاً', 'Add evidence'),
        risks: p('أضف خطراً', 'Add a risk'),
      },
      empty: {
        entries: p('لا توجد نقطة دخول بعد.', 'No entry points yet.'),
        assets: p('ابدأ بأهم ما عندكم: بيانات العملاء مثلاً.', 'Start with what matters most, such as customer data.'),
        connections: p(
          'اكتب كيف يصل أحد من الإنترنت إلى أول أصل، ثم منه إلى الذي بعده.',
          'Write how someone gets from the internet to the first asset, then from there to the next.',
        ),
        controls: p('لا توجد ضوابط بعد.', 'No controls yet.'),
        exceptions: p('لا يوجد استثناء مسجل.', 'No exceptions recorded.'),
        evidence: p('لا يوجد دليل بعد.', 'No evidence yet.'),
        risks: p(
          'لا توجد مخاطر بعد. لا تغيّر المخاطر الطرق، لكن التقرير يقارنها بها.',
          'No risks yet. They change no path, but the report compares them with the paths.',
        ),
      },
      unnamed: p('بلا اسم', 'No name yet'),
      openRecord: p('عدّل', 'Edit'),
      closeRecord: p('تم', 'Done'),
      remove: p('احذف', 'Delete'),
      removed: (name: string, others: number) =>
        p(
          `حُذف «${name}»${others ? ` ومعه ${plural(others, { one: 'سجل واحد مرتبط به', two: 'سجلان مرتبطان به', few: '# سجلات مرتبطة به', many: '# سجلاً مرتبطاً به', other: '# سجل مرتبط به' }, { one: '', other: '' })}` : ''}.`,
          `Deleted “${name}”${others ? ` and ${others === 1 ? 'one record' : `${others} records`} that depended on it` : ''}.`,
        ),
      undo: p('تراجع', 'Undo'),
      goTo: p('اذهب إليها', 'Go to them'),
      more: p('خانات إضافية', 'More fields'),
      otherWay: p('طريقة أخرى، اكتبها', 'Another way, write it'),
      takeOut: (name: string) => p(`أزل ${name}`, `Remove ${name}`),
      next: p('التالي', 'Next'),
      previous: p('السابق', 'Back'),
      choose: p('اختر', 'Choose'),
      all: p('الكل', 'All'),
      addControl: p('أضف ضابطاً', 'Add a control'),
      barriers: p('توقف حركة المهاجم', 'Can stop an attacker'),
      organisational: p('تنظيمية، لا توقف الحركة', 'Organisational, cannot stop movement'),
      yours: p('الخاصة بكم', 'Your own'),
      usedTitle: p('ضوابط تغيّر نتيجتك', 'Controls that change your result'),
      usedAbout: p(
        'هذه هي المكتوبة على وصلاتك. حدد حالة كل واحد منها كما هو في الواقع.',
        'These are the ones on your connections. Set each to where it really stands.',
      ),
      restTitle: p('بقية ضوابط الملحق A', 'The rest of Annex A'),
      restAbout: p(
        'لا تغيّر الطرق، لكنها تكمل بيان التطبيق والنسبة في التقرير.',
        'They change no path, but they complete the statement and the percentage in the report.',
      ),
      themes: {
        5: p('الضوابط التنظيمية', 'Organisational controls'),
        6: p('ضوابط الأشخاص', 'People controls'),
        7: p('الضوابط المادية', 'Physical controls'),
        8: p('الضوابط التقنية', 'Technological controls'),
      },
      proof: p('أضف دليلاً أنه يعمل', 'Add evidence that it works'),
      bareTitle: p('ضوابط مطبّقة وبلا دليل', 'Implemented, with no evidence'),
      bareAbout: p('اضغط أي ضابط لتضيف دليله.', 'Press a control to add its evidence.'),
      keep: p(
        'ما تكتبه يبقى في هذه الصفحة وحدها، ويضيع إذا أغلقتها. احفظه ملفاً لترجع إليه.',
        'What you write stays in this page only, and is gone when you close it. Save it as a file to come back to.',
      ),
      saved: p('حُفظت آخر نسخة على جهازك.', 'The latest version is saved on your computer.'),
      folderTitle: p('ملفاتك على جهازك', 'Your files are on your computer'),
      folderAbout: (name: string) =>
        p(
          `عدّل الملفات في المجلد ${isolate(name)} ثم ارجع إلى هنا، والنتيجة تتحدث وحدها.`,
          `Change the files in the folder ${isolate(name)} and come back: the result updates by itself.`,
        ),
      copy: p('عدّل نسخة منها هنا', 'Edit a copy here'),
      place: (sheet: string, line: number) => p(`${sheet}، الصف ${line}`, `${sheet}, row ${line}`),
      under: (sheet: string) => p(`في ${sheet}`, `Under ${sheet}`),
      record: (sheet: string, name: string) => p(`في ${sheet}: ${name}`, `Under ${sheet}: ${name}`),
      way: (from: string, to: string) => p(`${from} ← ${to}`, `${from} → ${to}`),
      loading: p('لحظة...', 'One moment...'),
    },
    paper: {
      guide: p('كيف تعبّئ هذا الملف', 'How to fill this in'),
      intro: p(
        'هذه سجلات الـISMS في ثمانية جداول. عبّئها، ثم ارفق الملف في صفحة «شركتك» في موقع SOACUT لترى هل بقي طريق مفتوح.',
        'These are the records of an ISMS in eight tables. Fill them in, then attach the file under “Your company” on the SOACUT site to see whether a path is still open.',
      ),
      sheet: p('الجدول', 'Table'),
      holds: p('ماذا تكتب فيه', 'What goes in it'),
      rulesTitle: p('قبل أن تبدأ', 'Before you start'),
      rules: [
        [
          p('الترتيب', 'Order'),
          p(
            'الشركة، ثم الأصول، ثم الوصلات، ثم الضوابط. والبقية إذا كانت عندكم.',
            'The company, then assets, connections, and controls. The rest if you have them.',
          ),
        ],
        [
          p('النجمة *', 'The star *'),
          p('العمود الذي عليه نجمة لا بد أن يُعبّأ.', 'A column with a star must be filled in.'),
        ],
        [
          p('أكثر من اسم', 'More than one'),
          p(
            'إذا احتاجت الخانة أكثر من اسم أو رقم فاكتب بينها فاصلة.',
            'If a cell needs more than one name or number, put commas between them.',
          ),
        ],
        [p('التاريخ', 'Dates'), p('ميلادي، ويُكتب هكذا: \u200e2027-01-31', 'Written like this: 2027-01-31')],
        [
          p('العناوين', 'Headings'),
          p(
            'لا تغيّر عناوين الأعمدة، لأن الموقع يقرأ الجداول بها.',
            'Leave the column headings as they are. The site reads the tables by them.',
          ),
        ],
        [
          p('مثال معبّأ', 'A filled-in example'),
          p(
            'نزّل «الشركة الوهمية كاملة» من صفحة «شركتك» لترى كل خانة كيف تُكتب.',
            'Download “The full fictional company” under “Your company” to see how every cell is written.',
          ),
        ],
      ],
      several: p('إذا كانت أكثر من واحد فاكتب بينها فاصلة', 'If there are several, put commas between them'),
      lists: p('قوائم', 'Lists'),
      all: p('الكل', 'All'),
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
      add: p('أضفه إلى بياناتك', 'Add it to your data'),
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
        'هذا كل ما يقرأه SOACUT عن الشركة، ومع كل سجل مكانه في الملفات.',
        'This is all SOACUT reads about the company, and every record shows its place in the files.',
      ),
      made: p(
        'هذا كل ما يقرأه SOACUT عن شركتك. لتغيير سجل افتح «البيانات».',
        'This is all SOACUT reads about your company. To change a record, open “Data”.',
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
      ...words(WORDS.result),
      claims: {
        supported: p('له سند', 'Backed'),
        unsupported: p('بلا سند', 'No proof'),
        contradicted: p('يخالف السجلات', 'Contradicted'),
      },
      types: words(WORDS.type),
      classifications: words(WORDS.classification),
      treatments: words(WORDS.treatment),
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
      privacy: p(
        'ملفاتك تبقى داخل متصفحك. لا يوجد سيرفر يستقبلها، وتختفي عند إغلاق الصفحة.',
        'Your files stay inside your browser. No server receives them, and they are gone when you close the page.',
      ),
      files: p('اختر الملفات', 'Choose the files'),
      folder: p('اختر المجلد', 'Choose the folder'),
      drop: p('أو اسحبها إلى هنا', 'Or drop them here'),
      problems: p('أصلح هذه أولاً، ثم ارفق الملفات من جديد', 'Fix these first, then attach the files again'),
      fixHere: p('أصلحها هنا في الموقع', 'Fix them here on the site'),
      tooBig: p(
        'الحجم أكبر من 5 ميجابايت. اختر ملفات الـISMS فقط.',
        'That is larger than 5 MB. Choose only the ISMS files.',
      ),
      notFound: p(
        'لم نجد جداول القالب ولا ملفات الـISMS فيما اخترته. نزّل القالب وعبّئه، أو اختر مجلد الـISMS نفسه.',
        'There are no template tables or ISMS files in what you chose. Download the template and fill it in, or pick the ISMS folder itself.',
      ),
      otherFormat: p(
        'هذه الصيغة لا تُقرأ هنا. احفظ الملف من برنامجه بصيغة ‎.xlsx أو ‎.docx أو ‎.csv ثم ارفقه.',
        'This format cannot be read here. Save the file as .xlsx, .docx, or .csv from its program, then attach it.',
      ),
      broken: p(
        'الملف تالف أو لم يكتمل. افتحه في برنامجه واحفظه من جديد، ثم ارفقه.',
        'The file is damaged or incomplete. Open it in its program, save it again, then attach it.',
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
    lost: {
      title: p('تعذر تحميل جزء من الموقع', 'A part of the site could not be loaded'),
      about: p(
        'تأكد من اتصالك بالإنترنت ثم حدّث الصفحة. ما كتبته هنا يبقى.',
        'Check your connection, then refresh the page. What you wrote here stays.',
      ),
      refresh: p('حدّث الصفحة', 'Refresh the page'),
    },
    limits: p(
      'SOACUT يقرأ السجلات فقط. «مغلق» تعني أن السجلات لا تُظهر طريقاً، ولا تعني أن الشركة لا تُخترق.',
      'SOACUT only reads records. “Closed” means the records show no path, not that the company cannot be breached.',
    ),
  }
}
export type Strings = ReturnType<typeof strings>

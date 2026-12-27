import { counted, type Lang } from '@soacut/core'

/** The page that asks for the language. It comes before the answer, so its words do not depend on it. */
export const LANGUAGE = {
  ask: 'Choose your language / اختر اللغة',
  askInEnglish: 'Choose your language',
  english: 'English',
  arabic: 'العربية',
  arabicTurned: 'العربية (إذا كان السطر الذي فوق مقلوباً)',
}
/** Every word of the home screen, in both languages. Statuses, reasons, verdicts, and fixes come from messages() in the core. */
export function texts(lang: Lang) {
  const p = (ar: string, en: string): string => (lang === 'ar' ? ar : en),
    { changes, controls, places, plural } = counted(lang)
  /** Keeps a folder path in its own order inside Arabic text. */
  const isolate = (text: string) => (lang === 'ar' ? `\u2066${text}\u2069` : text)
  return {
    tagline: p(
      'يكشف الطريق الذي تتركه سجلات الـISO 27001 مفتوحاً للمهاجم',
      'Finds the way in that your own ISO 27001 records leave open',
    ),
    asOf: (date: string) => p(`بتاريخ ${date}`, `as of ${date}`),
    back: p('رجوع', 'Back'),
    place: (file: string, line: number) => p(`${file}، السطر ${line}`, `${file}, line ${line}`),
    keys: {
      move: p('تنقّل', 'move'),
      choose: p('اختيار', 'choose'),
      back: p('رجوع', 'back'),
      quit: p('خروج', 'quit'),
      type: p('اكتب للبحث', 'type to search'),
      none: p('لا توجد نتائج', 'Nothing matches'),
      scroll: p('مرّر إلى الأعلى لترى البداية', 'scroll up to see the start'),
    },
    command: (text: string) => p(`الأمر نفسه: ${isolate(text)}`, `The same as a command: ${text}`),
    menu: {
      result: [
        p('النتيجة', 'See the result'),
        p('أي الأهداف يصل إليه المهاجم، وكيف', 'Which targets an attacker reaches, and how'),
      ],
      exception: [
        p('جرّب استثناء', 'Try an exception'),
        p('ماذا يفتح، قبل أن يوافق عليه أحد', 'What it would open, before anyone approves it'),
      ],
      timeline: [
        p('الجدول الزمني', 'Timeline'),
        p('ما الذي يتغير عندما تنتهي التواريخ', 'What changes by itself as dates run out'),
      ],
      site: [p('افتح الموقع', 'Open the website'), p('الشركة نفسها في متصفحك', 'The same company, in your browser')],
      own: [p('استخدم شركتك', 'Use your own company'), p('ابدأ ملفاتها، أو افتحها', 'Start its files, or open them')],
      words: [
        p('معاني الكلمات', 'What the words mean'),
        p('ضابط، أصل، استثناء، دليل', 'Control, asset, exception, evidence'),
      ],
      language: [p('اللغة', 'Language'), p('English', 'العربية')],
      quit: [p('خروج', 'Quit'), ''],
    } satisfies Record<string, [string, string]>,
    result: {
      levels: {
        holds: (n: number) => p('يصمد', n === 1 ? 'holds' : 'hold'),
        unproven: () => p('غير مثبت', 'unproven'),
        fails: (n: number) => p('لا يصمد', n === 1 ? 'does not hold' : 'do not hold'),
      },
      claims: (total: number) =>
        p(
          `السجلات تقول إن ضابطاً يحمي الطريق في ${places(total)}:`,
          `The records say a control protects the way in ${places(total)}:`,
        ),
      ask: p('اختر هدفاً لترى طريقه', 'Pick a target to see its path'),
      closeAll: p('أغلق كل الأهداف معاً', 'Close every target at once'),
      follow: p('سجلات تحتاج متابعة', 'Records that need attention'),
      isolated: p('لا يوجد طريق مسجل يوصل إليه', 'No recorded path leads to it'),
      isolatedNote: p(
        'لا يوجد طريق مسجل يوصل إلى هذا الهدف. إذا كنت تتوقع غير ذلك فراجع connections.yaml.',
        'No recorded path leads to this target. If that surprises you, check connections.yaml.',
      ),
      risks: p('أرقام في سجل المخاطر لا تتفق مع الطرق', 'Risk scores that do not match the paths'),
      notes: p('تواريخ انتهت أو أوشكت', 'Dates that ran out, or are about to'),
      warnings: p('تنبيهات في ملفاتك لا توقف التحليل', 'Warnings in your files that do not stop the analysis'),
    },
    path: {
      noControl: p('لا يوجد أي ضابط على هذه الوصلة', 'No control on this connection'),
      close: p('كيف يُغلق هذا الطريق؟', 'How to close this path'),
      why: p('لماذا يصمد كل ضابط أو لا يصمد؟', 'Why each control holds or not'),
      whyAsk: p('اختر ضابطاً لترى الأسئلة الخمسة', 'Pick a control to see its five questions'),
      held: (n: number) =>
        p(
          `أضعف طريق إليه يحرسه ${controls(n)}. إذا ${n === 1 ? 'سقط' : n === 2 ? 'سقطا معاً' : 'سقطت كلها'} انفتح الطريق.`,
          `Its weakest path is held by ${controls(n)}. If ${n === 1 ? 'it falls' : 'they all fall'}, the path opens.`,
        ),
      result: p('النتيجة', 'Result'),
      reason: p('السبب', 'Why'),
      substitute: p('الضابط البديل', 'Substitute control'),
      record: (place: string) => p(`مكانه في السجلات: ${place}`, `Where it is written: ${place}`),
    },
    fixes: {
      anyOne: p('واحد من هذه يكفي. اختر واحداً لترى أثره:', 'Any one of these is enough. Pick one to see what it does:'),
      onlyOne: p('يكفي هذا التعديل. اختره لترى أثره:', 'This change is enough. Pick it to see what it does:'),
      together: (n: number) =>
        p(
          `يلزم ${changes(n)} معاً. اخترها لترى أثرها:`,
          `It takes ${changes(n)} together. Pick them to see what they do:`,
        ),
      pick: p('اختر تعديلاً لترى أثره:', 'Pick a change to see what it does:'),
      cutOpen: (n: number) =>
        p(`لإلغاء الطريق المفتوح المؤكد (${changes(n)})`, `To remove the confirmed open path (${changes(n)})`),
      closeFully: (n: number) => p(`لإغلاق الهدف تماماً (${changes(n)})`, `To close the target fully (${changes(n)})`),
      closeAll: p('أقل تعديلات تغلق كل الأهداف', 'The fewest changes that close every target'),
      approximate: p(
        'حل تقريبي، لأن الشبكة أكبر من البحث الكامل.',
        'Approximate, because the network is too large for a full search.',
      ),
      ifDone: p('إذا تم هذا:', 'If this is done:'),
      unchanged: (names: string) => p(`بدون تغيير: ${names}`, `No change: ${names}`),
      nothing: p('لا يتغير شيء في أي هدف.', 'Nothing changes for any target.'),
      real: p(
        'ملفاتك لم تتغير. ليصبح هذا حقيقياً نفّذه، ثم حدّث سجله:',
        'Your files have not changed. To make it real, do it, then update:',
      ),
    },
    exception: {
      title: p('قبل أن توافق على استثناء', 'Before you approve an exception'),
      intro: p(
        'الاستثناء يعني ألا ينطبق ضابط على أصل معيّن لفترة. اخترهما لترى هل يفتح ذلك طريقاً. ملفاتك لا تتغير.',
        'An exception means a control will not apply to an asset for a while. Pick both to see whether that opens a path. Your files do not change.',
      ),
      control: p('أي ضابط سيُستثنى؟', 'Which control will not apply?'),
      asset: (control: string) => p(`على أي أصل لن ينطبق ${control}؟`, `On which asset will ${control} not apply?`),
      onMap: p('تحرس طريقاً على الخريطة', 'Guarding a path on the map'),
      others: p('بقية الضوابط', 'Other controls'),
      none: p(
        'لا يوجد في الـSoA ضابط مطبّق يمكن تجربة استثنائه.',
        'The SoA has no implemented control to try an exception on.',
      ),
      one: (control: string, asset: string) =>
        p(`استثناء ${control} على ${asset}`, `Exception for ${control} on ${asset}`),
      with: (control: string) => p(`، والبديل ${control}`, `, with ${control} as its substitute`),
      already: (ref: string) => p(`عليه استثناء مفتوح أصلاً: ${ref}`, `It already has an open exception: ${ref}`),
      seePath: p('شاهد الطريق بعد هذا الاستثناء', 'See the path after this exception'),
      tryWith: (control: string) => p(`جرّبه مع البديل ${control}`, `Try it with ${control} as a substitute`),
      record: p('اعرضه كسجل جاهز للنسخ', 'Show it as a record to copy'),
      recordNote: p(
        'انسخه إلى آخر exceptions.yaml، ثم املأ السبب واسم من وافق.',
        'Copy it to the end of exceptions.yaml, then fill in the reason and the approver.',
      ),
      another: p('جرّب استثناء آخر', 'Try another exception'),
    },
    timeline: {
      title: p('متى يتغير الوضع؟', 'When does this change?'),
      intro: p(
        'كل دليل وكل استثناء له تاريخ انتهاء. هذا أثر كل تاريخ إذا لم يتجدد شيء.',
        'Every piece of evidence and every exception has an end date. This is what each date does if nothing is renewed.',
      ),
      nothing: p('لا يتغير أي هدف في هذه المدة.', 'No target changes in this period.'),
      show: (days: number) =>
        plural(days, { few: 'اعرض # أيام', many: 'اعرض # يوماً', other: 'اعرض # يوم' }, { other: 'Show # days' }),
      weaker: (from: number, to: number) =>
        p(`كان يحميه ${controls(from)}، ويصير ${controls(to)}`, `held by ${controls(from)}, then ${controls(to)}`),
    },
    site: {
      starting: p('يفتح الموقع...', 'Opening the website...'),
      title: p('الموقع يعمل الآن', 'The website is running'),
      opened: p(
        'انفتح في متصفحك. إذا لم ينفتح فانسخ هذا العنوان:',
        'It opened in your browser. If it did not, copy this address:',
      ),
      local: p(
        'يعمل على جهازك فقط، ولا يخرج منه شيء. عندما تعدّل ملفاتك يتحدث وحده.',
        'It runs on this computer only, and nothing leaves it. It updates by itself when you edit your files.',
      ),
      stop: p('أوقف الموقع وارجع', 'Stop the website and go back'),
      failed: (why: string) => p(`تعذر تشغيل الموقع: ${isolate(why)}`, `The website could not start: ${why}`),
    },
    own: {
      intro: p(
        'الشركة هنا سبعة ملفات نصية صغيرة في مجلد واحد. SOACUT يقرأها فقط، ولا يعدّلها ولا يرسلها.',
        'A company here is seven small text files in one folder. SOACUT only reads them. It never changes them or sends them anywhere.',
      ),
      create: p('ابدأ شركة جديدة', 'Start a new company'),
      createNote: (folder: string) =>
        p(`ينشئ المجلد ${isolate(folder)} هنا، جاهزاً للتعديل`, `Creates the folder ${folder} here, ready to edit`),
      open: (folder: string) => p(`افتح ${isolate(folder)}`, `Open ${folder}`),
      change: p('بدّل الشركة', 'Switch company'),
      now: (folder: string) => p(`المفتوح الآن: ${isolate(folder)}`, `Open now: ${folder}`),
      type: p('افتح مجلداً آخر', 'Open another folder'),
      typeNote: p('اكتب مكانه', 'Type where it is'),
      typeAsk: p(
        'اكتب مكان المجلد، أو اسحبه إلى هذه النافذة، ثم اضغط Enter',
        'Type where the folder is, or drag it into this window, then press Enter',
      ),
      example: p('ارجع إلى الشركة الوهمية', 'Go back to the fictional company'),
      openKey: p('افتح', 'open'),
      next: p('اعرض الشركة', 'Show the company'),
      created: (folder: string) => p(`أُنشئ المجلد ${isolate(folder)}`, `Created the folder ${folder}`),
      steps: [
        p(
          'افتح ملفاته السبعة بأي محرر نصوص، وعدّل الأمثلة إلى بيانات شركتك.',
          'Open its seven files in any text editor, and change the examples to your company.',
        ),
        p(
          'احفظها وارجع إلى هنا. النتيجة تُقرأ من جديد في كل مرة.',
          'Save them and come back here. The result is read again every time.',
        ),
        p(
          'إذا كان في الملفات خطأ يظهر لك الملف والسطر.',
          'If something in them is wrong, you will see the file and the line.',
        ),
      ],
      at: (path: string) => p(`مكانه: ${isolate(path)}`, `It is at ${path}`),
      notFound: (folder: string) => p(`لا يوجد مجلد هنا: ${isolate(folder)}`, `There is no folder here: ${folder}`),
      noFiles: (folder: string) => p(`لا يوجد org.yaml في ${isolate(folder)}`, `There is no org.yaml in ${folder}`),
      problems: p(
        'في الملفات أخطاء توقف التحليل. أصلحها ثم اقرأها من جديد.',
        'Errors in the files stop the analysis. Fix them, then read the files again.',
      ),
      again: p('اقرأ الملفات من جديد', 'Read the files again'),
      gone: (folder: string) =>
        p(
          `لا يوجد org.yaml في ${isolate(folder)}، وهذه هي الشركة الوهمية.`,
          `There is no org.yaml in ${folder}, so this is the fictional company.`,
        ),
      more: (n: number) => p(`وغيرها: ${n}`, `and ${n} more`),
    },
  }
}
export type Texts = ReturnType<typeof texts>

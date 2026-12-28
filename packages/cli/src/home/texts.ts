import { counted, type Lang } from '@soacut/core'
import type { Place } from '../computer.ts'
import type { Reason } from '../source.ts'

/** The page that asks for the language. It comes before the answer, so its words do not depend on it. */
export const LANGUAGE = {
  ask: 'Choose your language / اختر اللغة',
  askInEnglish: 'Choose your language',
  english: 'English',
  arabic: 'العربية',
  arabicTurned: 'العربية (إذا كان السطر الذي فوق مقلوباً)',
}
/** Every word of the menu, in both languages. Statuses, reasons, verdicts, and fixes come from messages() in the core. */
export function texts(lang: Lang) {
  const p = (ar: string, en: string): string => (lang === 'ar' ? ar : en),
    { changes, controls, places, plural } = counted(lang)
  /** Keeps a path in its own order inside Arabic text. */
  const isolate = (text: string) => (lang === 'ar' ? `\u2066${text}\u2069` : text)
  return {
    tagline: p(
      'يكشف الطريق الذي تتركه سجلات الـISO 27001 مفتوحاً للمهاجم',
      'Finds the way in that your own ISO 27001 records leave open',
    ),
    asOf: (date: string) => p(`بتاريخ ${date}`, `as of ${date}`),
    back: p('رجوع', 'Back'),
    keys: {
      move: p('تنقّل', 'move'),
      choose: p('اختيار', 'choose'),
      back: p('رجوع', 'back'),
      quit: p('خروج', 'quit'),
      type: p('اكتب للبحث', 'type to search'),
      none: p('لا توجد نتائج', 'Nothing matches'),
      scroll: p('مرّر إلى الأعلى لترى البداية', 'scroll up to see the start'),
    },
    /** What the commands say, next to the menu. */
    command: {
      noFolder: (path: string) =>
        p(
          `المجلد غير موجود: ${path}. أنشئ واحداً بـ: soacut init ${path}`,
          `Folder not found: ${path}. Create one with: soacut init ${path}`,
        ),
      several: (path: string) =>
        p(`في ${path} أكثر من شركة. اختر واحدة منها:`, `There is more than one company in ${path}. Name one of them:`),
      from: (files: string[]) => p(`قُرئت من: ${files.join('، ')}`, `Read from: ${files.join(', ')}`),
    },

    // ---------- The first page, and how to use the tool ----------
    home: {
      steps: [
        p(
          'عبّئ سجلات شركتك في ملف Excel. تأخذ ملفاً جاهزاً من هنا.',
          'Fill in your company’s records in Excel. You get a ready file here.',
        ),
        p(
          'أعطه لـSOACUT: اختره من القائمة، أو اسحبه إلى هذه النافذة.',
          'Give it to SOACUT: pick it from the menu, or drag it into this window.',
        ),
        p(
          'شاهد هل بقي للمهاجم طريق إلى أهم ما عندك، وكيف تغلقه.',
          'See if a path to what matters most is still open, and how to close it.',
        ),
      ],
      mine: p('افتح شركتك', 'Open your company'),
      counts: (open: number, unproven: number, closed: number) =>
        [
          open ? p(`${open} مفتوح`, `${open} open`) : '',
          unproven ? p(`${unproven} غير مثبت`, `${unproven} unproven`) : '',
          closed ? p(`${closed} مغلق`, `${closed} closed`) : '',
        ]
          .filter(Boolean)
          .join(p('، ', ', ')),
      toFix: p('في ملفها ما يحتاج إصلاحاً', 'its file needs fixing'),
      gone: p('لم يعد ملفها في مكانه', 'its file is no longer there'),
      test: p('اختبر شركتك', 'Test your company'),
      testOther: p('اختبر شركة أخرى', 'Test another company'),
      testNote: p('بملف عندك، أو بملف جاهز تعبّئه', 'With a file you have, or a ready one to fill in'),
      example: p('شاهد مثالاً', 'See an example'),
      exampleNote: p('نتيجة كاملة لشركة وهمية', 'The full result of a fictional company'),
      how: p('طريقة الاستخدام', 'How to use it'),
      howNote: p('الفكرة، ومعنى النتيجة، والمفاتيح', 'The idea, what the result means, and the keys'),
      language: p('اللغة', 'Language'),
      languageNote: p('English', 'العربية'),
      quit: p('خروج', 'Quit'),
    },
    how: {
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
      result: p('ماذا تعني النتيجة؟', 'What does the result mean?'),
      open: p('للمهاجم طريق إلى الهدف، ولا ضابط يوقفه', 'An attacker has a path, and no control stops it'),
      unproven: p('قد يكون محمياً، لكن لا دليل ساري على ذلك', 'It may be protected, but no valid evidence shows it'),
      closed: p('كل طريق إليه عليه ضابط يصمد', 'A control holds on every path to it'),
      keys: p('المفاتيح', 'The keys'),
      key: {
        move: p('تنقّل بين الاختيارات', 'move between the choices'),
        choose: p('افتح الاختيار الأخضر', 'open the green choice'),
        back: p('ارجع خطوة', 'go one step back'),
        quit: p('اخرج من البرنامج', 'leave the tool'),
      },
      private: p(
        'يقرأ ملفاتك فقط. لا يعدّلها، ولا يرسلها، ولا يفحص الشبكة.',
        'It only reads your files. It does not change them, send them anywhere, or scan the network.',
      ),
      words: p('معاني الكلمات', 'What the words mean'),
      wordsNote: p('ضابط، أصل، استثناء، دليل', 'Control, asset, exception, evidence'),
    },

    // ---------- Giving it a company ----------
    own: {
      title: p('اختبر شركتك', 'Test your company'),
      ask: p('هل عندك ملف فيه سجلات شركتك؟', 'Do you have a file with your company’s records?'),
      yes: p('نعم، عندي ملف أو مجلد', 'Yes, I have a file or a folder'),
      yesNote: p('Excel أو Word أو CSV أو YAML أو ZIP', 'Excel, Word, CSV, YAML, or ZIP'),
      no: p('لا، أعطني ملفاً أعبّئه', 'No, give me one to fill in'),
      noNote: p('ملف Excel جاهز، فيه شرح كل خانة', 'A ready Excel file that explains every cell'),
    },
    where: {
      title: p('أين الملف أو المجلد؟', 'Where is the file or folder?'),
      drag: p(
        'أسهل طريقة: اسحبه بالفأرة إلى هذه النافذة، ويُفتح مباشرة. أو اختره من هنا.',
        'The easiest way: drag it into this window with the mouse, and it opens at once. Or pick it here.',
      ),
      companies: p('ملفات فيها سجلات شركة', 'Files with the records of a company'),
      newest: p('أحدث ملفاتك', 'Your newest files'),
      holds: p('فيه سجلات شركة', 'has company records'),
      look: p('أو ابحث عنه في', 'Or look for it in'),
      place: {
        desktop: p('سطح المكتب', 'Desktop'),
        downloads: p('التنزيلات', 'Downloads'),
        documents: p('المستندات', 'Documents'),
        here: p('هذا المجلد', 'This folder'),
      } satisfies Record<Place | 'here', string>,
      type: p('اكتب مكانه', 'Type where it is'),
      typeAsk: p('اكتب مكان الملف أو المجلد، ثم اضغط Enter', 'Type where the file or folder is, then press Enter'),
      typeKey: p('افتح', 'open'),
      today: p('اليوم', 'today'),
      yesterday: p('أمس', 'yesterday'),
      whole: p('اقرأ هذا المجلد كاملاً', 'Read this whole folder'),
      wholeNote: p('يجمع ملفات الشركة التي فيه', 'Takes every file of the company in it'),
      up: p('المجلد الذي فوقه', 'The folder above it'),
      files: p('ملفات يقرأها SOACUT', 'Files that SOACUT can read'),
      folders: p('مجلدات', 'Folders'),
      none: p('لا يوجد هنا ملف يقرأه SOACUT.', 'There is no file here that SOACUT can read.'),
      closed: p('لا يمكن فتح هذا المجلد.', 'This folder cannot be opened.'),
    },
    several: {
      title: p('هنا أكثر من شركة', 'There is more than one company here'),
      ask: p('أيها تفتح؟', 'Which one do you want to open?'),
      more: (n: number) => p(`و${n} غيره`, `and ${n} more`),
    },
    /** Why a file could not be read, and what to do about it. */
    cannot: {
      missing: (path: string) => p(`لا يوجد شيء هنا: ${isolate(path)}`, `There is nothing here: ${path}`),
      empty: (path: string) =>
        p(
          `الملف فارغ: ${isolate(path)}. إذا كان مفتوحاً في برنامجه فاحفظه أولاً.`,
          `The file is empty: ${path}. If it is open in its program, save it first.`,
        ),
      locked: (path: string) =>
        p(
          `تعذر فتح ${isolate(path)}. قد يكون برنامج آخر يستخدمه الآن، فأغلقه ثم حاول مرة أخرى.`,
          `${path} could not be opened. Another program may be using it now. Close it there, then try again.`,
        ),
      noFiles: (path: string) =>
        p(
          `لا يوجد في ${isolate(path)} ملف فيه سجلات شركة. اختر المجلد الذي فيه الملف، أو خذ ملفاً جاهزاً وعبّئه.`,
          `No file in ${path} has the records of a company. Pick the folder that has the file, or take a ready one and fill it in.`,
        ),
      tooMany: (path: string) =>
        p(
          `في ${isolate(path)} ملفات كثيرة جداً. اختر مجلد الشركة وحده، أو ملفها نفسه.`,
          `There are too many files in ${path}. Pick the company’s own folder, or its file.`,
        ),
      mixed: () =>
        p('اختر مجلداً واحداً، أو ملفات فقط، وليس الاثنين معاً.', 'Pick one folder, or only files, not both together.'),
      tooBig: (path: string) =>
        p(
          `حجم ${isolate(path)} أكبر من 5 ميجابايت. اختر ملف السجلات وحده.`,
          `${path} is larger than 5 MB. Pick only the file with the records.`,
        ),
      notFound: (path: string) =>
        p(
          `ليست في ${isolate(path)} جداول السجلات. خذ الملف الجاهز وانقل بياناتك إليه، لأن الجداول تُعرف بعناوين أعمدتها.`,
          `${path} does not have the tables of the records. Take the ready file and move your data into it, because the tables are known by their column headings.`,
        ),
      otherFormat: (path: string) =>
        p(
          `هذه الصيغة لا تُقرأ: ${isolate(path)}. افتح الملف في برنامجه واحفظه بصيغة xlsx أو docx أو csv.`,
          `This format cannot be read: ${path}. Open the file in its program and save it as xlsx, docx, or csv.`,
        ),
      broken: (path: string) =>
        p(
          `الملف تالف أو لم يكتمل: ${isolate(path)}. افتحه في برنامجه واحفظه من جديد.`,
          `The file is damaged or incomplete: ${path}. Open it in its program and save it again.`,
        ),
      protected: (path: string) =>
        p(
          `الملف عليه كلمة مرور: ${isolate(path)}. افتحه في برنامجه واحفظ نسخة منه بلا كلمة مرور.`,
          `The file has a password: ${path}. Open it in its program and save a copy without one.`,
        ),
      lostLetters: (path: string) =>
        p(
          `ضاعت الحروف العربية في ${isolate(path)} عند حفظه بصيغة CSV. ارجع إلى ملف Excel الأصلي واحفظه بصيغة xlsx، أو بصيغة CSV UTF-8.`,
          `The Arabic letters in ${path} were lost when it was saved as CSV. Go back to the original in Excel and save it as xlsx, or as CSV UTF-8.`,
        ),
      severalInside: (path: string) =>
        p(
          `في ${isolate(path)} أكثر من شركة. فك ضغطه، ثم اختر ملف شركة واحدة.`,
          `${path} holds more than one company. Unpack it, then pick the file of one company.`,
        ),
    } satisfies Record<Reason, (path: string) => string>,
    /** A file next to the ones that the company was read from. */
    leftOut: {
      tooBig: p(
        'لم يُقرأ هذا الملف، لأن حجمه أكبر من 5 ميجابايت',
        'This file was not read, because it is larger than 5 MB',
      ),
      broken: p('لم يُقرأ هذا الملف، لأنه تالف', 'This file was not read, because it is damaged'),
      protected: p('لم يُقرأ هذا الملف، لأن عليه كلمة مرور', 'This file was not read, because it has a password'),
      lostLetters: p(
        'لم يُقرأ هذا الملف، لأن حروفه العربية ضاعت عند حفظه',
        'This file was not read, because its Arabic letters were lost when it was saved',
      ),
      other: (tables: string) =>
        p(
          `لم يُقرأ هذا الملف، لأن الشركة مكتوبة كاملة في غيره. وفيه: ${tables}`,
          `This file was not read, because the company is whole without it. It holds: ${tables}`,
        ),
    },
    stuck: {
      title: p('لم تُقرأ الشركة', 'The company could not be read'),
      other: p('اختر ملفاً آخر', 'Pick another file'),
      again: p('حاول مرة أخرى', 'Try again'),
      make: p('خذ ملفاً جاهزاً تعبّئه', 'Take a ready file to fill in'),
    },
    problems: {
      title: (n: number) =>
        plural(
          n,
          {
            one: 'بقي إصلاح واحد في ملفك، ثم تظهر النتيجة',
            two: 'بقي إصلاحان في ملفك، ثم تظهر النتيجة',
            few: 'بقيت # إصلاحات في ملفك، ثم تظهر النتيجة',
            many: 'بقي # إصلاحاً في ملفك، ثم تظهر النتيجة',
            other: 'بقي # إصلاح في ملفك، ثم تظهر النتيجة',
          },
          {
            one: 'One thing to fix in your file, then the result appears',
            other: '# things to fix in your file, then the result appears',
          },
        ),
      how: p(
        'افتح الملف وأصلحها واحفظه. يُقرأ هنا من جديد وحده.',
        'Open the file, fix them, and save it. It is read again here by itself.',
      ),
      open: p('افتح الملف', 'Open the file'),
      openFolder: p('افتح المجلد', 'Open the folder'),
      again: p('اقرأه من جديد', 'Read it again'),
      more: (n: number) => p(`وغيرها: ${n}`, `and ${n} more`),
    },
    make: {
      title: p('ملف جاهز تعبّئه', 'A ready file to fill in'),
      intro: p(
        'ملف Excel فيه الأنظمة المعتادة والطرق بينها. تفتحه وتغيّر ما يختلف عندك.',
        'An Excel file with the usual systems and the paths between them. You open it and change what differs.',
      ),
      ask: p('ما الأقرب لشركتك؟', 'What is closest to your company?'),
      blank: p('قالب فارغ', 'An empty template'),
      blankNote: p('الضوابط جاهزة، والبقية تكتبها أنت', 'The controls are in place, the rest is yours to write'),
      sample: p('الشركة الوهمية كاملة', 'The full fictional company'),
      sampleNote: p('معبّأة بالكامل، لترى كيف تُكتب كل خانة', 'Filled in, to see how every cell is written'),
      done: p('الملف جاهز', 'The file is ready'),
      steps: [
        p('افتحه وغيّر ما يختلف عندك. فوق كل عمود شرحه.', 'Open it and change what differs. Every column is explained.'),
        p('احفظه. لا يلزم أن تغلقه.', 'Save it. You do not have to close it.'),
        p('ارجع إلى هنا. النتيجة تظهر وحدها بعد الحفظ.', 'Come back here. The result appears by itself once you save.'),
      ],
      open: p('افتح الملف الآن', 'Open the file now'),
      show: p('اعرض النتيجة', 'Show the result'),
      failed: (why: string) => p(`تعذر حفظ الملف: ${isolate(why)}`, `The file could not be saved: ${why}`),
    },

    // ---------- The result ----------
    result: {
      levels: {
        holds: (n: number) => p('يصمد', n === 1 ? 'holds' : 'hold'),
        unproven: () => p('غير مثبت', 'unproven'),
        fails: (n: number) => p('لا يصمد', n === 1 ? 'does not hold' : 'do not hold'),
      },
      says: (percent: number) =>
        p(`على الورق ${percent}% من الضوابط مطبّقة.`, `On paper, ${percent}% of controls are in place.`),
      example: p(
        'هذا مثال على شركة وهمية، لترى كيف تظهر النتيجة.',
        'An example: a fictional company, to show you what a result looks like.',
      ),
      from: (names: string) => p(`من: ${isolate(names)}`, `From: ${names}`),
      files: (n: number, folder: string) =>
        plural(
          n,
          {
            few: `من # ملفات في ${isolate(folder)}`,
            many: `من # ملفاً في ${isolate(folder)}`,
            other: `من # ملف في ${isolate(folder)}`,
          },
          { other: `From # files in ${folder}` },
        ),
      partly: p(
        'لم يُقرأ كل شيء. التفاصيل في «سجلات تحتاج متابعة».',
        'Not everything was read. See “Records that need attention”.',
      ),
      nothingApplied: (table: string) =>
        p(
          `لم يُكتب أي ضابط مطبّق بعد. اكتب ما طبّقتموه فعلاً في «${table}».`,
          `No control is marked as in place yet. Mark the ones you have in “${table}”.`,
        ),
      claims: (total: number) =>
        p(
          `يُفترض أن يوقف المهاجم ضابط في ${places(total)}. عند التحقق:`,
          `A control should stop the attacker in ${places(total)}. When checked:`,
        ),
      ask: p('اختر هدفاً لترى طريق المهاجم إليه', 'Pick a target to see the attacker’s path to it'),
      closeAll: p('أغلق كل الأهداف معاً', 'Close every target at once'),
      follow: p('سجلات تحتاج متابعة', 'Records that need attention'),
      report: p('احفظ التقرير', 'Save the report'),
      reportNote: p('ملف Word تشاركه مع غيرك', 'A Word file to share'),
      tools: p('أدوات أخرى', 'More tools'),
      toolsNote: p('استثناء، جدول زمني، موقع', 'Exception, timeline, website'),
      isolated: p('لا يوجد طريق مسجل إليه', 'No recorded path to it'),
      isolatedNote: p(
        'لا يوجد طريق مسجل يوصل إلى هذا الهدف. إذا كنت تتوقع غير ذلك فراجع الوصلات في ملفك.',
        'No recorded path leads to this target. If that surprises you, check the connections in your file.',
      ),
      risks: p('أرقام في سجل المخاطر لا تتفق مع الطرق', 'Risk scores that do not match the paths'),
      notes: p('تواريخ انتهت أو أوشكت', 'Dates that ran out, or are about to'),
      warnings: p('تنبيهات في ملفاتك لا توقف التحليل', 'Warnings in your files that do not stop the analysis'),
    },
    report: {
      done: p('حُفظ التقرير', 'The report is saved'),
      open: p('افتح التقرير', 'Open the report'),
    },
    path: {
      reading: p(
        'كل شريط أخضر ضابط. إذا كان مقطوعاً مرّ منه المهاجم، والسبب مكتوب تحته.',
        'Green bars are controls. A cut one lets the attacker through and says why.',
      ),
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
      record: (place: string) => p(`مكانه في ملفك: ${place}`, `Where it is in your file: ${place}`),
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
      trial: p('هذه تجربة فقط، وملفك لم يتغير.', 'This is only a trial. Your file has not changed.'),
    },
    write: {
      title: p('ماذا أكتب في ملفي بعد تنفيذه؟', 'What to write in the file once it is done'),
      note: p('خانة بخانة', 'Cell by cell'),
      intro: p(
        'نفّذ التعديل عندكم أولاً، ثم اكتب هذا في الملف واحفظه.',
        'Make the change for real first. Then write this in the file and save it.',
      ),
      added: (row: boolean) => (row ? p('صف جديد', 'a new row') : p('سجل جديد', 'a new record')),
      guard: p(
        'رقم ضابط يمنع أو يكشف، ويكون مطبّقاً وله دليل',
        'The number of a control that blocks or detects, in place and with evidence',
      ),
      measured: (target: number | undefined) =>
        target === undefined
          ? p('الوقت الذي قِستموه', 'The time you measured')
          : p(`الوقت الذي قِستموه، على ألا يزيد عن ${target}`, `The time you measured, ${target} at most`),
    },

    // ---------- More tools ----------
    tools: {
      exception: p('جرّب استثناء', 'Try an exception'),
      exceptionNote: p('ماذا يفتح، قبل أن يوافق عليه أحد', 'What it would open, before anyone approves it'),
      timeline: p('الجدول الزمني', 'Timeline'),
      timelineNote: p('ما الذي يتغير عندما تنتهي التواريخ', 'What changes by itself as dates run out'),
      site: p('افتح الموقع', 'Open the website'),
      siteNote: p('الشركة نفسها في متصفحك', 'The same company, in your browser'),
    },
    exception: {
      title: p('قبل أن توافق على استثناء', 'Before you approve an exception'),
      intro: p(
        'الاستثناء يعني ألا ينطبق ضابط على أصل معيّن لفترة. اخترهما لترى هل يفتح ذلك طريقاً. ملفك لا يتغير.',
        'An exception means a control will not apply to an asset for a while. Pick both to see whether that opens a path. Your file does not change.',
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
      rowNote: (table: string) =>
        p(
          `إذا وافقتم عليه فاكتب هذا الصف في جدول «${table}»`,
          `If you approve it, write this row in the table “${table}”`,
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
        'يعمل على جهازك فقط، ولا يخرج منه شيء. عندما تحفظ ملفك يتحدث وحده.',
        'It runs on this computer only, and nothing leaves it. It updates by itself when you save your file.',
      ),
      stop: p('أوقف الموقع وارجع', 'Stop the website and go back'),
      failed: (why: string) => p(`تعذر تشغيل الموقع: ${isolate(why)}`, `The website could not start: ${why}`),
    },
  }
}
export type Texts = ReturnType<typeof texts>

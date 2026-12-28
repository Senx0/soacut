import type { Lang } from '../types.ts'

/** Where the template was taken from, because its first page says where to go back to. */
export type Desk = 'site' | 'terminal'

/** Every word inside the templates that is not a heading or a help text of a column. */
export function paper(lang: Lang, desk: Desk) {
  const p = (ar: string, en: string): string => (lang === 'ar' ? ar : en),
    site = desk === 'site'
  const rules: [name: string, text: string][] = [
    [
      p('الترتيب', 'Order'),
      p(
        'الشركة، ثم الأصول، ثم الوصلات، ثم الضوابط. والبقية إذا كانت عندكم.',
        'The company, then assets, connections, and controls. The rest if you have them.',
      ),
    ],
    [p('النجمة *', 'The star *'), p('العمود الذي عليه نجمة لا بد أن يُعبّأ.', 'A column with a star must be filled in.')],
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
      site
        ? p(
            'لا تغيّر عناوين الأعمدة، لأن الموقع يقرأ الجداول بها.',
            'Leave the column headings as they are. The site reads the tables by them.',
          )
        : p(
            'لا تغيّر عناوين الأعمدة، لأن SOACUT يقرأ الجداول بها.',
            'Leave the column headings as they are. SOACUT reads the tables by them.',
          ),
    ],
    [
      p('مثال معبّأ', 'A filled-in example'),
      site
        ? p(
            'نزّل «الشركة الوهمية كاملة» من صفحة «شركتك» لترى كل خانة كيف تُكتب.',
            'Download “The full fictional company” under “Your company” to see how every cell is written.',
          )
        : p(
            'في نافذة SOACUT اختر «اختبر شركتك» ثم «الشركة الوهمية كاملة» لترى كل خانة كيف تُكتب.',
            'In the SOACUT window choose “Test your company”, then “The full fictional company”, to see how every cell is written.',
          ),
    ],
  ]
  return {
    guide: p('كيف تعبّئ هذا الملف', 'How to fill this in'),
    intro: site
      ? p(
          'هذه سجلات الـISMS في ثمانية جداول. عبّئها، ثم ارفق الملف في صفحة «شركتك» في موقع SOACUT لترى هل بقي طريق مفتوح.',
          'These are the records of an ISMS in eight tables. Fill them in, then attach the file under “Your company” on the SOACUT site to see whether a path is still open.',
        )
      : p(
          'هذه سجلات الـISMS في ثمانية جداول. عبّئها واحفظ الملف، ثم ارجع إلى نافذة SOACUT لترى هل بقي طريق مفتوح.',
          'These are the records of an ISMS in eight tables. Fill them in and save the file, then go back to the SOACUT window to see whether a path is still open.',
        ),
    sheet: p('الجدول', 'Table'),
    holds: p('ماذا تكتب فيه', 'What goes in it'),
    rulesTitle: p('قبل أن تبدأ', 'Before you start'),
    rules,
    several: p('إذا كانت أكثر من واحد فاكتب بينها فاصلة', 'If there are several, put commas between them'),
    lists: p('قوائم', 'Lists'),
    all: p('الكل', 'All'),
  }
}
export type Paper = ReturnType<typeof paper>

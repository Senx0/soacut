import type { Lang } from './types.ts'

type Both = Record<Lang, string>
/** The words that every page uses, for someone new to this work. */
export const GLOSSARY: [word: Both, meaning: Both][] = [
  [
    { ar: 'الـSoA', en: 'SoA' },
    {
      ar: 'بيان التطبيق: جدول فيه كل ضابط أمني، وهل هو مطبّق.',
      en: 'Statement of Applicability: a table of every security control and whether it is implemented.',
    },
  ],
  [
    { ar: 'ضابط', en: 'Control' },
    {
      ar: 'إجراء يحمي الأصول، مثل التحقق من الهوية.',
      en: 'Something that protects assets, such as an identity check.',
    },
  ],
  [
    { ar: 'أصل', en: 'Asset' },
    { ar: 'أي نظام أو جهاز أو قاعدة بيانات عند الشركة.', en: 'Any system, device, or database the company has.' },
  ],
  [
    { ar: 'هدف', en: 'Target' },
    {
      ar: 'أصل مهم لا تريد الشركة أن يصل إليه مهاجم.',
      en: 'An important asset the company does not want an attacker to reach.',
    },
  ],
  [
    { ar: 'استثناء', en: 'Exception' },
    {
      ar: 'موافقة مؤقتة على ألا ينطبق ضابط على أصل.',
      en: 'A temporary approval for a control not to apply to an asset.',
    },
  ],
  [
    { ar: 'دليل', en: 'Evidence' },
    { ar: 'إثبات أن الضابط يعمل، وله تاريخ انتهاء.', en: 'Proof that a control works. It has an end date.' },
  ],
  [
    { ar: 'مفتوح', en: 'Open' },
    { ar: 'يوجد طريق إلى الهدف لا يصمد عليه أي ضابط.', en: 'There is a path to the target where no control holds.' },
  ],
  [
    { ar: 'غير مثبت', en: 'Unproven' },
    { ar: 'قد يكون مغلقاً، لكن لا يوجد دليل ساري على ذلك.', en: 'It may be closed, but no valid evidence shows it.' },
  ],
  [
    { ar: 'مغلق', en: 'Closed' },
    { ar: 'على كل طريق مسجل ضابط واحد على الأقل يصمد.', en: 'At least one control holds on every recorded path.' },
  ],
]

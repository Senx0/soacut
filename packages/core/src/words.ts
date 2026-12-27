import type { Lang } from './types.ts'

export type Word = Record<Lang, string>

/** The words for every value the files allow. The site, its forms, and the templates all use these. */
export const WORDS = {
  type: {
    network: { ar: 'شبكة', en: 'Network' },
    server: { ar: 'سيرفر', en: 'Server' },
    database: { ar: 'قاعدة بيانات', en: 'Database' },
    application: { ar: 'تطبيق', en: 'Application' },
    endpoint: { ar: 'أجهزة', en: 'Endpoints' },
    storage: { ar: 'تخزين', en: 'Storage' },
    service: { ar: 'خدمة', en: 'Service' },
  },
  classification: {
    public: { ar: 'عام', en: 'Public' },
    internal: { ar: 'داخلي', en: 'Internal' },
    confidential: { ar: 'سري', en: 'Confidential' },
    restricted: { ar: 'مقيّد', en: 'Restricted' },
  },
  status: {
    implemented: { ar: 'مطبّق', en: 'Implemented' },
    planned: { ar: 'مخطط له', en: 'Planned' },
    not_applicable: { ar: 'غير قابل للتطبيق', en: 'Not applicable' },
  },
  guard: {
    block: { ar: 'يمنع', en: 'Blocks' },
    detect: { ar: 'يكشف', en: 'Detects' },
  },
  result: {
    pass: { ar: 'ناجح', en: 'Passed' },
    fail: { ar: 'راسب', en: 'Failed' },
  },
  treatment: {
    modify: { ar: 'تخفيف', en: 'Modify' },
    accept: { ar: 'قبول', en: 'Accept' },
    avoid: { ar: 'تجنب', en: 'Avoid' },
    share: { ar: 'مشاركة', en: 'Share' },
  },
  yes: {
    yes: { ar: 'نعم', en: 'Yes' },
    no: { ar: 'لا', en: 'No' },
  },
  level: {
    1: { ar: '1 ضعيف جداً', en: '1 Very low' },
    2: { ar: '2 ضعيف', en: '2 Low' },
    3: { ar: '3 متوسط', en: '3 Medium' },
    4: { ar: '4 عالٍ', en: '4 High' },
    5: { ar: '5 عالٍ جداً', en: '5 Very high' },
  },
} as const satisfies Record<string, Record<string, Word>>
export type WordList = keyof typeof WORDS

/** What the files hold where nobody has written an owner, a reason, or a place yet. */
export const NOT_SET: Word = { ar: 'لم يُحدد', en: 'Not set' }

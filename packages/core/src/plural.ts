import type { Lang } from './types.ts'

type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }
const RULES = { ar: new Intl.PluralRules('ar'), en: new Intl.PluralRules('en') }

/** Nouns that agree with their number. Arabic has five forms: ضابط واحد، ضابطان، 3 ضوابط، 11 ضابطاً، 100 ضابط. */
export function counted(lang: Lang) {
  const plural = (n: number, ar: Forms, en: Forms): string => {
    const forms = lang === 'ar' ? ar : en
    return (forms[RULES[lang].select(n)] ?? forms.other).replace('#', String(n))
  }
  return {
    plural,
    targets: (n: number) =>
      plural(
        n,
        { one: 'هدف واحد', two: 'هدفين', few: '# أهداف', many: '# هدفاً', other: '# هدف' },
        { one: 'one target', other: '# targets' },
      ),
    changes: (n: number) =>
      plural(
        n,
        { one: 'تعديل واحد', two: 'تعديلان', few: '# تعديلات', many: '# تعديلاً', other: '# تعديل' },
        { one: 'one change', other: '# changes' },
      ),
    controls: (n: number) =>
      plural(
        n,
        { one: 'ضابط واحد', two: 'ضابطان', few: '# ضوابط', many: '# ضابطاً', other: '# ضابط' },
        { one: 'one control', other: '# controls' },
      ),
    places: (n: number) =>
      plural(
        n,
        { one: 'موضع واحد', two: 'موضعين', few: '# مواضع', many: '# موضعاً', other: '# موضع' },
        { one: 'one place', other: '# places' },
      ),
  }
}

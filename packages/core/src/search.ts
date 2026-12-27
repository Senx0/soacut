/** Compare searches through this: it ignores case, Arabic vowel marks, hamza forms, and the ة/ه and ى/ي spellings. */
export const searchKey = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')

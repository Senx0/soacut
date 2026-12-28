/** A file that was picked, with its place in the folder it came with. */
export interface Picked {
  path: string
  bytes: Uint8Array
}
/** The formats a company can be saved in. Every one of them opens again. */
export const FORMATS = ['xlsx', 'docx', 'csv', 'json', 'yaml'] as const
export type Format = (typeof FORMATS)[number]

/** Nothing larger than this is read, neither one file nor a company as a whole. */
export const LIMIT = 5 * 1024 * 1024
/** Formats that cannot be read here. Their name is enough to say so, and what to do instead. */
export const FOREIGN = /\.(xls|doc|ods|odt|pdf|txt|rtf|numbers|pages)$/i
/** Take only what may hold the records: anything called .yaml or .zip, and the other formats when they are not buried in a folder. */
export const isWanted = (path: string): boolean =>
  /(^|\/)[^/.][^/]*\.(ya?ml|zip)$/i.test(path) ||
  /^([^/]+\/)?[^/.~][^/]*\.(json|csv|tsv|xls[xm]|docx)$/i.test(path) ||
  (/^[^/.~][^/]*$/.test(path) && FOREIGN.test(path))

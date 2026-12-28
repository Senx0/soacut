import type { Format, Lang, Picked, Tables } from '@soacut/core'
import { download } from './pick.ts'

/** The code that reads and writes the formats. Most visits never need it, so it is fetched by the pages that may. */
const formats = () => import('@soacut/core/formats')
/** Fetches it ahead of the press that needs it. Without a network that press tries again. */
export const prepare = (): void => void formats().catch(() => {})

export const openPicked = async (picked: Picked[]) => {
  const code = await formats().catch(() => null)
  return code ? code.openPicked(picked) : ({ ok: false, reason: 'lost' } as const)
}
export async function saveTables(tables: Tables, format: Format, name: string, lang: Lang): Promise<void> {
  const file = (await formats()).save(tables, format, name, lang, 'site')
  download(file.name, file.bytes, file.type)
}
export async function saveReport(markdown: string, name: string, lang: Lang): Promise<void> {
  const type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  download(`${name}.docx`, (await formats()).reportFile(markdown, lang), type)
}

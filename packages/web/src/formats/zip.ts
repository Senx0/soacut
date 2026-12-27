import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

export const pack = (files: Record<string, string>): Uint8Array =>
  zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])))

export type Unpacked = { ok: true; parts: Record<string, Uint8Array> } | { ok: false; reason: 'tooBig' | 'broken' }
/** Unpacks only what is wanted. Sizes come from the headers, so an oversized archive is refused before it is unpacked. */
export function unpack(bytes: Uint8Array, wanted: RegExp, limit: number): Unpacked {
  let size = 0
  try {
    const parts = unzipSync(bytes, {
      filter: (f) => {
        if (!wanted.test(f.name)) return false
        size += f.originalSize
        return size <= limit
      },
    })
    return size > limit ? { ok: false, reason: 'tooBig' } : { ok: true, parts }
  } catch {
    return { ok: false, reason: 'broken' }
  }
}

/** The text of the parts of an Excel or Word file, or null when it is not one. They are far smaller on disk than inside. */
export function officeParts(bytes: Uint8Array, wanted: RegExp): Record<string, string> | null {
  const found = unpack(bytes, wanted, 40 * 1024 * 1024)
  return found.ok ? Object.fromEntries(Object.entries(found.parts).map(([k, v]) => [k, strFromU8(v)])) : null
}

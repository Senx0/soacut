import { strToU8, unzipSync, zipSync } from 'fflate'
import { FILES, starterFiles, type Lang } from '@soacut/core'

export interface Picked {
  path: string
  bytes: Uint8Array
}
export type Selection = { ok: true; files: Record<string, string> } | { ok: false; reason: 'tooBig' | 'notFound' }

const LIMIT = 5 * 1024 * 1024
const NAMES = new Set(FILES.map((f) => `${f}.yaml`))
const split = (path: string): [folder: string, name: string] => {
  const at = path.lastIndexOf('/')
  return [path.slice(0, at + 1), path.slice(at + 1)]
}

/** Read only what this accepts: the seven ISMS files, or a zip that may hold them. Everything else is left untouched. */
export const isWanted = (path: string): boolean => NAMES.has(split(path)[1]) || /\.zip$/i.test(path)

/** Reads at most one byte over the limit, enough for readSelection to refuse a file that is too big without loading all of it. */
const read = (items: { path: string; file: File }[]): Promise<Picked[]> =>
  Promise.all(
    items
      .filter((x) => isWanted(x.path))
      .map(async ({ path, file }) => ({ path, bytes: new Uint8Array(await file.slice(0, LIMIT + 1).arrayBuffer()) })),
  )
/** From an <input type="file">, with or without webkitdirectory. */
export const fromInput = (files: Iterable<File>): Promise<Picked[]> =>
  read([...files].map((file) => ({ file, path: file.webkitRelativePath || file.name })))

/** From files or folders dropped on the page. Folders are searched three levels deep. */
export async function fromDrop(data: DataTransfer): Promise<Picked[]> {
  // Take every entry before the first await, because the browser empties the list as soon as the event ends.
  const entries = [...data.items].map((x) => x.webkitGetAsEntry()).filter((x) => x !== null)
  const found: { path: string; file: File }[] = []
  const walk = async (entry: FileSystemEntry, depth: number): Promise<void> => {
    if (entry.isFile) {
      if (!isWanted(entry.fullPath)) return
      const file = await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no))
      found.push({ path: entry.fullPath.slice(1), file })
    } else if (depth < 3) {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      for (;;) {
        // One call returns 100 entries at most, so keep asking until it returns none.
        const batch = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no))
        if (!batch.length) break
        for (const x of batch) await walk(x, depth + 1)
      }
    }
  }
  for (const entry of entries) await walk(entry, 0)
  return read(found)
}

/** Finds the ISMS files in loose files, a chosen folder, or a zip. The folder that holds org.yaml wins, the shallowest one if there are several. */
export function readSelection(picked: Picked[]): Selection {
  const found: Picked[] = []
  let size = 0
  for (const item of picked.filter((x) => isWanted(x.path))) {
    if (!/\.zip$/i.test(item.path)) {
      size += item.bytes.length
      found.push(item)
      continue
    }
    if (item.bytes.length > LIMIT) return { ok: false, reason: 'tooBig' }
    try {
      // originalSize comes from the zip header, so an oversized archive is refused before it is unpacked.
      const inside = unzipSync(item.bytes, {
        filter: (f) => {
          if (!NAMES.has(split(f.name)[1])) return false
          size += f.originalSize
          return size <= LIMIT
        },
      })
      for (const [path, bytes] of Object.entries(inside)) found.push({ path, bytes })
    } catch {
      return { ok: false, reason: 'notFound' }
    }
  }
  if (size > LIMIT) return { ok: false, reason: 'tooBig' }
  const org = found
    .filter((x) => split(x.path)[1] === 'org.yaml')
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length)[0]
  if (!org) return { ok: false, reason: 'notFound' }
  const [folder] = split(org.path),
    utf8 = new TextDecoder()
  return {
    ok: true,
    files: Object.fromEntries(
      found.filter((x) => split(x.path)[0] === folder).map((x) => [split(x.path)[1], utf8.decode(x.bytes)]),
    ),
  }
}

export const templateZip = (lang: Lang): Uint8Array =>
  zipSync(Object.fromEntries(Object.entries(starterFiles(lang)).map(([name, text]) => [`isms/${name}`, strToU8(text)])))

export function download(name: string, data: Uint8Array | string, type: string): void {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type })),
    link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

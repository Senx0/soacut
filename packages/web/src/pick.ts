export interface Picked {
  path: string
  bytes: Uint8Array
}
/** The formats a company can be saved in. Every one of them opens here again. */
export const FORMATS = ['xlsx', 'docx', 'csv', 'json', 'yaml'] as const
export type Format = (typeof FORMATS)[number]

const LIMIT = 5 * 1024 * 1024
/** Formats that cannot be read here. Their name is enough to say so, and what to do instead. */
const FOREIGN = /\.(xls|doc|ods|odt|pdf|txt|rtf|numbers|pages)$/i
/** Take only what may hold the records: anything called .yaml or .zip, and the other formats when they are not buried in a folder. */
export const isWanted = (path: string): boolean =>
  /(^|\/)[^/.][^/]*\.(ya?ml|zip)$/i.test(path) ||
  /^([^/]+\/)?[^/.~][^/]*\.(json|csv|tsv|xls[xm]|docx)$/i.test(path) ||
  (/^[^/.~][^/]*$/.test(path) && FOREIGN.test(path))

/** Reads at most one byte over the limit, enough for openPicked to refuse a file that is too big without loading all of it. */
const read = (items: { path: string; file: File }[]): Promise<Picked[]> =>
  Promise.all(
    items
      .filter((x) => isWanted(x.path))
      .map(async ({ path, file }) => ({
        path,
        bytes: new Uint8Array(await file.slice(0, FOREIGN.test(path) ? 0 : LIMIT + 1).arrayBuffer()),
      })),
  )
/** From an <input type="file">, with or without webkitdirectory. */
export const fromInput = (files: Iterable<File>): Promise<Picked[]> =>
  read([...files].map((file) => ({ file, path: file.webkitRelativePath || file.name })))

/** From files or folders dropped on the page. Folders are searched three levels deep. */
export async function fromDrop(data: DataTransfer): Promise<Picked[]> {
  // Take everything before the first await, because the browser empties the list as soon as the event ends.
  const items = [...data.items].map((x) => ({ entry: x.webkitGetAsEntry(), file: x.getAsFile() }))
  const found: { path: string; file: File }[] = []
  const walk = async (entry: FileSystemEntry, depth: number): Promise<void> => {
    if (entry.isFile) {
      const path = entry.fullPath.slice(1)
      if (!isWanted(path)) return
      const file = await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no))
      found.push({ path, file })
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
  for (const { entry, file } of items) {
    if (entry) await walk(entry, 0)
    // A file dragged out of another program has no place in a folder.
    else if (file) found.push({ path: file.name, file })
  }
  return read(found)
}

export function download(name: string, data: Uint8Array | string, type: string): void {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type })),
    link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

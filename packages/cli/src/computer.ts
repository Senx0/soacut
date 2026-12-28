import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, extname, join, resolve } from 'node:path'
import { hidden, holdsCompany, isFolder, READABLE, statOf } from './source.ts'

// ============ Where people keep their files ============

export type Place = 'desktop' | 'documents' | 'downloads'
const ENGLISH: Record<Place, string> = { desktop: 'Desktop', documents: 'Documents', downloads: 'Downloads' }
/** The names that Windows gives them in its registry. */
const REGISTRY: Record<Place, string> = {
  desktop: 'Desktop',
  documents: 'Personal',
  downloads: '{374DE290-123F-4565-9164-39C4925E467B}',
}

/** OneDrive moves these folders, and some systems give them names in the user's language, so the system is asked. */
function windowsFolders(): Partial<Record<Place, string>> {
  const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders',
    // The first command makes the second one write names in any language.
    { stdout } = spawnSync('cmd', ['/d', '/s', '/c', `"chcp 65001>nul & reg query "${key}""`], {
      encoding: 'utf8',
      windowsHide: true,
      windowsVerbatimArguments: true,
      timeout: 3000,
    }),
    values = new Map(
      [...(stdout ?? '').matchAll(/^\s+(\S.*?)\s{2,}REG_(?:EXPAND_)?SZ\s{2,}(.*?)\s*$/gm)].map((m) => [m[1]!, m[2]!]),
    )
  return Object.fromEntries(
    (Object.keys(REGISTRY) as Place[]).flatMap((place) => {
      const path = values.get(REGISTRY[place])?.replace(/%([^%]+)%/g, (_, name: string) => process.env[name] ?? '')
      return path ? [[place, path]] : []
    }),
  )
}
function linuxFolders(): Partial<Record<Place, string>> {
  try {
    const text = readFileSync(
        join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'user-dirs.dirs'),
        'utf8',
      ),
      of = (name: string) => new RegExp(`^XDG_${name}_DIR="(.*)"`, 'm').exec(text)?.[1]?.replace('$HOME', homedir())
    return Object.fromEntries(
      Object.entries({ desktop: of('DESKTOP'), documents: of('DOCUMENTS'), downloads: of('DOWNLOAD') }).filter(
        ([, path]) => path,
      ),
    )
  } catch {
    return {}
  }
}
let found: { place: Place; path: string }[] | undefined
/** The folders of this person that exist, in the order people look in them. */
export function places(): { place: Place; path: string }[] {
  if (found) return found
  const system =
    process.platform === 'win32' ? windowsFolders() : process.platform === 'linux' ? linuxFolders() : ({} as never)
  return (found = (['desktop', 'downloads', 'documents'] as const)
    .map((place) => ({ place, path: system[place] ?? join(homedir(), ENGLISH[place]) }))
    // Without a desktop of its own, a system may call the home folder one.
    .filter(({ path }) => isFolder(path) && resolve(path) !== resolve(homedir())))
}

// ============ What is in a folder ============

export interface Entry {
  path: string
  name: string
  /** When it was last changed, in milliseconds. */
  changed: number
}
export interface Inside {
  /** Newest first. */
  files: Entry[]
  folders: Entry[]
}
/** What can be opened in a folder: files in a format that can be read, and folders. null when it may not be opened. */
export function inside(folder: string): Inside | null {
  let list
  try {
    list = readdirSync(folder, { withFileTypes: true }).filter((x) => !hidden(x.name))
  } catch {
    return null
  }
  const entries = (wanted: typeof list) =>
    wanted.map(({ name }): Entry => {
      const path = join(folder, name)
      return { path, name, changed: statOf(path)?.mtimeMs ?? 0 }
    })
  return {
    files: entries(list.filter((x) => x.isFile() && READABLE.test(x.name))).sort((a, b) => b.changed - a.changed),
    folders: entries(list.filter((x) => x.isDirectory())).sort((a, b) => a.name.localeCompare(b.name)),
  }
}
/** The ones of these files that hold a company. Only the newest are opened, and only for a moment, so nobody waits for it. */
export function companiesIn<T extends Entry>(files: T[]): T[] {
  const end = Date.now() + 500
  return files.slice(0, 20).filter((x) => Date.now() < end && holdsCompany(x.path))
}
export interface Newest {
  /** Whether these files hold companies. If none does, they are the files that were changed last. */
  companies: boolean
  files: (Entry & { place: Place })[]
}
/** What someone who has a file most likely means, wherever they keep it. */
export function newest(count: number): Newest {
  const files = places()
      .flatMap(({ place, path }) =>
        (inside(path)?.files ?? []).filter((x) => /\.(xls[xm]|docx|csv)$/i.test(x.name)).map((x) => ({ ...x, place })),
      )
      .sort((a, b) => b.changed - a.changed),
    found = companiesIn(files)
  return { companies: found.length > 0, files: (found.length ? found : files).slice(0, count) }
}

/** Changes when one of these files does. */
export const stamp = (paths: readonly string[]): string =>
  paths
    .map(statOf)
    .map((x) => (x ? `${x.mtimeMs}/${x.size}` : '-'))
    .join()

// ============ New files ============

/** Writes a file under this name, or under a free one like it. Never over a file that is already there. */
export function keep(folder: string, name: string, bytes: Uint8Array): string {
  const end = extname(name),
    start = basename(name, end)
  mkdirSync(folder, { recursive: true })
  for (let n = 1; ; n++) {
    const path = join(folder, n === 1 ? name : `${start}-${n}${end}`)
    if (existsSync(path)) continue
    writeFileSync(path, bytes, { flag: 'wx' })
    return path
  }
}
/** Opens a file, a folder, or an address with the program that this computer uses for it. */
export function launch(target: string): void {
  const [command, args, verbatim] =
    process.platform === 'win32'
      ? (['cmd', ['/d', '/s', '/c', `"start "" "${target}""`], true] as const)
      : process.platform === 'darwin'
        ? (['open', [target], false] as const)
        : (['xdg-open', [target], false] as const)
  spawn(command, args, { stdio: 'ignore', detached: true, windowsVerbatimArguments: verbatim, windowsHide: true })
    .on('error', () => {})
    .unref()
}

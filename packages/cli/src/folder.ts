import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { FILES, starterFiles, type Lang } from '@soacut/core'

/** A problem the user can fix. main prints its message and ends with its exit code. */
export class Stop extends Error {
  constructor(
    message: string,
    readonly code = 2,
  ) {
    super(message)
  }
}

export const holdsIsms = (folder: string): boolean => existsSync(join(folder, 'org.yaml'))
export function readFolder(folder: string): Record<string, string> {
  if (!existsSync(folder)) throw new Stop(`Folder not found: ${folder}. Create one with: soacut init ${folder}`)
  const names = new Set(readdirSync(folder))
  return Object.fromEntries(
    FILES.map((f) => `${f}.yaml`)
      .filter((f) => names.has(f))
      .map((f) => [f, readFileSync(join(folder, f), 'utf8')]),
  )
}
/** Writes the starter files. Never writes over files that are already there. */
export function createFolder(folder: string, lang: Lang): void {
  if (
    existsSync(folder) &&
    readdirSync(folder).some((f) => (FILES as readonly string[]).includes(f.replace('.yaml', '')))
  )
    throw new Stop(`${folder} already has ISMS files, nothing was written`)
  mkdirSync(folder, { recursive: true })
  for (const [name, text] of Object.entries(starterFiles(lang))) writeFileSync(join(folder, name), text)
}
/** A folder as it is written on screen. */
export const shown = (folder: string): string => (relative(process.cwd(), folder) || '.').replaceAll('\\', '/')

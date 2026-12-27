import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import type { Lang } from '@soacut/core'
import { createFolder, holdsIsms, readFolder, shown } from '../folder.ts'
import { serve } from '../serve.ts'
import type { World } from './home.ts'
import { loadSettings, saveSettings } from './settings.ts'

const isFolder = (path: string) => existsSync(path) && statSync(path).isDirectory()

/** The real files and folders behind the home screen. site is where the built website is. */
export function realWorld(site: string, lang?: Lang): World {
  // A company in this folder comes first, then the one opened last time.
  const here = [resolve('.'), resolve('isms')].find(holdsIsms)
  return {
    settings: { ...loadSettings(), ...(here ? { folder: here } : {}), ...(lang ? { lang } : {}) },
    save: saveSettings,
    read: (folder) =>
      folder
        ? readFolder(folder)
        : (JSON.parse(readFileSync(join(site, 'isms.json'), 'utf8')) as Record<string, string>),
    check: (folder) => (!isFolder(folder) ? 'missing' : holdsIsms(folder) ? 'ready' : 'empty'),
    nearby: () => {
      const inside = readdirSync('.', { withFileTypes: true })
        .filter((f) => f.isDirectory() && !f.name.startsWith('.') && f.name !== 'node_modules')
        .flatMap((f) => [f.name, join(f.name, 'isms')])
      return ['.', ...inside]
        .map((f) => resolve(f))
        .filter(holdsIsms)
        .slice(0, 8)
    },
    vacant: () => {
      for (let n = 1; ; n++) {
        const folder = resolve(n === 1 ? 'isms' : `isms-${n}`)
        if (!existsSync(folder)) return folder
      }
    },
    create: createFolder,
    locate: (typed) => {
      // Terminals add quotes, or a backslash before each space, to a folder that is dragged in.
      const path = typed.trim().replace(/^(['"])(.*)\1$/, '$2'),
        plain = process.platform === 'win32' ? path : path.replace(/\\(.)/g, '$1'),
        full = resolve(plain.replace(/^~(?=$|[\\/])/, homedir()))
      return basename(full) === 'org.yaml' ? dirname(full) : full
    },
    shown: (folder) => {
      const short = shown(folder)
      return short.startsWith('..') || isAbsolute(short) ? folder : short
    },
    serve: async (folder) => {
      const start = (port: number) =>
        serve({
          root: site,
          port,
          launch: true,
          ...(folder ? { own: { folder: shown(folder), files: () => readFolder(folder) } } : {}),
        })
      try {
        return await start(4173)
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw e
        return start(0) // another one is open: take any free port
      }
    },
  }
}

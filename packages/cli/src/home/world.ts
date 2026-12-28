import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import type { Lang } from '@soacut/core'
import { companiesIn, inside, keep, launch, newest, places, stamp } from '../computer.ts'
import { holdsIsms, shown } from '../folder.ts'
import { serve } from '../serve.ts'
import { filesFor, locate, readSource, statOf } from '../source.ts'
import type { World } from './home.ts'
import { loadSettings, saveSettings } from './settings.ts'

/** The real files and folders behind the menu. site is where the built website is. */
export function realWorld(site: string, lang?: Lang): World {
  // A company in this folder comes first, then the one opened last time.
  const here = [resolve('.'), resolve('isms')].find(holdsIsms)
  return {
    settings: { ...loadSettings(), ...(here ? { open: [here] } : {}), ...(lang ? { lang } : {}) },
    save: saveSettings,
    example: () => JSON.parse(readFileSync(join(site, 'isms.json'), 'utf8')) as Record<string, string>,
    read: readSource,
    locate: (typed) => {
      const source = locate(typed)
      return { source, there: source.every(statOf) }
    },
    newest: () => newest(5),
    places: () => {
      const known = places(),
        folder = resolve('.')
      return [homedir(), ...known.map((x) => x.path)].some((x) => resolve(x) === folder)
        ? known
        : [...known, { place: 'here', path: folder }]
    },
    inside,
    companiesIn,
    shown: (path) => {
      const short = shown(path)
      return short.startsWith('..') || isAbsolute(short) ? path : short
    },
    // The first folder that takes the file. A company may not let its people write to the desktop.
    keep: (name, bytes) => {
      let refused: unknown
      for (const folder of [...places().map((x) => x.path), homedir()])
        try {
          return keep(folder, name, bytes)
        } catch (e) {
          refused ??= e
        }
      throw refused
    },
    launch,
    stamp,
    serve: async (source, language) => {
      const start = (port: number) =>
        serve({
          root: site,
          port,
          launch: true,
          ...(source ? { own: { folder: source.map(shown).join(', '), files: () => filesFor(source, language) } } : {}),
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

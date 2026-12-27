import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Lang } from '@soacut/core'

/** What the home screen remembers between runs. Nothing else is ever saved. */
export interface Settings {
  lang?: Lang
  /** This terminal turns Arabic around by itself. */
  hold?: boolean
  /** The company opened last. Without one, the fictional company. */
  folder?: string
}

const file = () => {
  const base =
    process.platform === 'win32'
      ? (process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'))
      : (process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'))
  return join(base, 'soacut', 'settings.json')
}
/** Settings only save a few key presses, so a missing or broken file is not an error. */
export function loadSettings(): Settings {
  try {
    const { lang, hold, folder } = JSON.parse(readFileSync(file(), 'utf8')) as Record<string, unknown>
    return {
      ...(lang === 'ar' || lang === 'en' ? { lang } : {}),
      ...(hold === true ? { hold } : {}),
      ...(typeof folder === 'string' ? { folder } : {}),
    }
  } catch {
    return {}
  }
}
export function saveSettings(settings: Settings): void {
  try {
    mkdirSync(dirname(file()), { recursive: true })
    writeFileSync(file(), `${JSON.stringify(settings, null, 2)}\n`)
  } catch {
    // A read-only home folder: the choice holds for this run only.
  }
}

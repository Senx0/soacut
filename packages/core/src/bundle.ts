import { isMap, isScalar, parse, parseDocument, type Node } from 'yaml'
import { FILES } from './load.ts'

/** The seven files in one JSON file, with a key for each. */
export const bundleOf = (files: Record<string, string>): string =>
  `${JSON.stringify(Object.fromEntries(FILES.map((f) => [f, parse(files[`${f}.yaml`] ?? '')])), null, 2)}\n`

/**
 * The seven files out of one JSON or YAML file that holds them all, or null when it does not. Everything before a file
 * turns into spaces, so the line numbers in the problems are those of the file the person knows.
 */
export function splitBundle(text: string): Record<string, string> | null {
  const { contents, errors } = parseDocument(text),
    files: Record<string, string> = {}
  if (errors.length || !isMap(contents)) return null
  for (const { key, value } of contents.items) {
    const name = String(isScalar(key) ? key.value : key),
      range = (value as Node | null)?.range
    if (!(FILES as readonly string[]).includes(name)) continue
    files[`${name}.yaml`] = range ? text.slice(0, range[0]).replace(/[^\n]/g, ' ') + text.slice(range[0], range[1]) : ''
  }
  return Object.keys(files).length ? files : null
}

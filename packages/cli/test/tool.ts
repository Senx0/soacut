import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url)),
  TOOL = join(ROOT, 'packages/cli/dist/soacut.mjs'),
  SAMPLE = 'examples/baydar'
// The test environment may set FORCE_COLOR or GITHUB_STEP_SUMMARY, and both change the output.
const { FORCE_COLOR: _color, GITHUB_STEP_SUMMARY: _summary, ...env } = process.env
/** Runs the built tool in the project folder, without a window. */
export const soacut = (...args: string[]) => {
  const r = spawnSync(process.execPath, [TOOL, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...env, NO_COLOR: '1' },
  })
  return { code: r.status, out: r.stdout.replaceAll('\r\n', '\n').trimEnd(), err: r.stderr.trimEnd() }
}

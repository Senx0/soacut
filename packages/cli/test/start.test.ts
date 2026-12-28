import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { visual } from '../src/home/arabic.ts'
import { ROOT } from './tool.ts'

/** A project that is as small as it can be, with the two real files that start the tool. */
let folder: string
const TOOL = 'packages/cli/dist/soacut.mjs',
  at = (path: string) => join(folder, path)
function put(path: string, text: string | Buffer) {
  mkdirSync(dirname(at(path)), { recursive: true })
  writeFileSync(at(path), text)
}
/** What "npm run build" does there. */
const build = (script: string) =>
  put('package.json', JSON.stringify({ name: 'x', version: '1.0.0', scripts: { build: script } }))
function project() {
  folder = mkdtempSync(join(tmpdir(), 'soacut-start-'))
  for (const name of ['scripts/prestart.mjs', 'SOACUT.cmd']) put(name, readFileSync(join(ROOT, name)))
  put('package-lock.json', JSON.stringify({ lockfileVersion: 3, packages: { '': {} } }))
  put('examples/some.yaml', '')
  put('packages/cli/src/main.ts', 'first')
  put(
    'build.mjs',
    `import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
      mkdirSync('packages/cli/dist', { recursive: true })
      const text = readFileSync('packages/cli/src/main.ts', 'utf8')
      writeFileSync('${TOOL}', 'console.log("' + text + '", process.cwd(), process.argv.slice(2).join())')`,
  )
  build('node build.mjs')
}
beforeEach(project)
function prestart(...options: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [...options, at('scripts/prestart.mjs')], {
    encoding: 'utf8',
    cwd: tmpdir(), // it finds the project from wherever it is started
  })
  const tool = existsSync(at(TOOL)) ? /"(.*?)"/.exec(readFileSync(at(TOOL), 'utf8'))![1] : null
  return { status, out: stdout + stderr, tool }
}

describe('getting ready', () => {
  it('builds the tool the first time, and after that it opens at once', () => {
    const first = prestart()
    expect(first).toMatchObject({ status: 0, tool: 'first' })
    expect(first.out).toContain('Getting SOACUT ready')
    put('packages/cli/test/some.test.ts', 'tests are not a part of it')
    expect(prestart()).toEqual({ status: 0, out: '', tool: 'first' })
  })
  it('builds it again after an update, also when the new files are older than the tool, as in a ZIP', () => {
    prestart()
    put('packages/cli/src/main.ts', 'second')
    utimesSync(at('packages/cli/src/main.ts'), 1, 1)
    expect(prestart()).toMatchObject({ status: 0, tool: 'second' })
    expect(prestart()).toEqual({ status: 0, out: '', tool: 'second' })
  })
  it('when that fails, the tool from before opens. Without one, it says so', () => {
    build('node missing.mjs')
    const { status, out, tool } = prestart()
    expect({ status, tool }).toEqual({ status: 1, tool: null })
    expect(out).toContain('SOACUT is not ready yet')
    put(TOOL, 'console.log("before")')
    expect(prestart()).toMatchObject({ status: 0, tool: 'before' })
  })
  it('an old Node is told apart, because SOACUT.cmd helps with that', () => {
    const old = `data:text/javascript,Object.defineProperty(process.versions,'node',{value:'20.11.0'})`
    const { status, out } = prestart('--import', old)
    expect(status).toBe(3)
    expect(out).toContain('needs Node 22.12 or newer, and this is 20.11.0')
  })
})

describe('Arabic before the menu', () => {
  it('is in the order that the windows of Windows draw', () => {
    const lines = [
      ...readFileSync(join(ROOT, 'scripts/prestart.mjs'), 'utf8').matchAll(
        /say\(\s+'[^'\n]*',\s+'([^'\n]*)',\s+'([^'\n]*)'/g,
      ),
    ]
    expect(lines).toHaveLength(2)
    for (const [, arabic, drawn] of lines) expect(drawn).toBe(visual(arabic!, true, true))
    const drawn = /Unescape\(' (.*?)'\)/.exec(readFileSync(join(ROOT, 'SOACUT.cmd'), 'utf8'))![1]!
    expect(JSON.parse(`"${drawn}"`)).toBe(
      visual(
        'فك ضغط ملف ZIP أولاً: اضغط عليه بالزر الأيمن، واختر Extract All، ثم افتح SOACUT من المجلد الجديد.',
        true,
        true,
      ),
    )
  })
})

describe('SOACUT.cmd', () => {
  const text = readFileSync(join(ROOT, 'SOACUT.cmd'), 'latin1'),
    run = (...args: string[]) => {
      const { status, stdout, stderr } = spawnSync('cmd', ['/d', '/c', at('SOACUT.cmd'), ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd: folder,
        env: { ...process.env, USERPROFILE: tmpdir() },
      })
      return { status, out: stdout + stderr }
    }
  it('holds plain letters and the line ends of Windows, or Windows reads it wrong', () => {
    expect(text).toMatch(/^[\x20-\x7E\r\n]*$/)
    expect(text.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  })
  it.runIf(process.platform === 'win32')('opens the tool in the folder of the user, on what was dropped on it', () => {
    const file = join(tmpdir(), 'سجلات العيادة.xlsx')
    prestart()
    expect(run()).toEqual({ status: 0, out: `first ${tmpdir()} \n` })
    expect(run(file)).toEqual({ status: 0, out: `first ${tmpdir()} ${file}\n` })
    expect(run('typed.xlsx')).toEqual({ status: 0, out: `first ${folder} typed.xlsx\n` }) // it starts from where it was typed
  })
  it.runIf(process.platform === 'win32')('says what to do when it is opened from inside a ZIP file', () => {
    folder = mkdtempSync(join(tmpdir(), 'soacut-zip-'))
    writeFileSync(at('SOACUT.cmd'), text)
    const { status, out } = run()
    expect(status).toBe(1)
    expect(out).toMatch(/Unpack the ZIP file first[^]*SOACUT[^]*ZIP/)
  })
})

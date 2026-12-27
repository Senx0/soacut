import { spawn, spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)),
  TOOL = join(ROOT, 'packages/cli/dist/soacut.mjs'),
  SAMPLE = 'examples/baydar'
// The test environment may set FORCE_COLOR or GITHUB_STEP_SUMMARY, and both change the output.
const { FORCE_COLOR: _color, GITHUB_STEP_SUMMARY: _summary, ...env } = process.env
const soacut = (...args: string[]) => {
  const r = spawnSync(process.execPath, [TOOL, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...env, NO_COLOR: '1' },
  })
  return { code: r.status, out: r.stdout.replaceAll('\r\n', '\n').trimEnd(), err: r.stderr.trimEnd() }
}
const copy = () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'soacut-')), 'isms')
  cpSync(join(ROOT, SAMPLE), dir, { recursive: true })
  return dir
}
const golden = (name: string) =>
  readFileSync(join(ROOT, SAMPLE, 'expected', name), 'utf8')
    .replaceAll('\r\n', '\n')
    .trimEnd()

describe('the terminal tool', () => {
  it.each(['en', 'ar'])('check matches the golden file, %s', (lang) => {
    const r = soacut('check', SAMPLE, '--lang', lang)
    expect(r.out).toBe(golden(`check.${lang}.txt`))
    expect(r.code).toBe(1)
  })
  it('exit code follows --fail-on', () =>
    expect([
      soacut('check', SAMPLE, '--fail-on', 'never').code,
      soacut('check', SAMPLE, '--from', 'staff-laptops').code,
    ]).toEqual([0, 0]))
  it('json is valid and complete', () => {
    const j = JSON.parse(soacut('check', SAMPLE, '--format', 'json').out)
    expect(j).toMatchObject({ tool: 'soacut', at: '2027-01-15', soa: { percent: 100 }, fix_all: { size: 2 } })
    expect(j.targets).toHaveLength(4)
  })
  it('github: one annotation per exposed target, on the line that caused it', () => {
    const lines = soacut('check', SAMPLE, '--format', 'github').out.split('\n')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe(
      '::error file=examples/baydar/exceptions.yaml,line=1,title=Path to Payroll system is OPEN::Internet > Contractor VPN > Legacy server > Payroll system. First fix: Apply A.8.5 to Contractor VPN and close EX-01',
    )
  })
  it('explain stops at the deciding question and points to the record', () => {
    const { out } = soacut('explain', 'A.8.2@customers-db', SAMPLE)
    expect(out).toContain('4. Is its evidence passing and still valid? unproven')
    expect(out).toContain('Record: examples/baydar/evidence.yaml:65')
  })
  it('try: a harmful exception, a harmless one, and a fix', () => {
    const bad = soacut('try', SAMPLE, '--exception', 'A.8.16@backups'),
      safe = soacut('try', SAMPLE, '--exception', 'A.8.3@customers-db'),
      good = soacut('try', SAMPLE, '--fix', 'A.8.5@vpn-contractors')
    expect([bad.code, safe.code, good.code]).toEqual([1, 0, 0])
    expect(bad.out).toContain('WORSE  Backups: CLOSED -> OPEN')
    expect(safe.out).toBe('Nothing changes for any target')
    expect(good.out).toContain('BETTER  Payroll system: OPEN -> CLOSED')
    expect(soacut('try', SAMPLE, '--exception', 'A.8.22@app-server')).toMatchObject({
      code: 0,
      out: 'Nothing changes for any target\nOther assets now exposed: Application server (OPEN)',
    })
  })
  it('forecast', () =>
    expect(soacut('forecast', SAMPLE).out).toContain(
      '2027-05-01  Backups: CLOSED -> UNPROVEN (evidence EV-12 expired, exception EX-04 ran out)',
    ))
  it('diff catches a new exception and its line', () => {
    const dir = copy(),
      file = join(dir, 'exceptions.yaml')
    writeFileSync(
      file,
      `${readFileSync(file, 'utf8')}- { id: EX-07, control: A.8.16, assets: [backups], reason: x, approved_by: x, approved_on: 2027-01-10, expires_on: 2027-04-10 }\n`,
    )
    expect(soacut('diff', SAMPLE, dir)).toMatchObject({
      code: 1,
      out: expect.stringContaining('WORSE  Backups: CLOSED -> OPEN'),
    })
    expect(soacut('diff', SAMPLE, dir, '--format', 'github').out).toMatch(
      /exceptions\.yaml,line=45,title=Path to Backups is OPEN/,
    )
    expect(soacut('diff', SAMPLE, SAMPLE)).toMatchObject({ code: 0, out: 'Nothing changes for any target' })
  })
  it('init creates a working folder and never overwrites', () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'soacut-')), 'new')
    expect(soacut('init', dir).code).toBe(0)
    expect(soacut('validate', dir)).toMatchObject({ code: 0, out: 'errors: 0, warnings: 0' })
    expect(soacut('init', dir).code).toBe(2)
  })
  it('usage errors: exit 2 and a one-line message', () => {
    for (const args of [
      ['check', 'nope'],
      ['bogus'],
      ['check', '--zzz'],
      ['check', SAMPLE, '--at', '2027-02-30'],
      ['explain', 'A.8.2', SAMPLE],
      ['try', SAMPLE],
      ['check', SAMPLE, '--from', 'nope'],
      ['diff', SAMPLE],
      ['ui', SAMPLE, '--port', 'abc'],
    ]) {
      const r = soacut(...args)
      expect([args.join(' '), r.code]).toEqual([args.join(' '), 2])
      expect(r.err.split('\n')).toHaveLength(1)
    }
  })
  it('a broken file: exit 2 with the file name and line', () => {
    const dir = copy(),
      file = join(dir, 'exceptions.yaml')
    writeFileSync(file, readFileSync(file, 'utf8').replace('[vpn-contractors]', '[vpn-partners]'))
    const r = soacut('check', dir)
    expect(r.code).toBe(2)
    expect(r.err).toMatch(/exceptions\.yaml:3 {2}error {2}UNKNOWN_REF {2}Asset "vpn-partners" is not in assets\.yaml/)
  })
  it('ui serves your files to this computer only', async () => {
    const child = spawn(process.execPath, [TOOL, 'ui', SAMPLE, '--port', '0', '--no-open'], { cwd: ROOT })
    try {
      const port = await new Promise<number>((done, fail) => {
        child.stdout.on('data', (d) => {
          const m = /localhost:(\d+)/.exec(String(d))
          if (m) done(Number(m[1]))
        })
        child.stderr.on('data', (d) => fail(new Error(String(d))))
      })
      const get = (path: string, headers = {}, method = 'GET') =>
        new Promise<{ code: number; body: string }>((done, fail) => {
          const q = request({ host: '127.0.0.1', port, path, headers, method }, (r) => {
            let body = ''
            r.on('data', (d) => (body += d))
            r.on('end', () => done({ code: r.statusCode!, body }))
          })
          q.on('error', fail)
          q.end()
        })
      const isms = JSON.parse((await get('/isms.json')).body)
      expect(isms._folder).toBe(SAMPLE)
      expect(isms['org.yaml']).toContain('Baydar')
      expect((await get('/')).code).toBe(200)
      // The fictional company stays within reach next to your own.
      const example = JSON.parse((await get('/example.json')).body)
      expect([example['org.yaml'].includes('Baydar'), example._folder]).toEqual([true, undefined])
      expect((await get('/isms.json', { host: 'evil.example' })).code).toBe(403)
      expect((await get('/..%2f..%2fpackage.json')).code).toBe(404)
      expect((await get('/', {}, 'POST')).code).toBe(405)
      expect((await get('/%E0%A4%A')).code).toBe(400)
      expect((await get('/')).code).toBe(200) // a malformed address must not stop the server
      const busy = soacut('ui', SAMPLE, '--port', String(port), '--no-open')
      expect([busy.code, busy.err]).toEqual([2, `Port ${port} is already in use. Pick another one with --port`])
    } finally {
      child.kill()
    }
  })
})

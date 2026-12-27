import { strToU8, zipSync } from 'fflate'
import { expect, it } from 'vitest'
import { loadIsms } from '@soacut/core'
import { isWanted, readSelection, templateZip } from '../src/files.ts'

const file = (path: string, text = path) => ({ path, bytes: strToU8(text) })

it('accepts loose files, and a folder where other files are ignored', () => {
  expect(readSelection([file('org.yaml', 'x'), file('assets.yaml', 'y')])).toEqual({
    ok: true,
    files: { 'org.yaml': 'x', 'assets.yaml': 'y' },
  })
  expect(readSelection([file('isms/org.yaml'), file('isms/secret.pdf'), file('old/assets.yaml')])).toEqual({
    ok: true,
    files: { 'org.yaml': 'isms/org.yaml' },
  })
})
it('picks the shallowest folder that holds org.yaml', () =>
  expect(readSelection([file('isms/archive/2025/org.yaml'), file('isms/org.yaml')])).toMatchObject({
    files: { 'org.yaml': 'isms/org.yaml' },
  }))
it('the downloaded template opens again without a problem', () => {
  for (const lang of ['ar', 'en'] as const) {
    const picked = readSelection([{ path: 'isms-template.zip', bytes: templateZip(lang) }])
    expect(picked.ok && loadIsms(picked.files).problems).toEqual([])
  }
})
it('removes a byte order mark', () =>
  expect(readSelection([{ path: 'org.yaml', bytes: new Uint8Array([0xef, 0xbb, 0xbf, 0x61]) }])).toMatchObject({
    files: { 'org.yaml': 'a' },
  }))
it('refuses what it cannot use', () => {
  expect(readSelection([])).toEqual({ ok: false, reason: 'notFound' })
  expect(readSelection([file('broken.zip', 'not a zip')])).toEqual({ ok: false, reason: 'notFound' })
  expect(
    readSelection([{ path: 'bomb.zip', bytes: zipSync({ 'org.yaml': new Uint8Array(6 * 1024 * 1024) }) }]),
  ).toEqual({ ok: false, reason: 'tooBig' })
  expect([isWanted('a/org.yaml'), isWanted('a.ZIP'), isWanted('a/passwords.txt')]).toEqual([true, true, false])
})

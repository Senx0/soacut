// Runs before the menu, from npm start and from SOACUT.cmd. The first time, and after an update, it gets SOACUT ready.
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const TOOL = 'packages/cli/dist/soacut.mjs',
  MADE_FROM = 'packages/cli/dist/made-from.txt',
  LOCK = 'package-lock.json'
const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(
    `SOACUT needs Node 22.12 or newer, and this is ${process.versions.node}. Get it from https://nodejs.org`,
  )
  process.exit(3) // SOACUT.cmd opens the page that helps with this
}
process.chdir(fileURLToPath(new URL('..', import.meta.url)))

const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : '')
/** Everything that the tool is made of, as one short text. Times would not do: files from a ZIP bring theirs along. */
const sources = createHash('sha256')
for (const path of [
  ...readdirSync('.').filter((name) => name.endsWith('.json')),
  ...['packages', 'examples'].flatMap((folder) =>
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((x) => x.isFile())
      .map((x) => join(x.parentPath, x.name)),
  ),
].filter((path) => !/[\\/](dist|node_modules|test)[\\/]/.test(path)))
  sources.update(path).update(readFileSync(path))
const made = sources.digest('hex')
/** npm writes down what it installed. Only the parts for other systems are missing there, and those are optional. */
const installed = () => {
  const [wanted, there] = [LOCK, 'node_modules/.package-lock.json'].map(
    (path) => JSON.parse(read(path) || '{}').packages,
  )
  return Object.entries(wanted).every(([path, x]) => !path || x.optional || there?.[path]?.version === x.version)
}
if (!existsSync(TOOL) || read(MADE_FROM) !== made) {
  // A window of Windows draws Arabic from left to right, so there these lines are already in that order.
  const say = (english, arabic, drawn) =>
    console.log(`\n${english}\n${process.platform === 'win32' ? drawn : arabic}\n`)
  say(
    'Getting SOACUT ready. This takes a minute or two, only the first time and after an update.',
    'يجهّز SOACUT نفسه. يأخذ دقيقة أو دقيقتين، أول مرة وبعد كل تحديث فقط.',
    '.طقف ثيدحت لك دعبو ةرم لوأ ،نيتقيقد وأ ةقيقد ذخأي .هسفن SOACUT زهجي',
  )
  try {
    if (!installed()) execSync('npm ci --no-audit --no-fund --loglevel=error', { stdio: 'inherit' })
    execSync('npm run build', { stdio: 'pipe' })
    writeFileSync(MADE_FROM, made)
  } catch (e) {
    console.error(String(e.stderr || e.message).trim())
    say(
      'SOACUT is not ready yet. Check the internet connection, then open it again.',
      'لم يكتمل التجهيز. تأكد من اتصال الإنترنت، ثم افتح SOACUT مرة أخرى.',
      '.ىرخأ ةرم SOACUT حتفا مث ،تنرتنﻹا لاصتا نم دكأت .زيهجتلا لمتكي مل',
    )
    if (!existsSync(TOOL)) process.exit(1) // otherwise the version from before the update opens
  }
}

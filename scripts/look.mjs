// Pictures of every screen, in both languages, on a laptop and on a phone, to see a change with your own eyes.
// Run: npm run build, then npm run look. For some of them only: npm run look -- try terminal-path
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { browser, drawTerminal, fillIn, openSite } from './pictures.mjs'

/** The pages of the site, and their addresses. */
const SITE = {
  home: '',
  example: 'example',
  map: 'example/map',
  try: 'example/try',
  timeline: 'example/timeline',
  records: 'example/records',
  start: 'company',
  guide: 'guide',
}
/** The pages of a company that was filled in on the site, from the first template and as far as it comes. */
const OWN = {
  company: 'company',
  'data-org': 'company/data/org',
  'data-assets': 'company/data/assets',
  'data-connections': 'company/data/connections',
  'data-controls': 'company/data/controls',
  'data-exceptions': 'company/data/exceptions',
  'data-evidence': 'company/data/evidence',
  'data-risks': 'company/data/risks',
}
/** The pages of the terminal menu, and the keys that lead to them from the first page. */
const [example, mine, how] = [['down', 'enter'], ['enter'], ['down', 'down', 'enter']],
  file = [...mine, 'enter', 'enter'],
  tools = [...example, 'last', 'up', 'enter']
const TERMINAL = {
  'terminal-home': [],
  'terminal-how': how,
  'terminal-words': [...how, 'enter'],
  'terminal-own': mine,
  'terminal-where': [...mine, 'enter'],
  'terminal-folder': [...mine, 'enter', 'down', 'down', 'enter'],
  'terminal-make': [...mine, 'down', 'enter'],
  'terminal-made': [...mine, 'down', 'enter', 'enter'],
  'terminal-mine': file,
  'terminal-problems': [...mine, 'enter', 'down', 'enter'],
  'terminal-result': example,
  'terminal-path': [...example, 'down', 'enter'],
  'terminal-fixes': [...example, 'down', 'enter', 'enter'],
  'terminal-effect': [...file, 'enter', 'enter', 'enter'],
  'terminal-write': [...file, 'enter', 'enter', 'enter', 'enter'],
  'terminal-write-all': [...example, 'down', 'down', 'down', 'down', 'enter', 'enter', 'enter'],
  'terminal-why': [...example, 'down', 'enter', 'down', 'enter', 'enter'],
  'terminal-follow': [...example, 'last', 'up', 'up', 'up', 'enter'],
  'terminal-report': [...example, 'last', 'up', 'up', 'enter'],
  'terminal-tools': tools,
  'terminal-exception': [...tools, 'enter', 'enter', 'enter'],
  'terminal-record': [...tools, 'enter', 'enter', 'enter', 'last', 'up', 'up', 'enter'],
  'terminal-timeline': [...tools, 'down', 'enter'],
  'terminal-site': [...tools, 'down', 'down', 'enter'],
}
const all = [SITE, OWN, TERMINAL].flatMap(Object.keys),
  asked = process.argv.slice(2),
  unknown = asked.filter((x) => !all.includes(x))
if (unknown.length) {
  console.error(`No screen is called ${unknown.join(', ')}. Choose from: ${all.join(', ')}`)
  process.exit(2)
}
const wanted = asked.length ? asked : all
mkdirSync('look', { recursive: true })
for (const old of readdirSync('look').filter((x) => x.endsWith('.png'))) rmSync(`look/${old}`)

/** A long phone page, cut into pieces that stand side by side, so that the words stay large enough to read. */
async function phone(view, tall, path) {
  const pieces = Math.min(Math.ceil(tall / 900), 6)
  await view.setViewportSize({ width: 360, height: Math.min(tall, pieces * 900) }) // what sticks to the end of the screen moves to the end of the page
  const png = (await view.screenshot()).toString('base64'),
    sheet = await browser.newPage({ viewport: { width: pieces * 376 - 16, height: 900 }, deviceScaleFactor: 1.5 })
  const piece = (i) =>
    `<div style="flex:none;width:360px;height:900px;background:url(data:image/png;base64,${png}) 0 ${i * -900}px/360px no-repeat"></div>`
  await sheet.setContent(
    `<body style="margin:0;display:flex;gap:16px;background:#777">${Array.from({ length: pieces }, (_, i) => piece(i)).join('')}`,
  )
  await sheet.screenshot({ path })
  await sheet.close()
}

async function site(name, lang, width) {
  const problems = [],
    path = `look/${name}-${width}-${lang}.png`,
    page = SITE[name] ?? 'company'
  const view = await openSite({ lang, page, width, height: 800, scale: width < 500 ? 2 : 1, problems })
  if (OWN[name]) await fillIn(view, OWN[name])
  const [wide, tall] = await view.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ])
  if (wide > width) problems.push(`is ${wide - width} pixels wider than the screen`)
  if (width < 500) await phone(view, tall, path)
  else {
    await view.setViewportSize({ width, height: Math.min(tall, 2400) }) // the whole page, or the top of a very long one
    await view.screenshot({ path })
  }
  await view.close()
  return [path, problems]
}
async function terminal(name, lang, [columns, rows]) {
  const problems = [],
    path = `look/${name}-${columns}-${lang}.png`
  await drawTerminal({ lang, keys: TERMINAL[name], columns, rows, path, problems })
  return [path, problems]
}

const pictures = ['ar', 'en'].flatMap((lang) =>
  wanted.flatMap((name) =>
    TERMINAL[name]
      ? [
          [100, 30],
          [80, 24],
        ].map((size) => () => terminal(name, lang, size))
      : [1280, 360].map((width) => () => site(name, lang, width)),
  ),
)
let wrong = 0
// A few at a time: quicker than one after the other, and still light on the computer.
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let take = pictures.shift(); take; take = pictures.shift()) {
      const [path, problems] = await take()
      console.log(problems.length ? `${path}  PROBLEM: ${problems.join('; ')}` : path)
      wrong += problems.length
    }
  }),
)
await browser.close()
console.log(wrong ? `${wrong} problems` : 'No problems found by the script. Now open the pictures and look.')
process.exitCode = wrong ? 1 : 0

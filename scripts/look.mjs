// Pictures of every screen, in both languages, on a laptop and on a phone, to see a change with your own eyes.
// Run: npm run build, then npm run look. For some of them only: npm run look -- try terminal-path
import { mkdirSync, rmSync } from 'node:fs'
import { browser, drawTerminal, openSite } from './pictures.mjs'

const SITE = ['results', 'map', 'try', 'timeline', 'records', 'guide']
/** The pages of the terminal menu, and the keys that lead to them from the first page. */
const TERMINAL = {
  'terminal-home': [],
  'terminal-result': ['enter'],
  'terminal-path': ['enter', 'down', 'enter'],
  'terminal-exception': ['down', 'enter', 'enter', 'enter'],
  'terminal-timeline': ['down', 'down', 'enter'],
}
const all = [...SITE, ...Object.keys(TERMINAL)],
  asked = process.argv.slice(2),
  unknown = asked.filter((x) => !all.includes(x))
if (unknown.length) {
  console.error(`No screen is called ${unknown.join(', ')}. Choose from: ${all.join(', ')}`)
  process.exit(2)
}
const wanted = asked.length ? asked : all
rmSync('look', { recursive: true, force: true })
mkdirSync('look')

/** A long phone page, cut into pieces that stand side by side, so that the words stay large enough to read. */
async function phone(view, tall, path) {
  const png = (await view.screenshot({ fullPage: true })).toString('base64'),
    pieces = Math.min(Math.ceil(tall / 800), 4),
    sheet = await browser.newPage({ viewport: { width: pieces * 376 - 16, height: 800 }, deviceScaleFactor: 1.5 })
  const piece = (i) =>
    `<div style="flex:none;width:360px;height:800px;background:url(data:image/png;base64,${png}) 0 ${i * -800}px/360px no-repeat"></div>`
  await sheet.setContent(
    `<body style="margin:0;display:flex;gap:16px;background:#777">${Array.from({ length: pieces }, (_, i) => piece(i)).join('')}`,
  )
  await sheet.screenshot({ path })
  await sheet.close()
}

let wrong = 0
for (const lang of ['ar', 'en']) {
  for (const page of wanted.filter((x) => SITE.includes(x)))
    for (const width of [1280, 360]) {
      const problems = [],
        path = `look/${page}-${width}-${lang}.png`,
        view = await openSite({
          lang,
          page,
          width,
          height: 800,
          scale: width < 500 ? 2 : 1,
          problems,
        })
      const [wide, tall] = await view.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ])
      if (wide > width) problems.push(`is ${wide - width} pixels wider than the screen`)
      if (width < 500) await phone(view, tall, path)
      else {
        // The whole page, or the top of a very long one.
        await view.setViewportSize({ width, height: Math.min(tall, 1600) })
        await view.screenshot({ path, fullPage: tall < 2400 })
      }
      await view.close()
      console.log(problems.length ? `${path}  PROBLEM: ${problems.join('; ')}` : path)
      wrong += problems.length
    }
  for (const page of wanted.filter((x) => TERMINAL[x]))
    for (const [columns, rows] of [
      [100, 30],
      [80, 24],
    ]) {
      const problems = [],
        path = `look/${page}-${columns}-${lang}.png`
      await drawTerminal({ lang, keys: TERMINAL[page], columns, rows, path, problems })
      console.log(problems.length ? `${path}  PROBLEM: ${problems.join('; ')}` : path)
      wrong += problems.length
    }
}
await browser.close()
console.log(wrong ? `${wrong} problems` : 'No problems found by the script. Now open the pictures and look.')
process.exitCode = wrong ? 1 : 0

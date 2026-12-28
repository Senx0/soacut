// Takes the README pictures from the built site and from the terminal menu itself, so they always show the real thing.
// Run: npm run build, then npm run images.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32 } from 'node:zlib'
import { browser, drawTerminal, fillIn, openSite } from './pictures.mjs'

/** The pages of the site in the README files: their address on it, and how much of each one shows. */
const SITE = {
  ar: {
    results: ['example?target=payroll', 1360],
    company: ['company', 1124],
    data: ['company/data/connections', 1225],
    try: ['example/try', 1126],
  },
  en: {
    results: ['example?target=payroll', 1360],
    company: ['company', 1254],
    data: ['company/data/connections', 1225],
    map: ['example/map', 1112],
    try: ['example/try', 1154],
    timeline: ['example/timeline', 1020],
    records: ['example/records/exceptions', 1100],
  },
}
/** Where GitHub publishes the site of this repository, as it stands in the address bar. */
const [OWNER, NAME] = JSON.parse(readFileSync('package.json', 'utf8')).repository.replace('github:', '').split('/'),
  ADDRESS = `${OWNER.toLowerCase()}.github.io/${NAME}`
/** The moving picture: the keys that are pressed, one step at a time, and how long each page stays, in seconds. */
const DEMO = [
  [[], 3.5],
  [['down', 'enter'], 2.5],
  [['down'], 1.5],
  [['enter'], 5],
  [['enter'], 3],
  [['enter'], 4.5],
]
const names = []
mkdirSync('docs/images', { recursive: true })

/** Rounds the corners and saves. A line around the pictures of the site keeps their edge visible on a white page. */
async function finish(png, name, line) {
  const page = await browser.newPage()
  await page.setContent(
    `<style>body{margin:0}img{display:block;border-radius:20px;${line ? 'outline:2px solid #cbdad1;outline-offset:-2px' : ''}}</style>
     <img src="data:image/png;base64,${png.toString('base64')}">`,
  )
  const done = await page.locator('img').screenshot({ omitBackground: true })
  await page.close()
  if (name) save(done, name)
  return done
}
function save(png, name) {
  writeFileSync(`docs/images/${name}.png`, png)
  names.push(name)
}

/** The front page of the site in the window of a browser, so that one look says what the link beside it opens. */
async function website(lang) {
  const page = await openSite({ lang, width: 1184, height: 592, scale: 1.5 }),
    front = (await page.screenshot()).toString('base64')
  await page.setViewportSize({ width: 1280, height: 744 })
  // Drawn on the page itself, because the font and the colours are there already.
  await page.evaluate(
    ([front, address]) => {
      document.body.innerHTML = `
        <style>
          .around { position: fixed; inset: 0; padding: 48px; background: var(--night) }
          .window { overflow: hidden; border-radius: 14px }
          .bar { display: flex; gap: 10px; align-items: center; height: 56px; padding: 0 20px; background: var(--rule) }
          .bar i { width: 14px; height: 14px; border-radius: 50%; background: var(--edge) }
          .bar b { flex: 1; margin-inline: 14px 86px; border-radius: 18px; background: var(--sheet);
                   font: 500 21px/36px var(--font); text-align: center; color: var(--ink) }
          .window img { display: block; width: 1184px }
        </style>
        <div class="around">
          <div class="window">
            <div class="bar"><i></i><i></i><i></i><b dir="ltr">${address}</b></div>
            <img src="data:image/png;base64,${front}">
          </div>
        </div>`
      return document.querySelector('img').decode()
    },
    [front, ADDRESS],
  )
  await finish(await page.screenshot(), `website-${lang}`)
  await page.close()
}

/** One moving PNG out of still ones of the same size. It repeats for ever. */
function animate(frames) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]),
      ends = Buffer.alloc(8)
    ends.writeUInt32BE(data.length, 0)
    ends.writeUInt32BE(crc32(body), 4)
    return Buffer.concat([ends.subarray(0, 4), body, ends.subarray(4)])
  }
  const numbers = (...list) => Buffer.concat(list.map((n) => Buffer.from([n >>> 24, n >>> 16, n >>> 8, n])))
  /** The chunks of a still picture. */
  const read = (png) => {
    const found = []
    for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12)
      found.push([png.toString('latin1', at + 4, at + 8), png.subarray(at + 8, at + 8 + png.readUInt32BE(at))])
    return found
  }
  const head = read(frames[0][0])[0][1]
  let order = 0
  const body = frames.flatMap(([png, seconds], i) => {
    const chunks = read(png)
    if (!chunks[0][1].equals(head)) throw new Error('The pages of the moving picture are not of one size')
    const data = Buffer.concat(chunks.filter(([type]) => type === 'IDAT').map(([, part]) => part)),
      wait = Buffer.from([0, seconds * 10, 0, 10, 0, 0])
    return [
      chunk('fcTL', Buffer.concat([numbers(order++), head.subarray(0, 8), numbers(0, 0), wait])),
      i ? chunk('fdAT', Buffer.concat([numbers(order++), data])) : chunk('IDAT', data),
    ]
  })
  return Buffer.concat([
    frames[0][0].subarray(0, 8),
    chunk('IHDR', head),
    chunk('acTL', numbers(frames.length, 0)),
    ...body,
    chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const lang of ['ar', 'en']) {
  await website(lang)
  for (const [name, [address, height]] of Object.entries(SITE[lang])) {
    const own = address.startsWith('company/'),
      page = await openSite({ lang, page: own ? 'company' : address, width: 1280, height, scale: 1.5 })
    if (own) await fillIn(page, address)
    await finish(await page.screenshot(), `${name}-${lang}`, true)
    await page.close()
  }
  await finish(await drawTerminal({ lang, columns: 100, rows: 30 }), `terminal-${lang}`)
}
// The name, the line under it, and whose project it is, from the first page of the menu.
await finish(await drawTerminal({ lang: 'en', columns: 100, rows: 30, height: 13 }), 'banner')
// The same from the end of every page of the site, on a laptop and on a phone, without the small print.
for (const [name, width] of Object.entries({ owner: 880, 'owner-phone': 360 })) {
  const page = await openSite({ lang: 'en', width, height: 800, scale: 2 }),
    top = Math.ceil((await page.locator('.bottom').boundingBox()).y), // whole pixels, so no light line shows on the edge
    end = Math.floor((await page.locator('.fine').boundingBox()).y)
  await finish(await page.screenshot({ fullPage: true, clip: { x: 0, y: top, width, height: end - top } }), name)
  await page.close()
}

const keys = [],
  frames = []
for (const [pressed, seconds] of DEMO) {
  keys.push(...pressed)
  frames.push([await finish(await drawTerminal({ lang: 'en', keys, columns: 100, rows: 30, height: 26 })), seconds])
}
save(animate(frames), 'demo')
save(frames[3][0], 'demo-still') // for readers who turned motion off

await browser.close()
console.log(`${names.length} pictures in docs/images: ${names.join(', ')}`)

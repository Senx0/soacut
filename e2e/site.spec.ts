import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { FILES } from '../packages/core/src/load.ts'
import { OWNER } from '../packages/core/src/owner.ts'
import { strings } from '../packages/web/src/strings.ts'

const s = strings('ar'),
  SAMPLE = 'examples/baydar'
const sample = () =>
  Object.fromEntries(FILES.map((f) => [`${f}.yaml`, readFileSync(`${SAMPLE}/${f}.yaml`, 'utf8')])) as Record<
    string,
    string
  >

/** Every test also fails on an error in the console, or on any request that leaves the site. */
const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const wrong: string[] = []
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && wrong.push(m.text()))
    page.on('pageerror', (e) => wrong.push(String(e)))
    page.on('request', (r) => {
      if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) wrong.push(`request to ${r.url()}`)
    })
    await use(page)
    expect(wrong).toEqual([])
  },
})

const target = (page: Page, name: string) => page.locator('.target', { hasText: name })
async function expectTargets(page: Page, expected: [name: string, status: string][]) {
  await expect(page.locator('.target b')).toHaveText(expected.map(([name]) => name))
  await expect(page.locator('.target .status')).toHaveText(expected.map(([, status]) => status))
}
const REAL: [string, string][] = [
  ['مستودع الكود', 'مفتوح'],
  ['نظام الرواتب', 'مفتوح'],
  ['بيانات العملاء', 'غير مثبت'],
  ['النسخ الاحتياطية', 'مغلق'],
]
async function tryException(page: Page, control: string, asset: string, substitute = '') {
  const choose = (name: string, value: string) => page.getByRole('combobox', { name, exact: true }).selectOption(value)
  await choose(s.try.control, control)
  await choose(s.try.asset, asset)
  if (substitute) await choose(s.try.substitute, substitute)
}

test('the first screen says what the SoA claims, what is true, and where', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('الـSoA يقول 100% مطبّق. والطريق مفتوح إلى هدفين.')
  await expectTargets(page, REAL)
  await expect(page.locator('.walls-wall b')).toHaveText(['الحماية من البرمجيات الخبيثة', 'تصفية الويب', 'المراقبة'])
  await expect(page.locator('.walls-why')).toHaveText([
    'مستثنى: أجهزة المطورين',
    'لا يغطي: أجهزة المطورين',
    'الاستجابة 540 د، الهدف 60',
  ])
})

test('trying a fix closes the path, moves nothing, and can be taken back', async ({ page }) => {
  await page.goto('/')
  await target(page, 'نظام الرواتب').click()
  const fix = page.locator('.stage-fixes .fix').first()
  await expect(fix).toContainText('A.8.5')
  await fix.getByRole('button', { name: s.results.tryIt }).click()
  await expectTargets(page, [REAL[0]!, ['نظام الرواتب', 'مغلق'], ['بيانات العملاء', 'مغلق'], REAL[3]!])
  await expect(page.locator('h1')).toContainText('إلى هدف واحد')
  await expect(page.locator('.trial')).toContainText('إصلاح واحد')
  await expect(fix.getByRole('button', { name: s.results.undo })).toBeVisible()
  await page.getByRole('button', { name: s.trial.clear }).click()
  await expectTargets(page, REAL)
  await expect(page.locator('.trial')).toHaveCount(0)
})

test('a wall opens the five questions and the record behind it', async ({ page }) => {
  await page.goto('/')
  const wall = page.locator('.walls-wall').first()
  await wall.click()
  const panel = page.getByRole('dialog', { name: s.results.why.fails })
  await expect(panel.locator('.reason')).toHaveText('مستثنى على أجهزة المطورين بـ EX-03 حتى 2027-02-10')
  await expect(panel.locator('.questions li')).toHaveCount(5)
  await expect(panel.locator('[data-decided]')).toContainText('استثناء')
  await expect(panel).toContainText('exceptions.yaml:15')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(wall).toBeFocused()
})

test.describe('trying an exception', () => {
  test('starts with an example that opens a path', async ({ page }) => {
    await page.goto('/#/try')
    await expect(page.locator('.verdict-main')).toHaveText('هذا الاستثناء يفتح الطريق إلى النسخ الاحتياطية.')
    await expect(page.locator('.walls-why').last()).toHaveText('مستثنى، والبديل A.8.16 لا يصمد')
  })
  const cases: [control: string, asset: string, sentence: string, tone: string][] = [
    ['A.8.22', 'app-server', 'هذا الاستثناء يكشف للمهاجم: سيرفر التطبيق.', 'open'],
    ['A.8.5', 'payroll', 'الطريق إلى نظام الرواتب مفتوح أصلاً، قبل هذا الاستثناء.', 'open'],
    ['A.8.3', 'customers-db', 'لا شيء يثبت أن الطريق إلى بيانات العملاء مغلق، حتى قبل هذا الاستثناء.', 'unproven'],
    ['A.8.2', 'jump-host', 'هذا الاستثناء لا يفتح طريقاً إلى أي هدف.', 'closed'],
  ]
  for (const [control, asset, sentence, tone] of cases)
    test(`${control} on ${asset}`, async ({ page }) => {
      await page.goto('/#/try')
      await tryException(page, control, asset)
      await expect(page.locator('.verdict-main')).toHaveText(sentence)
      await expect(page.locator('.verdict')).toHaveAttribute('data-status', tone)
    })
  test('offers a substitute that holds, and with it the path stays closed', async ({ page }) => {
    await page.goto('/#/try')
    await page.locator('.offers').getByRole('button', { name: 'A.8.2' }).click()
    await expect(page.getByRole('combobox', { name: s.try.substitute })).toHaveValue('A.8.2')
    await expect(page.locator('.verdict')).toHaveAttribute('data-status', 'closed')
    await tryException(page, 'A.8.16', 'backups', 'A.8.22') // holds today only because of A.8.16 itself
    await expect(page.locator('.verdict')).toHaveAttribute('data-status', 'open')
  })
  test('its effect reaches every page', async ({ page }) => {
    await page.goto('/#/try')
    await page.getByRole('button', { name: s.try.apply }).click()
    await page.getByRole('link', { name: s.nav.results }).click()
    await expectTargets(page, [...REAL.slice(0, 3), ['النسخ الاحتياطية', 'مفتوح']])
    await target(page, 'النسخ الاحتياطية').click()
    await page.locator('.walls-wall').last().click()
    await expect(page.getByRole('dialog')).toContainText('A.8.16')
  })
  test('the record can be copied, with the reason left for a person', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/#/try')
    await page.getByRole('button', { name: s.try.copy }).click()
    await expect(page.getByRole('button', { name: s.try.copied })).toBeVisible()
    // Windows keeps the text on its clipboard with CRLF, whatever the page wrote.
    const text = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')
    expect(text).toMatch(
      /^- id: EX-07\n {2}control: A\.8\.16\n {2}assets: \[backups\]\n {2}reason:\n {2}approved_by:\n/,
    )
  })
})

test('the timeline leads to the company on that date', async ({ page }) => {
  await page.goto('/#/timeline')
  const event = page.locator('.events li').first()
  await expect(event).toContainText('2027-05-01')
  await expect(event).toContainText('EV-12')
  await event.getByRole('button', { name: s.timeline.goTo }).click()
  await expect(page).toHaveURL(/at=2027-05-01/)
  await expect(target(page, 'النسخ الاحتياطية')).toContainText('غير مثبت')
  await page.locator('.context .menu-button').click()
  await page.getByRole('button', { name: s.header.defaultDate }).click()
  await expectTargets(page, REAL)
})

test('the map shows who is reached, from outside or from inside', async ({ page, isMobile }) => {
  await page.goto('/#/map')
  const closed = page.getByLabel(s.map.showClosed)
  await expect(closed).toBeChecked({ checked: !isMobile })
  await closed.check()
  await expect(page.locator('.map-node')).toHaveCount(13)
  await expect(page.locator('.map-sheet g')).toHaveCount(19)
  await page.getByRole('button', { name: 'نظام الرواتب مفتوح' }).click()
  await expect(page.getByRole('dialog', { name: 'نظام الرواتب' })).toContainText('السيرفر القديم')
  await page.keyboard.press('Escape')
  await page.getByRole('combobox', { name: s.map.start }).selectOption('dev-laptops')
  await expect(page.locator('.notice')).toHaveText('إذا بدأ الاختراق من أجهزة المطورين، يصل المهاجم إلى: مستودع الكود.')
  await expect(page.locator('.map-sheet g[data-flow="open"]')).toHaveCount(1)
  await page.getByRole('button', { name: s.header.defaultStart }).click()
  await expect(page.locator('.notice')).toHaveCount(0)
})

test('records can be searched the way people type Arabic', async ({ page, isMobile }) => {
  await page.goto('/#/records/controls')
  const search = page.getByLabel(s.records.search),
    rows = page.locator(isMobile ? '.blocks > li' : 'tbody tr')
  await expect(rows).toHaveCount(93)
  await search.fill('اداره الهويات')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('A.5.16')
  await search.fill('لا شيء بهذا الاسم')
  await expect(page.getByText(s.records.noMatch('لا شيء بهذا الاسم'))).toBeVisible()
  await search.fill('')
  await page.getByText(s.records.filters.guards, { exact: true }).first().click()
  await expect(rows).toHaveCount(10)
  if (isMobile) await rows.first().locator('summary').click()
  await expect(rows.first()).toContainText('controls.yaml:')
})

test('the guide leads to the files', async ({ page }) => {
  await page.goto('/#/guide')
  await expect(page.locator('.guide > li')).toHaveCount(15)
  await page.getByRole('link', { name: 'org.yaml' }).first().click()
  await expect(page.getByRole('link', { name: s.records.tabs.org })).toHaveAttribute('aria-current', 'page')
})

test.describe('your own files', () => {
  const open = async (page: Page) => {
    await page.getByRole('button', { name: s.header.files }).click()
    await page.getByRole('button', { name: s.header.open }).click()
    return page.getByRole('dialog', { name: s.open.title })
  }
  const upload = (files: Record<string, string>) =>
    Object.entries(files).map(([name, text]) => ({ name, mimeType: 'text/yaml', buffer: Buffer.from(text) }))

  test('a broken file names the line, and the screen behind it stays', async ({ page }) => {
    await page.goto('/')
    const panel = await open(page),
      input = panel.locator('input[accept]'),
      files = sample()
    files['exceptions.yaml'] = files['exceptions.yaml']!.replace('approved_by: CISO', 'approved_by:')
    await input.setInputFiles(upload(files))
    await expect(panel.locator('.problems li')).toHaveCount(1)
    await expect(panel.locator('.problems li')).toContainText('exceptions.yaml، السطر 5')
    await page.keyboard.press('Escape')
    await expectTargets(page, REAL)
  })
  test('good files replace the fictional company, and it can come back', async ({ page }) => {
    await page.goto('/#/map')
    const panel = await open(page),
      files = sample()
    files['org.yaml'] = files['org.yaml']!.replace('بيدر للتجزئة (شركة وهمية)', 'شركتي')
    files['exceptions.yaml'] = '[]\n'
    await panel.locator('input[accept]').setInputFiles(upload(files))
    await expect(panel).toHaveCount(0)
    await expect(page.locator('.context-row')).toContainText('شركتي')
    // Closing every exception on paper proves nothing: the evidence for those assets is still missing.
    await expectTargets(
      page,
      ['النسخ الاحتياطية', 'مستودع الكود', 'بيانات العملاء', 'نظام الرواتب'].map((name) => [name, 'غير مثبت']),
    )
    await page.getByRole('button', { name: s.header.files }).click()
    await page.getByRole('button', { name: s.header.sample }).click()
    await expectTargets(page, REAL)
  })
  test('the empty template opens as it is', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: s.header.files }).click()
    const waiting = page.waitForEvent('download')
    await page.getByRole('button', { name: s.header.template }).click()
    const zip = await (await waiting).path()
    const panel = await open(page)
    await panel.locator('input[accept]').setInputFiles({
      name: 'isms-template.zip',
      mimeType: 'application/zip',
      buffer: readFileSync(zip),
    })
    await expect(panel).toHaveCount(0)
    await expect(page.locator('.target').first()).toBeVisible()
  })
  test('something else entirely gets a clear answer', async ({ page }) => {
    await page.goto('/')
    const panel = await open(page)
    await panel.locator('input[accept]').setInputFiles(upload({ 'holiday.yaml': 'beach: true' }))
    await expect(panel.getByRole('alert')).toHaveText(s.open.notFound)
  })
  test('under soacut ui, broken files show on the page and a fix updates it by itself', async ({ page }) => {
    const files: Record<string, string> = { ...sample(), _folder: 'my-isms' }
    files['risks.yaml'] = '- { id: R-01 }\n'
    await page.route('**/isms.json', (r) => r.fulfill({ json: files }))
    await page.goto('/')
    await expect(page.locator('h1')).toHaveText(s.problems.title)
    await expect(page.locator('.problems li').first()).toContainText('risks.yaml، السطر 1')
    await page.getByRole('button', { name: 'English' }).click()
    await expect(page.locator('.problems li').first()).toContainText('risks.yaml, line 1')
    files['risks.yaml'] = sample()['risks.yaml']!
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.locator('.context-row')).toContainText('my-isms')
  })
  test('warnings that do not stop the analysis are shown', async ({ page }) => {
    const files = sample()
    files['assets.yaml'] +=
      '- { id: archive, name: Archive, type: storage, owner: IT, classification: internal, crown_jewel: true }\n'
    await page.route('**/isms.json', (r) => r.fulfill({ json: files }))
    await page.goto('/?lang=en#/?target=archive')
    await expect(page.locator('.night-text')).toContainText('No recorded path leads to this target')
    await expect(page.locator('.problems li')).toContainText('assets.yaml, line 13')
  })
})

test('the language is one press away and stays chosen', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.locator('h1')).toHaveText('The SoA says 100% implemented. The path is open to 2 targets.')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('the end of the page says whose project it is, and their LinkedIn opens apart from it', async ({ page }) => {
  for (const lang of ['ar', 'en'] as const) {
    await page.goto(`/?lang=${lang}`)
    const end = page.getByRole('contentinfo'),
      link = end.getByRole('link', { name: 'LinkedIn' })
    await expect(end).toContainText(`${OWNER.by[lang]} ${OWNER.name}`)
    await expect(end).toContainText(`© ${OWNER.since} ${OWNER.name}`)
    await expect(link).toHaveAttribute('href', OWNER.linkedin)
    await expect(link).toHaveAttribute('target', '_blank')
  }
})

test('a link carries the target and the date', async ({ page }) => {
  await page.goto('/?lang=en#/?target=backups&at=2027-05-01')
  await expect(page.locator('.stage-drawing h2')).toHaveText('BackupsUnproven')
  await expect(page.locator('.context-row')).toContainText('2027-05-01')
})

test('everything works from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a laptop question')
  await page.goto('/')
  await expect(page.locator('h1')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: s.header.skip })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(target(page, 'نظام الرواتب')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.stage-drawing h2')).toContainText('نظام الرواتب')
  const files = page.getByRole('button', { name: s.header.files })
  await files.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(files).toBeFocused()
  await expect(files).toHaveAttribute('aria-expanded', 'false')
})

/**
 * Reads the page while the browser lays it out on A4. The page is told that this is paper, but not how wide it is.
 * Sometimes the page is told first, and sometimes this is. So it reads again whenever the page changes, and the last time counts.
 */
async function onPaper(page: Page) {
  await page.evaluate(() => {
    const print = matchMedia('print')
    const read = () => {
      if (!print.matches) return
      const box = (x: Element) => x.getBoundingClientRect(),
        shown = (css: string) => [...document.querySelectorAll(css)].filter((x) => x.checkVisibility()),
        within = (x: Element, y: Element) => box(x).left > box(y).left - 1 && box(x).right < box(y).right + 1
      const line = shown('.walls-line path[d^="M"]:not(.walls-stop)').flatMap((x) => {
        const path = x as SVGPathElement,
          { left, top } = box(path.parentElement!)
        return Array.from({ length: path.getTotalLength() }, (_, i) => {
          const { x, y } = path.getPointAtLength(i)
          return [left + x, top + y] as const
        })
      })
      const paper = {
        text: document.body.innerText,
        buttons: shown('.button:not(.offers *), .menu, .segments, .check, nav, summary').map((x) => x.textContent),
        cut: shown('.table-box table, .map-node').filter((x) => {
          const frame = x.closest('.table-box, .map-box')!
          return !within(x, frame) || !within(frame, document.documentElement)
        }).length,
        missing: shown('.map:empty').length + (line.length ? 0 : shown('.walls').length),
        wallsUnderTheLine: shown('.walls-long, .walls-short').filter((wall) => {
          const { left, right, top, bottom } = box(wall)
          return line.some(([x, y]) => x > left + 1 && x < right - 1 && y > top + 1 && y < bottom - 1)
        }).length,
      }
      Object.assign(window, { paper })
    }
    const watch = new MutationObserver(read)
    const stop = () => {
      watch.disconnect()
      print.removeEventListener('change', read)
    }
    watch.observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
    print.addEventListener('change', read)
    addEventListener('afterprint', stop, { once: true })
    Object.assign(window, { paper: undefined })
  })
  await page.pdf({ format: 'A4', margin: { top: '1cm', right: '1cm', bottom: '1cm', left: '1cm' } })
  return page.evaluate(() => (window as unknown as { paper: { text: string } }).paper)
}
for (const lang of ['ar', 'en'] as const)
  test(`every screen in ${lang} is tidy on A4`, async ({ page, isMobile }) => {
    if (!isMobile) await page.setViewportSize({ width: 1024, height: 780 }) // its drawings are not as wide as the paper
    for (const path of ['', 'map', 'try', 'timeline', ...FILES.map((f) => `records/${f}`), 'guide']) {
      await page.goto(`/?lang=${lang}#/${path}`)
      // every screen has a heading, so the one before would do for a moment: only its own link says that it is here
      await expect(page.locator(`[aria-current][href="#/${path}"]`).first()).toBeVisible()
      if (path === 'map') await expect(page.locator('.map-node').first()).toBeVisible()
      const { text, ...tidy } = await onPaper(page)
      expect.soft(tidy, path || 'results').toEqual({ buttons: [], cut: 0, missing: 0, wallsUnderTheLine: 0 })
      expect(text).toContain('SOACUT')
    }
  })
test('paper names the substitutes and says that a trial is on', async ({ page }) => {
  await page.goto('/#/try')
  const offers = page.locator('.offers button')
  await expect(offers).not.toHaveCount(0)
  const names = await offers.allTextContents()
  await page.getByRole('button', { name: s.try.apply }).click()
  const { text } = await onPaper(page)
  for (const words of [...names, s.trial.on(1, 0)]) expect.soft(text).toContain(words)
})

const PAGES = ['', 'map', 'try', 'timeline', 'records/controls', 'records/evidence', 'guide']
for (const lang of ['ar', 'en'] as const)
  for (const path of PAGES)
    test(`${path || 'results'} in ${lang} fits the screen and passes the accessibility rules`, async ({ page }) => {
      await page.goto(`/?lang=${lang}#/${path}`)
      await expect(page.locator('h1')).toBeVisible()
      for (const width of [320, page.viewportSize()!.width]) {
        await page.setViewportSize({ width, height: 780 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      }
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
    })

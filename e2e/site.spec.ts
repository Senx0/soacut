import type { Page } from '@playwright/test'
import { FILES } from '../packages/core/src/load.ts'
import { OWNER } from '../packages/core/src/owner.ts'
import { expect, expectFit, expectTargets, onPaper, REAL, s, target, test } from './base.ts'

async function tryException(page: Page, control: string, asset: string, substitute = '') {
  const choose = (name: string, value: string) => page.getByRole('combobox', { name, exact: true }).selectOption(value)
  await choose(s.try.control, control)
  await choose(s.try.asset, asset)
  if (substitute) await choose(s.try.substitute, substitute)
}

test('the front page says what the name means, what the tool does, and where to start', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('SOACUT: Statement Of Applicability, Controls Under Test')
  await expect(page.locator('.letters b')).toHaveText([...'SOACUT'])
  await expect(page.locator('.letters')).toHaveText([/Statement.*Of.*Applicability/, /Controls.*Under.*Test/])
  const start = page.locator('.hello').getByRole('link', { name: s.home.test }),
    example = page.locator('.hello').getByRole('link', { name: s.home.example })
  // All of it is in sight before anyone scrolls.
  for (const x of [page.locator('.does'), start, example]) await expect(x).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.showcase h2')).toHaveText('مثال: بيدر للتجزئة (شركة وهمية)')
  await expect(page.locator('.versus dd')).toHaveText(['100% من الضوابط مطبّقة', 'طريق مفتوح إلى نظام الرواتب'])
  await expect(page.locator('.showcase .walls-guard')).not.toHaveCount(0)

  await example.click()
  await expect(page.locator('.area-title')).toHaveText('نتيجة مثال لشركة وهمية')
  await page.locator('.area').getByRole('link', { name: s.home.test }).click()
  await expect(page.locator('h1')).toHaveText('اختبر شركتك')
  await page.locator('.brand').click()
  await start.click()
  await expect(page.locator('h1')).toHaveText('اختبر شركتك')
})

test('the example says what its SoA claims, what is true, and where', async ({ page }) => {
  await page.goto('/#/example')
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
  await page.goto('/#/example')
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
  await page.goto('/#/example')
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
    await page.goto('/#/example/try')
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
      await page.goto('/#/example/try')
      await tryException(page, control, asset)
      await expect(page.locator('.verdict-main')).toHaveText(sentence)
      await expect(page.locator('.verdict')).toHaveAttribute('data-status', tone)
    })
  test('offers a substitute that holds, and with it the path stays closed', async ({ page }) => {
    await page.goto('/#/example/try')
    await page.locator('.offers').getByRole('button', { name: 'A.8.2' }).click()
    await expect(page.getByRole('combobox', { name: s.try.substitute })).toHaveValue('A.8.2')
    await expect(page.locator('.verdict')).toHaveAttribute('data-status', 'closed')
    await tryException(page, 'A.8.16', 'backups', 'A.8.22') // holds today only because of A.8.16 itself
    await expect(page.locator('.verdict')).toHaveAttribute('data-status', 'open')
  })
  test('its effect reaches every page', async ({ page }) => {
    await page.goto('/#/example/try')
    await page.getByRole('button', { name: s.try.apply }).click()
    await page.getByRole('link', { name: s.views.results }).click()
    await expectTargets(page, [...REAL.slice(0, 3), ['النسخ الاحتياطية', 'مفتوح']])
    await target(page, 'النسخ الاحتياطية').click()
    await page.locator('.walls-wall').last().click()
    await expect(page.getByRole('dialog')).toContainText('A.8.16')
  })
  test('the record can be copied, with the reason left for a person', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/#/example/try')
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
  await page.goto('/#/example/timeline')
  const event = page.locator('.events li').first()
  await expect(event).toContainText('2027-05-01')
  await expect(event).toContainText('EV-12')
  await event.getByRole('button', { name: s.timeline.goTo }).click()
  await expect(page).toHaveURL(/at=2027-05-01/)
  await expect(target(page, 'النسخ الاحتياطية')).toContainText('غير مثبت')
  await page.locator('.area .menu-button').click()
  await page.getByRole('button', { name: s.header.defaultDate }).click()
  await expectTargets(page, REAL)
})

test('the map shows who is reached, from outside or from inside', async ({ page, isMobile }) => {
  await page.goto('/#/example/map')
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
  await page.goto('/#/example/records/controls')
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
  await page.locator('.guide').getByRole('link', { name: s.records.tabs.org }).click()
  await expect(page.getByRole('link', { name: s.records.tabs.org })).toHaveAttribute('aria-current', 'page')
})

test('the language is one press away and stays chosen', async ({ page }) => {
  await page.goto('/#/example')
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

test('a link carries the target and the date, also one from before there was a front page', async ({ page }) => {
  for (const link of ['#/example?target=backups&at=2027-05-01', '#/?target=backups&at=2027-05-01']) {
    await page.goto(`/?lang=en${link}`)
    await expect(page.locator('.stage-drawing h2')).toHaveText('BackupsUnproven')
    await expect(page.locator('.area')).toContainText('2027-05-01')
    await page.goto('about:blank')
  }
})

test('everything works from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a laptop question')
  await page.goto('/#/example')
  await expect(page.locator('h1')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: s.header.skip })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  // The report, the words, the first target, the second.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab')
  await expect(target(page, 'نظام الرواتب')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.stage-drawing h2')).toContainText('نظام الرواتب')
  const report = page.getByRole('button', { name: s.actions.report })
  await report.focus()
  await page.keyboard.press('Enter')
  await expect(report).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(report).toBeFocused()
  await expect(report).toHaveAttribute('aria-expanded', 'false')
})

for (const lang of ['ar', 'en'] as const)
  test(`every screen in ${lang} is tidy on A4`, async ({ page, isMobile }) => {
    if (!isMobile) await page.setViewportSize({ width: 1024, height: 780 }) // its drawings are not as wide as the paper
    for (const path of [
      '',
      'example',
      ...['map', 'try', 'timeline', ...FILES.map((f) => `records/${f}`)].map((x) => `example/${x}`),
      'guide',
    ]) {
      await page.goto(`/?lang=${lang}#/${path}`)
      // every screen has a heading, so the one before would do for a moment: only its own link says that it is here
      await expect(page.locator(`[aria-current][href="#/${path}"]`).first()).toBeVisible()
      if (path === 'example/map') await expect(page.locator('.map-node').first()).toBeVisible()
      const { text, ...tidy } = await onPaper(page)
      expect.soft(tidy, path || 'home').toEqual({ buttons: [], cut: 0, missing: 0, wallsUnderTheLine: 0 })
      expect(text).toContain('SOACUT')
    }
  })
test('paper names the substitutes and says that a trial is on', async ({ page }) => {
  await page.goto('/#/example/try')
  const offers = page.locator('.offers button')
  await expect(offers).not.toHaveCount(0)
  const names = await offers.allTextContents()
  await page.getByRole('button', { name: s.try.apply }).click()
  const { text } = await onPaper(page)
  for (const words of [...names, s.trial.on(1, 0)]) expect.soft(text).toContain(words)
})

const PAGES = [
  '',
  ...['', '/map', '/try', '/timeline', '/records/controls', '/records/evidence'].map((x) => `example${x}`),
  'company',
  'guide',
]
for (const lang of ['ar', 'en'] as const)
  for (const path of PAGES)
    test(`${path || 'home'} in ${lang} fits the screen and passes the accessibility rules`, async ({ page }) => {
      await page.goto(`/?lang=${lang}#/${path}`)
      await expectFit(page)
    })

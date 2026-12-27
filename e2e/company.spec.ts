import type { Locator, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import {
  emptyTables,
  readyTables,
  SHEETS,
  tablesOf,
  type Lang,
  type SheetKey,
  type Tables,
} from '../packages/core/src/index.ts'
import { save } from '../packages/web/src/formats/index.ts'
import { FORMATS } from '../packages/web/src/pick.ts'
import { expect, expectFit, expectTargets, onPaper, REAL, s, sample, test } from './base.ts'

const title = (page: Page) => page.locator('h1'),
  strip = (page: Page) => page.locator('.trial'),
  press = (page: Page | Locator, name: string) => page.getByRole('button', { name, exact: true }).click(),
  step = (sheet: SheetKey) => SHEETS[sheet].title.ar
/** A cell of the form that is open, by its label. */
type Kind = 'textbox' | 'combobox' | 'checkbox'
const cell = (page: Page, sheet: SheetKey, key: string, kind: Kind = 'textbox') =>
  page.getByRole(kind, { name: SHEETS[sheet].columns.find((c) => c.key === key)!.label.ar, exact: true })
/** Goes to another page of the site without loading it again. */
const goTo = (page: Page, hash: string) => page.evaluate((x) => void (location.hash = x), hash)
const input = (page: Page) => page.locator('input[type=file][multiple]')

/** Opens the site with a company that was filled in on it, the way a refresh does. */
async function withDraft(page: Page, tables: Tables, path: string, lang: Lang = 'ar') {
  await page.addInitScript(
    (draft) => sessionStorage.setItem('soacut.draft', draft),
    JSON.stringify({ tables, saved: true }),
  )
  await page.goto(`/?lang=${lang}#/${path}`)
}
const upload = (files: Record<string, string>) =>
  Object.entries(files).map(([name, text]) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) }))
const attached = (tables: Tables, format: (typeof FORMATS)[number], name = 'soacut-company') => {
  const file = save(tables, format, name, 'ar', s)
  return { name: file.name, mimeType: file.type, buffer: Buffer.from(file.bytes) }
}
async function downloaded(page: Page, act: () => Promise<void>) {
  const waiting = page.waitForEvent('download')
  await act()
  const file = await waiting
  return { name: file.suggestedFilename(), buffer: readFileSync(await file.path()) }
}

for (const lang of ['ar', 'en'] as const)
  test(`an open menu stays on the page (${lang})`, async ({ page }) => {
    await withDraft(page, readyTables('shop', lang), 'company/data/risks', lang)
    for (const [hash, menus] of [
      ['#/company/data/risks', 2],
      ['#/company', 3],
    ] as const) {
      await goTo(page, hash)
      await expect(page.locator('.menu')).toHaveCount(menus)
      for (const menu of await page.locator('.menu').all()) {
        await menu.getByRole('button').click()
        await expect(menu.locator('.menu-box')).toBeInViewport({ ratio: 1 })
        const bar = await strip(page)
          .boundingBox({ timeout: 100 })
          .catch(() => null)
        const box = (await menu.locator('.menu-box').boundingBox())!
        if (bar) expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
        await page.keyboard.press('Escape')
      }
    }
  })

test.describe('filling in a company on the site', () => {
  test('the evidence step names the implemented controls that still have none', async ({ page }) => {
    const tables = readyTables('clinic', 'ar')
    tables.controls.find((r) => r['id'] === 'A.8.3')!['status'] = 'implemented'
    await withDraft(page, tables, 'company/data/evidence')
    const bare = page.getByRole('button', { name: /^A\.8\.3 / })
    await bare.click()
    await expect(cell(page, 'evidence', 'control', 'combobox')).toHaveValue('A.8.3')
    await expect(cell(page, 'evidence', 'type')).toBeFocused()
    await expect(bare).toHaveCount(0)
  })

  test('from the front page to its own result', async ({ page }) => {
    await page.goto('/')
    await page.locator('.hello').getByRole('link', { name: s.home.test }).click()
    await page.locator('.chips').getByText('عيادة', { exact: true }).click()
    await press(page, s.company.begin)
    await expect(title(page)).toHaveText(step('org'))
    await cell(page, 'org', 'name').fill('عيادة النور')
    for (const sheet of ['assets', 'connections', 'controls'] as const) {
      await page.locator('.step-ends .main').click()
      await expect(title(page)).toHaveText(step(sheet))
    }
    await expect(strip(page)).toContainText('مفتوح 2')

    // Both ways to the patients' records get a control that works, and evidence for it.
    for (const id of ['A.8.3', 'A.8.22']) {
      await page.getByRole('combobox', { name: new RegExp(`${id}$`) }).selectOption('implemented')
      await page
        .locator('.record', { hasText: `${id} ` })
        .getByRole('button', { name: s.data.proof })
        .click()
      await expect(title(page)).toHaveText(step('evidence'))
      await expect(cell(page, 'evidence', 'type')).toBeFocused()
      await page.keyboard.type('تقرير فحص')
      await expect(strip(page)).toContainText(s.data.now)
      await page
        .locator('.steps')
        .getByRole('link', { name: step('controls') })
        .click()
    }
    await expect(strip(page)).toContainText('مغلق 1')
    await strip(page).getByRole('link', { name: s.data.show }).click()
    await expect(page.locator('.area-title')).toHaveText('نتيجة شركتك')
    await expect(page.locator('.area-about')).toContainText('عيادة النور')
    await expectTargets(page, [
      ['النسخ الاحتياطية', 'مفتوح'],
      ['ملفات المرضى', 'مغلق'],
    ])
  })

  test('an empty template says how much is left, and leads to it', async ({ page }) => {
    await page.goto('/#/company')
    await page.locator('.chips').getByText(s.company.kinds.blank, { exact: true }).click()
    await press(page, s.company.begin)
    await expect(strip(page)).toContainText(s.data.left(2))
    await press(page, s.data.goTo)
    await expect(cell(page, 'org', 'name')).toBeFocused()
    await expect(cell(page, 'org', 'name')).toHaveAccessibleDescription(/اكتب «اسم الشركة»/)
    await page.keyboard.type('شركتي')
    await expect(strip(page)).toContainText(s.data.left(1))
    await press(page, s.data.goTo)
    await expect(title(page)).toHaveText(step('assets'))
    await press(page, s.data.add.assets)
    await expect(cell(page, 'assets', 'name')).toBeFocused()
    await page.keyboard.type('بيانات العملاء')
    await cell(page, 'assets', 'crown_jewel', 'checkbox').check()
    await expect(strip(page)).toContainText(s.data.now)

    // A way in brings the control that usually stops it, and nobody has said that it is in place yet.
    await page.locator('.step-ends .main').click()
    await press(page, s.data.add.connections)
    await cell(page, 'connections', 'from', 'combobox').selectOption('internet')
    await cell(page, 'connections', 'to', 'combobox').selectOption({ label: 'بيانات العملاء' })
    await cell(page, 'connections', 'how', 'combobox').selectOption('stolen')
    await expect(page.locator('.picked li')).toHaveText(['A.8.5 التحقق الآمن من الهوية'])
    await expect(strip(page)).toContainText('مفتوح 1')
    await cell(page, 'connections', 'how', 'combobox').selectOption('other')
    await expect(strip(page)).toContainText(s.data.left(1))
    await cell(page, 'connections', 'how').fill('زائر عند جهاز مفتوح')
    await strip(page).getByRole('link', { name: s.data.show }).click()
    await expect(title(page)).toContainText('والطريق مفتوح إلى هدف واحد')
  })

  test('what was written survives a refresh, and is not lost to one press', async ({ page }) => {
    await page.goto('/#/company')
    await press(page, s.company.begin)
    await cell(page, 'org', 'name').fill('متجر الورد')
    await expect(page.locator('.area-about')).toContainText('متجر الورد')
    const asked: string[] = []
    page.on('dialog', (x) => {
      asked.push(x.type())
      void x.accept()
    })
    await page.reload()
    await expect(cell(page, 'org', 'name')).toHaveValue('متجر الورد')
    expect(asked).toEqual(['beforeunload'])

    await goTo(page, '#/company/start')
    await expect(page.locator('.current')).toContainText('متجر الورد')
    await expect(page.getByRole('button', { name: s.company.begin })).toHaveCount(0)
    await press(page, s.company.replace)
    await press(page, s.company.begin)
    await expect(cell(page, 'org', 'name')).toHaveValue('اسم متجرك')
  })

  test('deleting says what went with it, and can be taken back', async ({ page }) => {
    await withDraft(page, tablesOf(sample()), 'company/data/assets')
    const names = page.locator('.record-name b')
    await expect(names).toHaveCount(12)
    const before = await names.allTextContents()
    await page.locator('.record', { hasText: 'أجهزة المطورين' }).getByRole('button').click()
    // Someone who is still writing when they delete it changes nothing else.
    await cell(page, 'assets', 'name').press('x')
    await press(page, s.data.remove)
    await expect(page.locator('.undo')).toContainText('حُذف «أجهزة المطورين» ومعه')
    await expect(names).toHaveText(before.filter((x) => x !== 'أجهزة المطورين'))
    await press(page, s.data.undo)
    await expect(names).toHaveText(before)
    await strip(page).getByRole('link', { name: s.data.show }).click()
    await expectTargets(page, REAL)
  })

  test('controls of every theme can be reached, and one can be added', async ({ page }) => {
    await withDraft(page, readyTables('office', 'ar'), 'company/data/controls')
    await page.getByText(s.data.themes[7]).click()
    await expect(page.locator('.themes details[open] .record')).toHaveCount(14)
    await press(page, s.data.add.controls)
    await expect(cell(page, 'controls', 'title')).toBeFocused()
    await expect(strip(page)).toContainText(s.data.left(1))
    await page.keyboard.type('حارس المبنى')
    await expect(strip(page)).toContainText(s.data.now)
  })

  test('an exception that was tried can be added to the data', async ({ page }) => {
    await withDraft(page, tablesOf(sample()), 'company/try')
    await press(page, s.try.add)
    await expect(title(page)).toHaveText(step('exceptions'))
    await expect(cell(page, 'exceptions', 'reason')).toBeFocused()
    await expect(strip(page)).toContainText(s.data.left(2))
    await page.keyboard.type('صيانة')
    await cell(page, 'exceptions', 'approved_by').fill('مدير التقنية')
    await strip(page).getByRole('link', { name: s.data.show }).click()
    await expectTargets(page, [['النسخ الاحتياطية', 'مفتوح'], ...REAL.slice(0, 3)])
  })

  test('the language can change halfway', async ({ page }) => {
    await withDraft(page, emptyTables('ar'), 'company/data/org')
    await page.getByRole('button', { name: 'English' }).click()
    await expect(title(page)).toHaveText('Company')
    await expect(strip(page)).toContainText('2 cells left before the result')
    await expect(page.locator('.missing')).toHaveText('Write “Company name”')
  })
})

test.describe('files', () => {
  test('a company can be saved in every format, and each file opens again', async ({ page }) => {
    await withDraft(page, readyTables('shop', 'ar'), 'company/data/org')
    await cell(page, 'org', 'name').fill('متجر الورد')
    for (const format of FORMATS) {
      await goTo(page, '#/company/data/risks')
      await press(page, s.actions.save)
      const { name, buffer } = await downloaded(page, () => press(page, s.actions.formats[format]))
      expect(name).toMatch(/^soacut-company[.-]/)
      await expect(page.locator('.keep')).toContainText(s.data.saved)
      await goTo(page, '#/company/start')
      await input(page).setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
      await expect(page.locator('.area-title')).toHaveText('نتيجة شركتك')
      await expect(page.locator('.area-about')).toContainText('متجر الورد')
      await expect(page.locator('.target')).toHaveCount(3)
    }
  })

  test('templates and the example report are one press away', async ({ page }) => {
    await page.goto('/#/company')
    const box = page.locator('.choice', { hasText: s.company.templateAbout })
    const template = await downloaded(page, () => press(box, s.company.download))
    expect(template.name).toBe('soacut-blank.xlsx')
    await box.getByRole('combobox').selectOption('sample')
    await box.getByText('Word', { exact: true }).click()
    const filled = await downloaded(page, () => press(box, s.company.download))
    expect(filled.name).toBe('soacut-sample.docx')
    const report = await downloaded(page, () => press(page, s.company.reportExample))
    expect(report.name).toBe('soacut-report-example.docx')

    await input(page).setInputFiles({ ...filled, mimeType: 'application/octet-stream' })
    await expectTargets(page, REAL)
  })

  test('the report of the result, with a note when something is on trial', async ({ page }) => {
    await page.goto('/#/example')
    const take = async (kind: string) => {
      await press(page, s.actions.report)
      return downloaded(page, () => press(page, kind))
    }
    expect((await take(s.actions.reportText)).buffer.toString()).toMatch(/^## SOACUT: /)
    await page.locator('.stage-fixes .fix').first().getByRole('button', { name: s.results.tryIt }).click()
    const { name, buffer } = await take(s.actions.reportText)
    expect(name).toBe('soacut-report-2027-01-15.md')
    expect(buffer.toString()).toContain(`> ${s.trial.on(0, 1)}`)
    const word = await take(s.actions.reportWord)
    expect([word.name, word.buffer.subarray(0, 2).toString()]).toEqual(['soacut-report-2027-01-15.docx', 'PK'])
  })

  test('good files show their own result, and the example stays as it was', async ({ page }) => {
    await page.goto('/#/company')
    const files = sample()
    files['org.yaml'] = files['org.yaml']!.replace('بيدر للتجزئة (شركة وهمية)', 'شركتي')
    files['exceptions.yaml'] = '[]\n'
    await input(page).setInputFiles(upload(files))
    await expect(page.locator('.area-about')).toContainText('شركتي')
    // Closing every exception on paper proves nothing: the evidence for those assets is still missing.
    await expectTargets(
      page,
      ['النسخ الاحتياطية', 'مستودع الكود', 'بيانات العملاء', 'نظام الرواتب'].map((name) => [name, 'غير مثبت']),
    )
    await page.getByRole('link', { name: s.nav.example }).click()
    await expectTargets(page, REAL)
  })

  test('a broken file names the line, and can be fixed on the site', async ({ page }) => {
    await page.goto('/#/company')
    const files = sample()
    files['exceptions.yaml'] = files['exceptions.yaml']!.replace('approved_by: CISO', 'approved_by:')
    await input(page).setInputFiles(upload(files))
    await expect(page.locator('.problems li')).toHaveCount(1)
    await expect(page.locator('.problems li')).toContainText('exceptions.yaml، السطر 5')
    await press(page, s.open.fixHere)
    await expect(title(page)).toHaveText(s.company.waiting)
    await page.locator('.problems a').click()
    await expect(cell(page, 'exceptions', 'approved_by')).toBeFocused()
    await page.keyboard.type('CISO')
    await strip(page).getByRole('link', { name: s.data.show }).click()
    await expectTargets(page, REAL)
  })

  test('a workbook with a wrong cell names its sheet and row', async ({ page }) => {
    await page.goto('/#/company')
    const tables = tablesOf(sample())
    tables.assets[1]!['type'] = 'laptop'
    await input(page).setInputFiles(attached(tables, 'xlsx'))
    // Four rows of headings come before the first record.
    await expect(page.locator('.problems li')).toContainText(`${step('assets')}، الصف 6`)
    await press(page, s.open.fixHere)
    await page.locator('.problems a').click()
    await expect(cell(page, 'assets', 'type', 'combobox')).toBeFocused()
    await expect(cell(page, 'assets', 'type', 'combobox')).toHaveValue('laptop')
  })

  test('something else entirely gets a clear answer', async ({ page }) => {
    await page.goto('/#/company')
    const answer = page.locator('.attach-problems')
    for (const [files, words] of [
      [upload({ 'holiday.yaml': 'beach: true' }), s.open.notFound],
      [upload({ 'policy.pdf': '%PDF' }), s.open.otherFormat],
      [upload({ 'half.xlsx': 'PK' }), s.open.broken],
      [upload({ 'isms.csv': 'x'.repeat(5 * 1024 * 1024 + 1) }), s.open.tooBig],
    ] as const) {
      await input(page).setInputFiles(files)
      await expect(answer).toHaveText(words)
    }
  })

  test('a part of the site that cannot be fetched says so, and nothing written is lost', async ({ context }) => {
    const page = await context.newPage() // not watched for errors, because the browser reports what is broken here on purpose
    await page.route(/\/assets\/Start-.*\.js$/, (route) => route.abort())
    await page.goto('/')
    await page.getByRole('link', { name: s.home.test }).first().click()
    await expect(title(page)).toHaveText(s.lost.title)
    await page.unrouteAll()
    await press(page, s.lost.refresh)
    await expect(title(page)).toHaveText(s.company.title)

    await page.route(/\/assets\/formats-.*\.js$/, (route) => route.abort())
    await withDraft(page, readyTables('shop', 'ar'), 'company/data/org')
    const name = await cell(page, 'org', 'name').inputValue()
    const saveIt = async () => {
      await press(page, s.actions.save)
      await press(page, s.actions.formats.xlsx)
    }
    await saveIt()
    await expect(strip(page)).toContainText(s.lost.about)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await goTo(page, '#/company/start')
    await input(page).setInputFiles(upload(sample()))
    await expect(strip(page)).toContainText(s.lost.about)
    await expect(page.locator('.attach-problems')).toBeEmpty()
    await page.unrouteAll()
    await press(page, s.lost.refresh)
    await goTo(page, '#/company/data/org')
    await expect(cell(page, 'org', 'name')).toHaveValue(name)
    expect((await downloaded(page, saveIt)).name).toBe('soacut-company.xlsx')
  })

  test('files can be dropped on the page', async ({ page }) => {
    await page.goto('/#/company')
    const data = await page.evaluateHandle((files) => {
      const data = new DataTransfer()
      for (const [name, text] of Object.entries(files)) data.items.add(new File([text], name))
      return data
    }, sample())
    await page.locator('.drop').dispatchEvent('drop', { dataTransfer: data })
    await expectTargets(page, REAL)
  })

  test('warnings that do not stop the analysis are shown', async ({ page }) => {
    const files = sample()
    files['assets.yaml'] +=
      '- { id: archive, name: Archive, type: storage, owner: IT, classification: internal, crown_jewel: true }\n'
    await page.goto('/?lang=en#/company')
    await input(page).setInputFiles(upload(files))
    await page.locator('.target', { hasText: 'Archive' }).click()
    await expect(page.locator('.night-text')).toContainText('No recorded path leads to this target')
    await expect(page.locator('.problems li')).toContainText('assets.yaml, line 13')
  })
})

test.describe('under soacut ui', () => {
  /** The local server sends the files of the folder, and the fictional company next to them. */
  const folder = async (page: Page, files: Record<string, string>) => {
    await page.route('**/isms.json', (r) => r.fulfill({ json: { ...files, _folder: 'my-isms' } }))
    await page.route('**/example.json', (r) => r.fulfill({ json: sample() }))
  }
  test('broken files show on the page, and a fix updates it by itself', async ({ page }) => {
    const files = { ...sample(), 'risks.yaml': '- { id: R-01 }\n' }
    await page.route('**/isms.json', (r) => r.fulfill({ json: { ...files, _folder: 'my-isms' } }))
    await page.goto('/')
    await expect(title(page)).toHaveText(s.problems.title)
    await expect(page.locator('.problems li').first()).toContainText('risks.yaml، السطر 1')
    await page.getByRole('button', { name: 'English' }).click()
    await expect(page.locator('.problems li').first()).toContainText('risks.yaml, line 1')
    files['risks.yaml'] = sample()['risks.yaml']!
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.locator('.area-about')).toContainText('my-isms')
    await expect(page.locator('.target')).toHaveCount(4)
  })
  test('a copy can be edited here, and the folder comes back', async ({ page }) => {
    await folder(page, { ...sample(), 'exceptions.yaml': '[]\n' })
    await page.goto('/')
    await page.getByRole('link', { name: s.actions.edit }).click()
    await expect(title(page)).toHaveText(s.data.folderTitle)
    await press(page, s.data.copy)
    await cell(page, 'org', 'name').fill('نسختي')
    await expect(page.locator('.area-about')).toContainText('نسختي')
    // The folder is read again whenever the page comes back into view. What is written here stays.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await goTo(page, '#/company/start')
    await press(page, s.company.folder)
    await page.getByRole('link', { name: s.nav.company }).click()
    await expect(page.locator('.area-about')).toContainText('my-isms')
    await page.getByRole('link', { name: s.nav.example }).click()
    await expectTargets(page, REAL)
  })
})

test('a filled-in company is tidy on A4', async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 1024, height: 780 })
  await withDraft(page, tablesOf(sample()), 'company')
  for (const path of ['', '/data/connections', '/data/controls']) {
    await goTo(page, `#/company${path}`)
    await expect(page.locator(`[aria-current][href="#/company${path}"]`).first()).toBeVisible()
    const { text, ...tidy } = await onPaper(page)
    expect.soft(tidy, path || 'results').toEqual({ buttons: [], cut: 0, missing: 0, wallsUnderTheLine: 0 })
    expect(text).toContain('بيدر')
  }
})

for (const lang of ['ar', 'en'] as const) {
  for (const path of [
    'company',
    'company/start',
    'company/records/risks',
    ...['org', 'assets', 'controls', 'risks'].map((x) => `company/data/${x}`),
  ])
    test(`${path} with a company in ${lang} fits the screen and passes the accessibility rules`, async ({ page }) => {
      await withDraft(page, readyTables('clinic', lang), path, lang)
      if (path.includes('data')) await page.locator('.record button[aria-expanded=false]').first().click()
      await expectFit(page)
    })
  test(`an empty company in ${lang} fits the screen and passes the accessibility rules`, async ({ page }) => {
    for (const path of ['company/data/org', 'company/data/exceptions', 'company']) {
      await withDraft(page, emptyTables(lang), path, lang)
      await expectFit(page)
    }
  })
}

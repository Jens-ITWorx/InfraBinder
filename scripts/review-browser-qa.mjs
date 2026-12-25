import assert from 'node:assert/strict'
import { resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, settlePage } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const { browser, page } = await createBrowserQaSession({ baseUrl, executablePath: resolveBrowserExecutable() })
page.setDefaultTimeout(30000)
page.on('pageerror', error => console.error(error.message))
try {
  await page.goto(baseUrl)
  await page.getByTestId('enter-demo').waitFor()
  const seed = await page.evaluate(() => performance.getEntriesByType('resource').filter(entry => entry.name.includes('/data-seed-')).length)
  assert.equal(seed, 0, 'Login must not preload demo data')
  await page.getByTestId('enter-demo').click()
  const acme = page.locator('.ib-portfolio-card').filter({ hasText: 'ACME Logistics' }).first()
  await acme.getByRole('button', { name: /Pin ACME/ }).click()
  await page.getByRole('button', { name: 'Compact view' }).click()
  await acme.getByRole('button', { name: 'Open workspace' }).click()
  await page.locator('.ib-lens').first().waitFor()
  await settlePage(page)
  for (const width of [320, 360, 390, 412, 540, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    const overflow = await page.locator('main').evaluate(el => el.scrollWidth - el.clientWidth)
    console.log({ width, overflow })
    assert.ok(overflow <= 1)
    if (width === 390) {
      if (process.env.IBCHECK) await page.screenshot({path: process.env.IBCHECK + '/mobile.png'})
      await page.locator('.ib-lens').first().click()
      await page.waitForFunction(() => document.activeElement?.classList.contains('ib-attention'))
      await page.keyboard.press('Escape')
    }
  }
  await page.locator('.ib-lens').first().click()
  await page.getByRole('button', { name: 'Open full list' }).waitFor()
  const count = await page.locator('.ib-inspector-list li').count()
  assert.ok(count > 40)
  await page.getByRole('button', { name: 'Open full list' }).click()
  await page.locator('.ib-review-link').first().waitFor()
  assert.equal(await page.locator('.ib-review-link').count(), count)
  for (const [tab, expected] of [['Network', 1], ['Sites', 9]]) {
    await page.locator('main .ib-tab').getByText(tab, {exact:true}).click()
    assert.equal(await page.locator('.ib-gap-card').count(), expected)
  }
  await page.getByLabel('Filter reviews').fill('Warehouse Scanner')
  assert.equal(await page.locator('.ib-review-link').count(), 1)
  await page.locator('.ib-review-link').first().click()
  await page.waitForURL(/\/assets/)
  await settlePage(page)
  await page.locator('.ib-statusbar button').filter({hasText:'Backup'}).click()
  await page.locator('[data-testid="settings-tab-safety"][aria-pressed=true]').waitFor()
  console.log('Review, filters, navigation and responsive checks passed')
} finally {
  await browser.close()
}

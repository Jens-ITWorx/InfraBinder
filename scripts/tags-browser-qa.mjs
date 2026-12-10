import { clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openPrimaryWorkspace } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page, null)
  await page.getByRole('heading', { name: 'Operational map', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })

  await clickButton(page, 'Settings')
  await clickButton(page, 'Templates & tags')
  await page.getByLabel('New tag name').fill('qa-browser-tag')
  await clickButton(page, 'Create tag')
  await expectVisibleText(page, 'qa-browser-tag')

  await clickButton(page, 'Assets')
  await page.getByLabel('Select LP-MAG-02').check()
  await clickButton(page, 'Select multiple')
  await page.getByLabel('Bulk tag').selectOption({ label: 'qa-browser-tag' })
  await clickButton(page, 'Bulk add tag')
  await expectVisibleText(page, '1 assets tagged with qa-browser-tag')
  await expectVisibleText(page, 'qa-browser-tag')

  await page.getByLabel('Select LP-MAG-02').check()
  await clickButton(page, 'Bulk mark reviewed')
  await expectVisibleText(page, '1 assets marked as reviewed')

  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('LP-MAG-02')
  await page.getByLabel('Tag').selectOption({ label: 'qa-browser-tag' })
  await expectVisibleText(page, 'LP-MAG-02')
  await page.getByLabel('Saved view name').fill('QA tagged assets')
  await clickButton(page, 'Save view')
  await expectVisibleText(page, 'QA tagged assets')

  await clickButton(page, 'Pack Builder')
  await expectVisibleText(page, '24_tags.md')
  await expectVisibleText(page, '25_saved_views.md')
  const downloadPromise = page.waitForEvent('download', { timeout: 10_000 })
  await clickButton(page, 'Generate ZIP')
  await downloadPromise
  await expectVisibleText(page, 'ZIP downloaded')

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('LP-MAG-02')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await clickButton(page, 'Search')
  await page.getByRole('heading', { name: 'Search Console', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    createTag: 'passed',
    assetBulkAddTag: 'passed',
    bulkMarkReviewed: 'passed',
    searchTagFilter: 'passed',
    savedView: 'passed',
    packFiles: ['24_tags.md', '25_saved_views.md'],
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

import { clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openPrimaryWorkspace } from './browserQaScenarios.mjs'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const evidenceDir = mkdtempSync(join(tmpdir(), 'infrabinder-field-mode-'))
const fieldPhotoPath = join(evidenceDir, 'field-photo.png')
writeFileSync(fieldPhotoPath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lVgU1wAAAABJRU5ErkJggg==', 'base64'))
const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath, grantClipboard: true })

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page, null)
  await page.getByTestId('nav-field-mode').click()
  await page.getByTestId('field-mode-view').waitFor({ state: 'visible', timeout: 10_000 })
  await expectVisibleText(page, 'Scope')
  await page.getByTestId('field-mode-search').fill('LP-MAG-02')
  await expectVisibleText(page, 'LP-MAG-02')

  const assetCard = page.locator('article').filter({ hasText: 'LP-MAG-02' }).first()
  await assetCard.getByRole('button').first().click()
  await expectVisibleText(page, 'Selected field context')
  await page.locator('[data-testid="attachments-asset-ast-acme-lpmag02"] summary').click()
  await page.getByTestId('attachment-camera-input').setInputFiles(fieldPhotoPath)
  await page.getByPlaceholder('What does this file prove or clarify for support?').fill('Field photo from mobile QA.')
  await clickButton(page, 'Add attachment')
  await expectVisibleText(page, 'field-photo.png')
  await page.locator('article').filter({ hasText: 'field-photo.png' }).first().locator('span').filter({ hasText: 'asset photo' }).first().waitFor({ state: 'visible', timeout: 10_000 })

  await page.getByTestId('field-mode-camera-input').setInputFiles(fieldPhotoPath)
  await page.getByPlaceholder('Short note from the floor').fill('Field mode QA note linked to LP-MAG-02 with camera evidence.')
  await page.getByPlaceholder('What should support know about this evidence?').fill('Photo captured from field mode QA.')
  await page.getByTestId('field-mode-save-capture').click()
  await expectVisibleText(page, 'Field capture saved locally')

  await assetCard.getByRole('button', { name: /Copy Markdown/i }).click()
  await expectVisibleText(page, 'Asset fiche Markdown copied')

  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('field-photo.png')
  await expectVisibleText(page, 'field-photo.png')

  await page.locator('header select').selectOption('ws-nova')
  await page.getByTestId('nav-field-mode').click()
  await page.getByTestId('field-mode-search').fill('LP-MAG-02')
  await expectVisibleText(page, 'No matching assets in this workspace.')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByTestId('mobile-nav-more').waitFor({ state: 'visible', timeout: 10_000 })
  const staleMissingInfoNavCount = await page.getByTestId('mobile-nav-missing-info').count()
  if (staleMissingInfoNavCount !== 0) throw new Error('Mobile More button should not expose the misleading mobile-nav-missing-info test id')
  await page.getByTestId('mobile-nav-field-mode').click()
  await page.getByTestId('field-mode-view').waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByRole('heading', { name: 'Field Mode' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('field-mode-search').fill('LP-MAG-02')
  const mobileOverflow = await hasHorizontalOverflow(page)
  assertNoConsoleErrors(consoleMessages, { ignoredText: [/favicon|manifest/i] })
  if (desktopOverflow || mobileOverflow) throw new Error(`Horizontal overflow detected: desktop=${desktopOverflow} mobile=${mobileOverflow}`)

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    fieldLookup: 'passed',
    cameraAttachment: 'passed',
    fieldCaptureEvidence: 'passed',
    markdownCopy: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

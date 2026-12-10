import { clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openPrimaryWorkspace } from './browserQaScenarios.mjs'
import { readFileSync } from 'node:fs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page, null)
  await clickButton(page, 'Settings')

  await clickButton(page, 'Backup & safety')
  const downloadPromise = page.waitForEvent('download', { timeout: 10_000 })
  await clickButton(page, 'Export all data JSON')
  const download = await downloadPromise
  const exportPath = await download.path()
  if (!exportPath) throw new Error('Exported JSON download path unavailable.')
  const exportedJson = readFileSync(exportPath, 'utf8')
  const exported = JSON.parse(exportedJson)
  if (exportedJson.includes('blobDataUrl')) throw new Error('Exported JSON contains attachment blobDataUrl.')
  assertExportCounts(exported)

  await page.getByTestId('sample-restore-open-settings').click()
  await page.getByTestId('reset-demo-dialog').waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('reset-demo-confirm').click()
  await expectVisibleText(page, 'Sample data restored.')

  await clickButton(page, 'Settings')
  await clickButton(page, 'Import / export')
  await page.getByTestId('settings-import-json-file').setInputFiles(exportPath)
  await page.getByTestId('settings-import-json').click()
  await page.getByTestId('import-confirm-dialog').waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('import-mode-select').selectOption('replace')
  await page.getByTestId('import-confirm-apply').click()
  await expectVisibleText(page, 'Replace all local data completed')
  await page.getByTestId('import-confirm-cancel').click()

  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('LP-MAG-02')
  await expectVisibleText(page, 'LP-MAG-02')
  await page.getByPlaceholder('Search active workspace...').fill('Warehouse Operations VLAN')
  await expectVisibleText(page, 'Warehouse Operations VLAN')
  await page.getByPlaceholder('Search active workspace...').fill('Zebra Technologies')
  await expectVisibleText(page, 'Zebra Technologies')
  await page.getByPlaceholder('Search active workspace...').fill('Customer Overview Handover')
  await expectVisibleText(page, 'Customer Overview Handover')
  await page.getByLabel('Tag').selectOption({ label: 'critical' })
  const selectedTag = await page.getByLabel('Tag').inputValue()
  if (!selectedTag.includes('critical')) throw new Error('Critical tag filter was not selected.')

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  for (const term of ['LP-MAG-02', 'Warehouse Operations VLAN', 'Zebra Technologies', 'Customer Overview Handover']) {
    await page.getByPlaceholder('Search active workspace...').fill(term)
    await expectVisibleText(page, 'No Nova Accountancy results')
  }

  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const mobileModules = ['Workspaces', 'Overview', 'Assets', 'Network', 'Vendors & Renewals', 'Templates', 'All Documents', 'Settings']
  for (const item of mobileModules) {
    await openMobileNav(page)
    await clickButton(page, item)
    await page.waitForTimeout(100)
    if (await hasHorizontalOverflow(page)) throw new Error(`Mobile viewport has horizontal overflow in ${item}`)
  }
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    roundtrip: {
      workspaces: exported.data.workspaces.length,
      assets: exported.data.assets.length,
      networkObjects: exported.data.networkObjects.length,
      vendors: exported.data.vendors.length,
      templates: exported.data.templates.length,
      documents: exported.data.documents.length,
      tags: exported.data.tags.length,
      attachmentBlobData: false,
    },
    sampleRestore: 'passed',
    import: 'passed',
    workspaceIsolation: 'passed',
    mobileModules,
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

function assertExportCounts(exported) {
  const data = exported?.data
  if (!data) throw new Error('Export did not contain data.')
  for (const key of ['workspaces', 'assets', 'networkObjects', 'vendors', 'templates', 'documents', 'tags']) {
    if (!Array.isArray(data[key]) || data[key].length < 1) throw new Error(`Export missing expected ${key}.`)
  }
}

async function openMobileNav(page) {
  const button = page.getByLabel('Open navigation')
  if (await button.isVisible().catch(() => false)) await button.click()
}

import { clickButton, downloadFromButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, setSettingsImportText, openPrimaryWorkspace, openMobileNavigationItem } from './browserQaScenarios.mjs'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-import-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page, null)
  await clickButton(page, 'Settings')
  await expectVisibleText(page, 'JSON backups include attachment metadata only')
  await expectVisibleText(page, 'ZIP packs include attachment files only when the local browser blob is still available')
  await clickButton(page, 'Backup & safety')
  const backupDownload = await downloadFromButton(page, 'Export all data JSON', downloadDir)
  const backupText = await readFile(backupDownload.path, 'utf8')

  await clickButton(page, 'Templates & tags')
  await page.getByLabel('New tag name').fill('qa-import-temp')
  await Promise.all([
    expectVisibleText(page, 'Tag saved locally'),
    clickButton(page, 'Create tag'),
  ])
  await expectVisibleText(page, 'qa-import-temp')

  await clickButton(page, 'Import / export')
  await setSettingsImportText(page, backupText)
  await page.getByTestId('settings-import-json').click()
  await expectVisibleText(page, 'Import preview')
  await page.getByTestId('import-preview-tab-conflicts').click()
  await expectVisibleText(page, 'Conflicts')
  await page.getByTestId('import-confirm-cancel').click()
  await page.getByTestId('import-confirm-dialog').waitFor({ state: 'hidden', timeout: 10_000 })

  await setSettingsImportText(page, backupText)
  await page.getByTestId('settings-import-json').click()
  await page.getByTestId('import-mode-select').selectOption('merge-new')
  await Promise.all([
    expectVisibleText(page, 'Merge new records only completed'),
    page.getByTestId('import-confirm-apply').click(),
  ])
  await page.getByTestId('import-confirm-cancel').click()

  await setSettingsImportText(page, backupText)
  await page.getByTestId('settings-import-json').click()
  await page.getByTestId('import-mode-select').selectOption('replace')
  await Promise.all([
    expectVisibleText(page, 'Replace all local data completed'),
    page.getByTestId('import-confirm-apply').click(),
  ])
  await page.getByTestId('import-confirm-cancel').click()

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('LP-MAG-02')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Settings', 'Settings')
  await clickButton(page, 'Import / export')
  await page.getByRole('heading', { name: 'Import / Export' }).waitFor({ state: 'visible', timeout: 10_000 })
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    exportAllData: 'passed',
    previewCancel: 'passed',
    mergeImport: 'passed',
    replaceImport: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
  if (process.env.KEEP_QA_ARTIFACTS !== '1') {
    await rm(qaDir, { recursive: true, force: true })
  }
}

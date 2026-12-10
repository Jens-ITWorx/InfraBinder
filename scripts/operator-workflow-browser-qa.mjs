import { clickButton, downloadFromButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, setImportText, openCommandPaletteItem, openPrimaryWorkspace, openMobileNavigationItem } from './browserQaScenarios.mjs'
import { unzipSync, strFromU8 } from 'fflate'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-operator-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })
const evidencePath = join(qaDir, 'operator-evidence.txt')
await writeFile(evidencePath, 'InfraBinder operator workflow QA fixture. No secrets.\n', 'utf8')

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page)
  await page.locator('header select').selectOption('ws-acme')

  await openCommandPaletteItem(page, 'LP-MAG-02', 'command-palette-item-object-Asset-ast-acme-lpmag02')
  await expectVisibleText(page, 'LP-MAG-02')

  const attachmentSection = page.locator('[data-testid="attachments-asset-ast-acme-lpmag02"]')
  await attachmentSection.waitFor({ state: 'visible', timeout: 10_000 })
  await attachmentSection.locator('summary').click()
  await attachmentSection.getByTestId('attachment-file-input').setInputFiles(evidencePath)
  await attachmentSection.getByPlaceholder('What does this file prove or clarify for support?').fill('Operator QA evidence for LP-MAG-02 handover.')
  await attachmentSection.locator('select').selectOption('manual')
  await attachmentSection.getByTestId('add-attachment').click()
  await attachmentSection.getByText('operator-evidence.txt', { exact: false }).waitFor({ state: 'visible', timeout: 10_000 })

  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('operator-evidence')
  await expectVisibleText(page, 'Attachment', { visibleOnly: true })
  await expectVisibleText(page, 'operator-evidence.txt')

  await clickButton(page, 'Document Generator')
  await page.locator('select').filter({ hasText: 'LP-MAG-02' }).selectOption('ast-acme-lpmag02')
  await expectVisibleText(page, 'operator-evidence.txt')
  await page.getByTestId('save-generated-document').click()
  await expectVisibleText(page, 'Saved to Documentation Center')

  await clickButton(page, 'Documentation Center')
  await expectVisibleText(page, 'Generated documents')
  await expectVisibleText(page, 'Asset fiche - ast-acme-lpmag02')

  await clickButton(page, 'Pack Builder')
  await expectVisibleText(page, '10_attachments.md')
  const zipDownload = await downloadFromButton(page, 'Generate ZIP', downloadDir)
  const zip = unzipSync(new Uint8Array(await readFile(zipDownload.path)))
  const zipNames = Object.keys(zip)
  const attachmentMarkdown = zipNames.find((name) => name.endsWith('/10_attachments.md'))
  if (!attachmentMarkdown) throw new Error('Operator ZIP export is missing 10_attachments.md')
  if (!strFromU8(zip[attachmentMarkdown]).includes('operator-evidence.txt')) {
    throw new Error('Operator ZIP attachment metadata does not mention operator-evidence.txt')
  }

  await clickButton(page, 'Import / Export')
  const workspaceJson = await downloadFromButton(page, 'Download workspace JSON', downloadDir)
  const workspaceBackupText = await readFile(workspaceJson.path, 'utf8')
  const workspaceBackup = JSON.parse(workspaceBackupText)
  if (!workspaceBackupText.includes('operator-evidence.txt')) throw new Error('Workspace JSON export is missing operator evidence metadata')
  if (workspaceBackupText.includes('blobDataUrl')) throw new Error('Workspace JSON export leaked attachment blob data')
  if (!workspaceBackup.data?.documents?.some((document) => document.title.includes('Asset fiche'))) {
    throw new Error('Workspace JSON export is missing saved generated document metadata')
  }

  await setImportText(page, workspaceBackupText)
  await page.getByTestId('import-export-preview-json').click()
  await expectVisibleText(page, 'Import preview')
  await page.getByTestId('import-preview-tab-conflicts').click()
  await expectVisibleText(page, 'Conflicts')
  await page.getByTestId('import-confirm-cancel').click()
  await page.getByTestId('import-confirm-dialog').waitFor({ state: 'hidden', timeout: 10_000 })

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('operator-evidence')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Pack Builder', 'Documentation Pack Builder')
  await openMobileNavigationItem(page, 'Import / Export', 'Import / Export')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    assetLookup: 'passed',
    evidenceAttachment: 'passed',
    searchFindsEvidence: 'passed',
    documentSaved: 'passed',
    zipExport: zipDownload.filename,
    workspaceJson: workspaceJson.filename,
    importPreviewCancel: 'passed',
    novaIsolation: 'passed',
    mobilePackAndImport: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
  if (process.env.KEEP_QA_ARTIFACTS !== '1') {
    await rm(qaDir, { recursive: true, force: true })
  }
}

import { clickButton, downloadFromButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, setSettingsImportText, openMobileNavigationItem } from './browserQaScenarios.mjs'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-import-attachments-qa-'))
const downloadDir = join(qaDir, 'downloads')
const fixturePath = join(qaDir, 'qa-import-attachment.txt')
await mkdir(downloadDir, { recursive: true })
await writeFile(fixturePath, 'InfraBinder import attachment regression fixture. No secrets.\n', 'utf8')

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await clickButton(page, 'Assets')
  const attachmentSection = page.locator('[data-testid="attachments-asset-ast-acme-lpmag02"]')
  await attachmentSection.waitFor({ state: 'visible', timeout: 10_000 })
  await attachmentSection.locator('summary').click()
  await attachmentSection.getByTestId('attachment-file-input').setInputFiles(fixturePath)
  await attachmentSection.getByPlaceholder('What does this file prove or clarify for support?').fill('Import/attachment regression evidence.')
  await attachmentSection.locator('select').selectOption('manual')
  await attachmentSection.getByTestId('add-attachment').click()
  await attachmentSection.getByText('qa-import-attachment.txt', { exact: false }).waitFor({ state: 'visible', timeout: 10_000 })

  await clickButton(page, 'Settings')
  await clickButton(page, 'Backup & safety')
  const backupDownload = await downloadFromButton(page, 'Export all data JSON', downloadDir)
  const backupText = await readFile(backupDownload.path, 'utf8')
  const backup = JSON.parse(backupText)
  const exportedAttachment = backup.data.attachments.find((attachment) => attachment.fileName === 'qa-import-attachment.txt')
  if (!exportedAttachment) throw new Error('Exported JSON is missing attachment metadata')
  if ('blobDataUrl' in exportedAttachment) throw new Error('Exported JSON leaked blobDataUrl')

  await clickButton(page, 'Import / export')
  await setSettingsImportText(page, '{ invalid json')
  await page.getByTestId('settings-import-json').click()
  await expectVisibleText(page, 'Expected')

  await runImportMode(page, backupText, 'merge-new', 'Merge new records only completed', true)
  await runImportMode(page, backupText, 'skip-conflicts', 'Skip conflicts completed')
  await runImportMode(page, backupText, 'merge-overwrite', 'Merge and overwrite conflicts completed')
  await runImportMode(page, backupText, 'single-workspace', 'Import single workspace completed')
  await runImportMode(page, backupText, 'import-as-new-workspace', 'Import as new workspace completed')

  await page.evaluate(async () => {
    const request = indexedDB.open('infrabinder-attachment-blobs-demo', 1)
    await new Promise((resolve, reject) => {
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs', { keyPath: 'attachmentId' })
      }
      request.onsuccess = () => resolve(undefined)
      request.onerror = () => reject(request.error)
    })
    const db = request.result
    await new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readwrite')
      tx.objectStore('blobs').put({
        attachmentId: 'att-orphan-browser-qa',
        storageRef: 'attachment:att-orphan-browser-qa',
        fileName: 'orphan.txt',
        fileType: 'text/plain',
        fileSize: 4,
        dataUrl: 'data:text/plain;base64,ZmFrZQ==',
        updatedAt: new Date().toISOString(),
      })
      tx.oncomplete = () => resolve(undefined)
      tx.onerror = () => reject(tx.error)
    })
  })
  await page.getByTestId('settings-tab-overview').click()
  await clickButton(page, 'Refresh attachment storage')
  await expectVisibleText(page, 'Orphaned blobs')
  await clickButton(page, 'Clean orphaned blob records')
  await clickButton(page, 'Clean orphaned blobs')
  await waitForAttachmentCleanup(page)

  await clickButton(page, 'Backup & safety')
  await page.getByTestId('sample-restore-open-settings').click()
  await page.getByTestId('reset-demo-confirm').click()
  await waitForSampleRestore(page)
  await openDesktopNav(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('qa-import-attachment')
  await expectVisibleText(page, 'No ACME Logistics results')
  await page.getByPlaceholder('Search active workspace...').fill('LP-MAG-02')
  await expectVisibleText(page, 'LP-MAG-02')
  await page.locator('header select').selectOption('ws-nova')
  await openDesktopNav(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('qa-import-attachment')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Settings', 'Settings')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    attachmentJsonMetadataOnly: true,
    invalidImport: 'passed',
    importModes: ['merge-new', 'skip-conflicts', 'merge-overwrite', 'single-workspace', 'import-as-new-workspace'],
    orphanBlobCleanup: 'passed',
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

async function runImportMode(page, backupText, mode, expectedText, cancelOnly = false) {
  await setSettingsImportText(page, backupText)
  await page.getByTestId('settings-import-json').click()
  await page.getByTestId('import-mode-select').selectOption(mode)
  if (cancelOnly) {
    await page.getByTestId('import-confirm-cancel').click()
    await page.getByTestId('import-confirm-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
    await setSettingsImportText(page, backupText)
    await page.getByTestId('settings-import-json').click()
    await page.getByTestId('import-mode-select').selectOption(mode)
  }
  await page.getByTestId('import-confirm-apply').click()
  await expectVisibleText(page, expectedText)
  await page.getByTestId('import-confirm-cancel').click()
}

async function openDesktopNav(page, name) {
  await clickButton(page, name)
}

async function waitForSampleRestore(page) {
  await page.waitForFunction(() => {
    const status = document.querySelector('[data-testid="app-status"]')?.textContent ?? ''
    const activeWorkspace = document.querySelector('header select') instanceof HTMLSelectElement
      ? document.querySelector('header select')?.value
      : ''
    const body = document.body.textContent ?? ''
    return status.includes('Sample data restored.')
      || (activeWorkspace === 'ws-acme' && body.includes('ACME Logistics'))
  }, null, { timeout: 10_000 })
}

async function waitForAttachmentCleanup(page) {
  await page.waitForFunction(() => {
    const status = document.body.textContent ?? ''
    const rows = Array.from(document.querySelectorAll('div')).map((element) => element.textContent ?? '')
    return status.includes('Orphaned attachment blob records cleaned up')
      || rows.some((text) => /Orphaned blobs\s*0/.test(text))
  }, null, { timeout: 10_000 })
}

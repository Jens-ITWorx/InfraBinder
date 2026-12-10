import { clickButton, downloadFromButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, setSettingsImportText, openPrimaryWorkspace, openMobileNavigationItem } from './browserQaScenarios.mjs'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const passphrase = 'InfraBinder-QA-passphrase-2026'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-data-safety-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)
  await openPrimaryWorkspace(page, null)
  await clickButton(page, 'Settings')
  await clickButton(page, 'Backup & safety')

  await page.getByLabel('Export passphrase').fill(passphrase)
  await page.getByLabel('Confirm passphrase').fill(passphrase)
  const encryptedDownload = await downloadFromButton(page, 'Export encrypted backup', downloadDir)
  const encryptedText = await readFile(encryptedDownload.path, 'utf8')
  if (!encryptedText.includes('"encrypted"')) throw new Error('Encrypted export does not look encrypted')
  if (encryptedText.includes('LP-MAG-02')) throw new Error('Encrypted export leaked plain sample content')

  await setEncryptedImportText(page, encryptedText)
  await page.getByPlaceholder('Encrypted backup passphrase').fill('wrong-passphrase')
  await page.getByTestId('preview-encrypted-import').click()
  await expectVisibleText(page, 'Could not decrypt backup')

  await setEncryptedImportText(page, encryptedText)
  await page.getByPlaceholder('Encrypted backup passphrase').fill(passphrase)
  await page.getByTestId('preview-encrypted-import').click()
  await expectVisibleText(page, 'Encrypted backup decrypted')
  await page.getByTestId('import-confirm-cancel').click()

  const backupDownload = await downloadFromButton(page, 'Export all data JSON', downloadDir)
  const backupText = await readFile(backupDownload.path, 'utf8')
  await clickButton(page, 'Import / export')
  await setSettingsImportText(page, backupText)
  await page.getByTestId('settings-import-json').click()
  await page.getByTestId('import-mode-select').selectOption('merge-new')
  await page.getByTestId('import-confirm-apply').click()
  await expectVisibleText(page, 'Merge new records only completed')
  await page.getByTestId('import-confirm-cancel').click()
  await expectVisibleText(page, 'created before merge-new import')

  await page.getByTestId('run-integrity-scan').click()
  await page.getByTestId('integrity-report-results').waitFor({ state: 'visible', timeout: 10_000 })
  const integrityDownload = await downloadFromButton(page, 'Export integrity report', downloadDir)
  const integrityMarkdown = await readFile(integrityDownload.path, 'utf8')
  if (!integrityMarkdown.includes('InfraBinder Data Integrity Report')) throw new Error('Integrity report download did not contain expected title')

  await clickButton(page, 'Backup & safety')
  await page.getByTestId('sample-restore-open-settings').click()
  await page.getByTestId('reset-demo-cancel').click()
  await expectVisibleText(page, 'Sample restore cancelled')
  await page.getByTestId('sample-restore-open-settings').click()
  await page.getByTestId('reset-demo-confirm').click()
  await waitForSampleRestore(page)

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('LP-MAG-02')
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
    encryptedExport: encryptedDownload.filename,
    wrongPassphrase: 'passed',
    encryptedPreview: 'passed',
    importSnapshot: 'passed',
    integrityReport: integrityDownload.filename,
    sampleRestore: 'passed',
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

async function waitForSampleRestore(page) {
  await page.waitForFunction(() => {
    const text = document.body.innerText
    return text.includes('ACME Logistics') && text.includes('Open workspace')
  }, null, { timeout: 10_000 })
}

async function setEncryptedImportText(page, value) {
  await page.getByPlaceholder('{ "meta": { "encrypted": true }, "ciphertext": ... }').evaluate((textarea, text) => {
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    valueSetter?.call(textarea, text)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

import { clickButton, downloadFromButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable, stopServer, waitForServer } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors } from './browserQaScenarios.mjs'
import { unzipSync, strFromU8 } from 'fflate'
import { mkdtemp, writeFile, readFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'

const preferredUrl = process.env.QA_BASE_URL
const executablePath = resolveBrowserExecutable()

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-attachment-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })
const fixturePath = join(qaDir, 'qa-evidence.txt')
await writeFile(fixturePath, 'InfraBinder v2.8.1 attachment QA fixture. No secrets.\n', 'utf8')

let server
let baseUrl = preferredUrl
if (!baseUrl) {
  baseUrl = 'http://127.0.0.1:5188/'
  server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5188', '--strictPort'], {
    cwd: resolve('.'),
    shell: true,
    stdio: 'pipe',
  })
  baseUrl = await waitForServer(['http://127.0.0.1:5188/'])
} else if (!(await isReachable(baseUrl))) {
  throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)
}

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await clickByRole(page, 'button', 'Assets')
  await expectVisibleText(page, 'LP-MAG-02', { visibleOnly: true })

  const attachmentSection = page.locator('[data-testid="attachments-asset-ast-acme-lpmag02"]')
  await attachmentSection.waitFor({ state: 'visible', timeout: 10_000 })
  await attachmentSection.locator('summary').click()
  await attachmentSection.getByTestId('attachment-file-input').setInputFiles(fixturePath)
  await attachmentSection.getByPlaceholder('What does this file prove or clarify for support?').fill('QA evidence for LP-MAG-02 label printer.')
  await attachmentSection.locator('select').selectOption('manual')
  await attachmentSection.getByTestId('add-attachment').click()
  await attachmentSection.getByText('qa-evidence.txt', { exact: false }).waitFor({ state: 'visible', timeout: 10_000 })

  const metadataInput = attachmentSection.locator('input.input')
  await metadataInput.fill('Updated QA evidence metadata for LP-MAG-02.')
  await attachmentSection.getByRole('button', { name: 'Save metadata' }).click()
  await expectVisibleText(page, 'Attachment metadata saved')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    attachmentSection.getByRole('button', { name: 'Open', exact: true }).click(),
  ])
  const attachmentDownload = download.suggestedFilename()
  const downloadedPath = join(downloadDir, 'opened-attachment.txt')
  await download.saveAs(downloadedPath)
  if (attachmentDownload !== 'qa-evidence.txt' || !(await readFile(downloadedPath)).equals(await readFile(fixturePath))) {
    throw new Error('Opening the attachment must download the original evidence file')
  }

  await clickByRole(page, 'button', 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('Updated QA evidence')
  await expectVisibleText(page, 'Attachment', { visibleOnly: true })
  await expectVisibleText(page, 'qa-evidence.txt')

  await clickByRole(page, 'button', 'Generate doc')
  await expectVisibleText(page, 'qa-evidence.txt')

  await clickByRole(page, 'button', 'Pack Builder')
  await expectVisibleText(page, '10_attachments.md')
  const zipDownload = await downloadFromButton(page, 'Generate ZIP', downloadDir)
  const zipBuffer = new Uint8Array(await readFile(zipDownload.path))
  const zip = unzipSync(zipBuffer)
  const zipNames = Object.keys(zip)
  const attachmentMdName = zipNames.find((name) => name.endsWith('/10_attachments.md'))
  const attachmentFileName = zipNames.find((name) => name.includes('/attachments/att-') && name.endsWith('qa-evidence.txt'))
  if (!attachmentMdName) throw new Error('ZIP is missing 10_attachments.md')
  if (!strFromU8(zip[attachmentMdName]).includes('qa-evidence.txt')) throw new Error('10_attachments.md does not reference qa-evidence.txt')
  if (!attachmentFileName) throw new Error('ZIP is missing attachment file under /attachments/')

  await clickByRole(page, 'button', 'Import / Export')
  const jsonDownload = await downloadFromButton(page, 'Download workspace JSON', downloadDir)
  const json = JSON.parse(await readFile(jsonDownload.path, 'utf8'))
  const exportedAttachment = json.data.attachments.find((attachment) => attachment.fileName === 'qa-evidence.txt')
  if (!exportedAttachment) throw new Error('Workspace JSON export is missing attachment metadata')
  if ('blobDataUrl' in exportedAttachment) throw new Error('Workspace JSON export leaked blobDataUrl')

  await clickByRole(page, 'button', 'Assets')
  await attachmentSection.getByRole('button', { name: 'Archive' }).click()
  await page.getByRole('button', { name: 'Archive attachment' }).click()
  await attachmentSection.getByText('No attachments yet.', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })

  await page.locator('header select').selectOption('ws-nova')
  await clickByRole(page, 'button', 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('qa-evidence')
  await expectVisibleText(page, 'No Nova Accountancy results')
  const novaAttachmentCount = await page.getByText('qa-evidence.txt', { exact: false }).count()
  if (novaAttachmentCount !== 0) throw new Error('Nova workspace shows ACME attachment metadata')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.screenshot({ path: join(qaDir, 'desktop-attachment-flow.png'), fullPage: false })

  await page.locator('header select').selectOption('ws-acme')
  await clickByRole(page, 'button', 'Assets')
  await attachmentSection.waitFor({ state: 'visible', timeout: 10_000 })
  await page.setViewportSize({ width: 390, height: 844 })
  const mobileOverflow = await hasHorizontalOverflow(page)
  await page.screenshot({ path: join(qaDir, 'mobile-attachment-section.png'), fullPage: false })

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    attachmentDownload,
    zipFile: zipDownload.filename,
    zipContainsAttachmentMarkdown: Boolean(attachmentMdName),
    zipContainsAttachmentFile: Boolean(attachmentFileName),
    jsonContainsMetadata: Boolean(exportedAttachment),
    jsonContainsBlobDataUrl: false,
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
    screenshots: {
      desktop: join(qaDir, 'desktop-attachment-flow.png'),
      mobile: join(qaDir, 'mobile-attachment-section.png'),
    },
  }, null, 2))
} finally {
  await browser.close()
  if (server) await stopServer(server)
  if (process.env.KEEP_QA_ARTIFACTS !== '1') {
    await rm(qaDir, { recursive: true, force: true })
  }
}

async function clickByRole(page, role, name) {
  if (role === 'button') return clickButton(page, name)
  const locator = page.getByRole(role, { name, exact: true }).first()
  await locator.click()
}

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge',
  '/usr/bin/microsoft-edge-stable',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean)

export function findBrowserExecutable() {
  return chromeCandidates.find((candidate) => existsSync(candidate))
}

export function resolveBrowserExecutable() {
  const executablePath = findBrowserExecutable()
  if (!executablePath) throw new Error('No Chrome or Edge executable found for browser QA.')
  return executablePath
}

export async function isReachable(url) {
  try {
    const response = await fetch(url)
    return response.ok
  } catch {
    return false
  }
}

export async function waitForServer(urls, timeoutMs = 20_000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    for (const url of urls) {
      if (await isReachable(url)) return url
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error('Dev server did not become reachable.')
}

export async function resetLocalData(page, { includeAttachmentBlobs = true } = {}) {
  await page.evaluate(async ({ includeAttachmentBlobs }) => {
    localStorage.clear()
    const databaseNames = ['infrabinder-local-first-demo']
    if (includeAttachmentBlobs) databaseNames.push('infrabinder-attachment-blobs-demo')
    await Promise.all(databaseNames.map((databaseName) => new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(databaseName)
      request.onsuccess = request.onerror = request.onblocked = () => resolve(undefined)
    })))
  }, { includeAttachmentBlobs })
}

export async function clickButton(page, name, { exact = true } = {}) {
  let button = page.getByRole('button', { name, exact }).first()
  const currentLabel = {
    'Local Assistant': 'Assistant',
    'Document Generator': 'Create Document',
    'Pack Builder': 'Documentation Packs',
    'Documentation Center': 'All Documents',
    'Template Library': 'Templates',
    Dashboard: 'Overview',
    Users: 'People & Access',
  }[name]
  if ((!(await button.count()) || !(await button.isVisible())) && currentLabel) {
    button = page.getByRole('button', { name: currentLabel, exact: true }).first()
  }
  if (!(await button.count()) || !(await button.isVisible())) {
    const targetLabel = currentLabel ?? name
    const navigationGroup = {
      Assets: 'Infrastructure',
      'Sites & Locations': 'Infrastructure',
      Network: 'Infrastructure',
      Services: 'Infrastructure',
      'People & Access': 'Knowledge',
      Procedures: 'Knowledge',
      'Known Issues': 'Knowledge',
      'Vendors & Renewals': 'Knowledge',
      'All Documents': 'Documents',
      'Create Document': 'Documents',
      'Capture Inbox': 'Documents',
      'Review Queue': 'Documents',
      Assistant: 'Tools & Settings',
      'Documentation Packs': 'Tools & Settings',
      Templates: 'Tools & Settings',
      'Archived Items': 'Tools & Settings',
      Settings: 'Tools & Settings',
      'Import / Export': 'Tools & Settings',
    }[targetLabel]
    if (navigationGroup) {
      const groupButton = page.getByRole('button', { name: navigationGroup, exact: true }).filter({ visible: true }).first()
      if (await groupButton.count()) await groupButton.click()
      button = page.getByRole('button', { name: targetLabel, exact: true }).filter({ visible: true }).first()
    }
  }
  if (!(await button.count()) || !(await button.isVisible())) {
    if (name === 'Search') {
      await page.keyboard.press('Control+K')
      await page.getByTestId('command-palette').waitFor({ state: 'visible', timeout: 10_000 })
      await page.getByTestId('command-palette-input').fill('Search')
      await page.getByTestId('command-palette-item-view-search').click()
      return
    }
    const moreActions = page.getByTestId('detail-more-actions').filter({ visible: true }).first()
    if (await moreActions.count()) {
      await moreActions.click()
      button = page.getByRole('button', { name, exact }).first()
    }
  }
  await button.click()
}

export async function expectVisibleText(page, text, { timeout = 10_000, visibleOnly = true } = {}) {
  const locator = page.getByText(text, { exact: false })
  const scoped = visibleOnly ? locator.filter({ visible: true }) : locator
  try {
    await scoped.first().waitFor({ state: 'visible', timeout })
  } catch (error) {
    const headings = await page.getByRole('heading', { level: 1 }).allTextContents()
    throw new Error(`Expected visible text ${JSON.stringify(text)} at ${new URL(page.url()).pathname} (${headings.join(', ')})`, { cause: error })
  }
}

export async function expectAnyVisibleText(page, texts, options) {
  await Promise.any(texts.map((text) => expectVisibleText(page, text, options)))
}

export async function downloadFromButton(page, name, downloadDir, { timeout = 15_000, uniqueFileName = false } = {}) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout }),
    clickButton(page, name),
  ])
  const filename = download.suggestedFilename()
  const path = join(downloadDir, uniqueFileName ? `${Date.now()}-${filename}` : filename)
  await download.saveAs(path)
  return { filename, path }
}

export async function hasHorizontalOverflow(page, { tolerance = 0 } = {}) {
  return page.evaluate((tolerance) => document.documentElement.scrollWidth > document.documentElement.clientWidth + tolerance, tolerance)
}

export async function stopServer(child) {
  if (process.platform === 'win32' && child.pid) {
    await new Promise((resolve) => {
      const killer = spawn('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
      killer.on('exit', resolve)
      killer.on('error', resolve)
    })
    return
  }
  child.kill()
}

import { chromium } from 'playwright-core'
import { clickButton, expectVisibleText, hasHorizontalOverflow, resetLocalData } from './browserQaHelpers.mjs'

export const desktopViewport = { width: 1366, height: 900 }
export const mobileViewport = { width: 390, height: 844 }

export async function createBrowserQaSession({
  baseUrl,
  executablePath,
  acceptDownloads = true,
  viewport = desktopViewport,
  grantClipboard = false,
  reducedMotion,
} = {}) {
  const browser = await chromium.launch({ executablePath, headless: true })
  const contextOptions = { acceptDownloads, viewport }
  if (reducedMotion) contextOptions.reducedMotion = reducedMotion
  const context = await browser.newContext(contextOptions)
  if (grantClipboard && baseUrl) {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(baseUrl).origin })
  }
  const page = await context.newPage()
  const consoleMessages = []
  page.on('console', (message) => consoleMessages.push({ type: message.type(), text: message.text() }))
  page.on('pageerror', (error) => consoleMessages.push({ type: 'pageerror', text: error.message }))
  return { browser, context, page, consoleMessages }
}

export async function openSeededInfraBinder(page, baseUrl, resetOptions) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  await resetLocalData(page, resetOptions)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expectVisibleText(page, 'InfraBinder')
  const demoButton = page.getByTestId('enter-demo')
  await demoButton.waitFor({ state: 'visible', timeout: 10_000 })
  await demoButton.click()
  // The workspace code loads after the session is established.
  await page.locator('#workspace-content').waitFor({ state: 'visible' })
}

/** A navigation fades the new page in; wait until that is done. */
export async function settlePage(page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.waitForFunction(() => !document.getAnimations().some(({ id, playState }) => id === 'page-in' && playState === 'running'), null, { timeout: 15_000 })
}

/** Chooses a workspace in the header and waits until its first page is there, so no click lands on the old one. */
export async function switchWorkspace(page, workspaceId) {
  await page.locator('header select').selectOption(workspaceId)
  await page.waitForURL((url) => url.pathname.startsWith(`/w/${workspaceId}/`))
  await settlePage(page)
}

/** Confirms the sample restore and waits until the dialog has gone; it stays open while restoring and after an error. */
export async function confirmSampleRestore(page) {
  await page.getByTestId('reset-demo-confirm').click()
  await page.getByTestId('reset-demo-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
  await settlePage(page)
}

export async function openPrimaryWorkspace(page, expectedText = 'Needs attention') {
  const workspaceSelect = page.locator('header select:visible')
  if (await workspaceSelect.count()) {
    await workspaceSelect.selectOption('ws-acme')
    await settlePage(page)
  }
  const openWorkspaceButton = page.getByRole('button', { name: 'Open workspace', exact: true }).first()
  if (await openWorkspaceButton.count()) await openWorkspaceButton.click()
  if (expectedText) await expectVisibleText(page, expectedText)
}

export async function openMobileNavigationItem(page, label, heading = label) {
  await page.setViewportSize(mobileViewport)
  await page.getByLabel('Open navigation').click()
  await clickButton(page, label)
  await page.getByRole('heading', { name: heading, exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
}

export async function openCommandPaletteItem(page, query, testId) {
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette').waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('command-palette-input').fill(query)
  await page.getByTestId(testId).click()
  await page.waitForTimeout(250)
}

export async function setImportText(page, value) {
  await page.getByTestId('import-export-json-textarea').evaluate((textarea, text) => {
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    valueSetter?.call(textarea, text)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
  await page.waitForFunction(() => {
    const button = document.querySelector('[data-testid="import-export-preview-json"]')
    return button instanceof HTMLButtonElement && !button.disabled
  }, null, { timeout: 10_000 })
}

export async function setSettingsImportText(page, value) {
  await page.getByTestId('settings-import-json-textarea').evaluate((textarea, text) => {
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    valueSetter?.call(textarea, text)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
  await page.getByTestId('settings-import-json').waitFor({ state: 'visible', timeout: 10_000 })
  await page.waitForFunction(() => {
    const button = document.querySelector('[data-testid="settings-import-json"]')
    return button instanceof HTMLButtonElement && !button.disabled
  }, null, { timeout: 10_000 })
}

export function relevantConsoleMessages(consoleMessages, { ignoredText = [] } = {}) {
  return consoleMessages.filter((message) =>
    message.type === 'pageerror' || (
      ['error', 'warning'].includes(message.type)
      && !/Download the React DevTools/i.test(message.text)
      && !/Failed to load resource: the server responded with a status of 502 \(Bad Gateway\)/i.test(message.text)
      && !ignoredText.some((pattern) => pattern.test(message.text))
    ),
  )
}

export function assertNoConsoleErrors(consoleMessages, options) {
  const relevantLogs = relevantConsoleMessages(consoleMessages, options)
  if (relevantLogs.length) throw new Error(`Console errors/warnings found: ${JSON.stringify(relevantLogs)}`)
}

export async function assertNoHorizontalOverflow(page, label = 'viewport') {
  const overflow = await hasHorizontalOverflow(page)
  if (overflow) throw new Error(`${label} has horizontal overflow`)
  return overflow
}

export async function measureDesktopAndMobileOverflow(page, mobileAction) {
  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.setViewportSize(mobileViewport)
  if (mobileAction) await mobileAction()
  const mobileOverflow = await hasHorizontalOverflow(page)
  return { desktopOverflow, mobileOverflow }
}

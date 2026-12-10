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
}

export async function openPrimaryWorkspace(page, expectedText = 'Needs attention') {
  const workspaceSelect = page.locator('header select')
  if (await workspaceSelect.count()) await workspaceSelect.selectOption('ws-acme')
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

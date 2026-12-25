import { clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { assertNoConsoleErrors, createBrowserQaSession, openMobileNavigationItem, openSeededInfraBinder, switchWorkspace } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

const customProcedure = 'QA cache clear runbook'
const starterWorkspace = 'QA Network Starter Workspace'

try {
  await openSeededInfraBinder(page, baseUrl)

  await clickButton(page, 'Template Library')
  await expectVisibleText(page, 'Template Library')
  await expectVisibleText(page, 'Small Business IT Workspace')

  await page.getByRole('button', { name: 'Preview' }).first().click()
  await expectVisibleText(page, 'Global template')
  await clickButton(page, 'Close preview')

  await page.getByRole('button', { name: 'Duplicate' }).first().click()
  await expectVisibleText(page, 'Template duplicated locally')

  await clickButton(page, 'Create template')
  await page.getByTestId('template-name-input').fill(customProcedure)
  await page.getByTestId('template-body-input').fill('Open affected app\nClear local cache\nRestart app\nVerify sign-in')
  await clickButton(page, 'Save template')
  await expectVisibleText(page, 'Template saved locally')

  await page.getByPlaceholder('Search templates...').fill(customProcedure)
  await expectVisibleText(page, customProcedure)
  const customCard = page.locator('article').filter({ hasText: customProcedure }).first()
  await customCard.getByRole('button', { name: /Use in ACME Logistics/i }).click()
  await page.getByRole('button', { name: 'Use in current workspace' }).click()
  await expectVisibleText(page, `Created in ACME Logistics: procedure "${customProcedure}"`)

  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill(customProcedure)
  await expectVisibleText(page, customProcedure)

  await clickButton(page, 'Template Library')
  await clickButton(page, 'Workspace Starters')
  await page.getByPlaceholder('Search templates...').fill('Network Documentation Starter')
  await expectVisibleText(page, 'Network Documentation Starter')
  await page.getByTestId('create-workspace-from-starter').click()
  await page.getByTestId('starter-workspace-name').fill(starterWorkspace)
  await page.getByTestId('confirm-create-workspace-from-starter').click()
  await page.waitForFunction((workspaceName) => {
    const workspaceSelect = document.querySelector('header select')
    return workspaceSelect instanceof HTMLSelectElement
      && workspaceSelect.selectedOptions[0]?.textContent?.trim() === workspaceName
  }, starterWorkspace, { timeout: 10_000 })
  await clickButton(page, 'Services')
  await expectVisibleText(page, 'DNS/DHCP')
  await clickButton(page, 'Network')
  await expectVisibleText(page, 'Primary VLAN inventory')

  await switchWorkspace(page, 'ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill(customProcedure)
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Template Library', 'Template Library')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    previewBuiltIn: 'passed',
    duplicateTemplate: 'passed',
    customProcedureTemplate: 'passed',
    useInWorkspace: 'passed',
    workspaceStarter: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

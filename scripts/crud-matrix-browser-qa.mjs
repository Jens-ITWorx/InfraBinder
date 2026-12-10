import { clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openMobileNavigationItem } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await verifyWorkspaceCrud(page)
  await page.locator('header select').selectOption('ws-acme')
  await verifyRackCrud(page)

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA Matrix Rack')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.locator('header select').selectOption('ws-acme')
  await page.setViewportSize({ width: 390, height: 844 })
  await openMobileNavigationItem(page, 'Archived Items', 'Archived Items')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    workspaceCreateEditDeleteCancel: 'passed',
    rackCreateEditArchiveRestore: 'passed',
    rackUnitCreateEditArchive: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

async function verifyWorkspaceCrud(page) {
  await clickButton(page, 'Create workspace')
  await page.getByRole('dialog', { name: 'Create workspace' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Name').fill('QA Matrix Workspace')
  await page.getByLabel('Type').selectOption('internal')
  await page.getByLabel('Support level').fill('QA lifecycle')
  await page.getByLabel('Attention summary').fill('Created by CRUD matrix QA.')
  await page.getByLabel('Description').fill('Temporary workspace used to validate workspace create/edit/delete confirmations.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await page.getByLabel('Open workspaces overview').click()
  await page.locator('article').filter({ hasText: 'QA Matrix Workspace' }).first().waitFor({ state: 'visible', timeout: 10_000 })

  const workspaceCard = page.locator('article').filter({ hasText: 'QA Matrix Workspace' }).first()
  await workspaceCard.getByRole('button', { name: 'More actions for QA Matrix Workspace' }).click()
  await workspaceCard.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('dialog', { name: 'Edit workspace' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Support level').fill('QA lifecycle edited')
  await page.getByLabel('Description').fill('QA lifecycle edited')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA lifecycle edited')

  const deleteWorkspace = workspaceCard.getByRole('button', { name: 'Delete', exact: true })
  if (!(await deleteWorkspace.isVisible().catch(() => false))) {
    await workspaceCard.getByRole('button', { name: 'More actions for QA Matrix Workspace' }).click()
  }
  await deleteWorkspace.click()
  await page.getByTestId('app-confirm-dialog').waitFor({ state: 'visible', timeout: 10_000 })
  await clickButton(page, 'Cancel')
  await expectVisibleText(page, 'Delete cancelled')
  await workspaceCard.waitFor({ state: 'visible', timeout: 10_000 })
}

async function verifyRackCrud(page) {
  await clickButton(page, 'Network')
  await clickButton(page, 'Racks')
  await clickButton(page, 'Add rack')
  await page.getByRole('dialog', { name: 'Create rack' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Name').fill('QA Matrix Rack')
  await page.getByLabel('Height (U)').fill('12')
  await page.getByLabel('Site').selectOption('site-acme-hq')
  await page.getByLabel('Location').selectOption('loc-acme-hq-server')
  await page.getByLabel('Notes').fill('Rack created by CRUD matrix QA.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA Matrix Rack')

  await page.getByRole('button').filter({ hasText: 'QA Matrix Rack' }).first().click()
  await clickButton(page, 'Edit')
  await page.getByRole('dialog', { name: /Edit QA Matrix Rack/ }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Notes').fill('Rack edited by CRUD matrix QA.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'Rack edited by CRUD matrix QA')

  await clickButton(page, 'Add unit')
  await page.getByRole('dialog', { name: 'Create rack unit' }).waitFor({ state: 'visible', timeout: 10_000 })
  const unitDialog = page.getByTestId('entity-editor-dialog')
  await unitDialog.getByLabel('Rack').selectOption({ label: 'QA Matrix Rack (12U)' })
  await unitDialog.getByLabel('Unit').fill('3')
  await unitDialog.getByLabel('Linked asset').selectOption('ast-acme-lpmag02')
  await unitDialog.getByLabel('Label').fill('QA Matrix Unit')
  await unitDialog.getByLabel('Notes').fill('Rack unit created by CRUD matrix QA.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'Rack unit created by CRUD matrix QA')

  const unitRow = page.locator('div').filter({ hasText: 'Rack unit created by CRUD matrix QA' }).filter({ hasText: 'Edit' }).first()
  await unitRow.getByRole('button', { name: 'Edit' }).last().click()
  await page.getByRole('dialog', { name: /Edit QA Matrix Unit/ }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('entity-editor-dialog').getByLabel('Notes').fill('Rack unit edited by CRUD matrix QA.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'Rack unit edited by CRUD matrix QA')

  const editedUnitRow = page.locator('div').filter({ hasText: 'Rack unit edited by CRUD matrix QA' }).filter({ hasText: 'Edit' }).first()
  await editedUnitRow.getByRole('button', { name: 'Archive' }).last().click()
  await page.getByTestId('app-confirm-dialog').waitFor({ state: 'visible', timeout: 10_000 })
  await clickButton(page, 'Cancel')
  await page.getByTestId('app-confirm-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
  await expectVisibleText(page, 'Rack unit edited by CRUD matrix QA')
  await editedUnitRow.getByRole('button', { name: 'Archive' }).last().click()
  await page.getByTestId('app-confirm-dialog').waitFor({ state: 'visible', timeout: 10_000 })
  await clickButton(page, 'Archive rack unit')
  await expectHiddenText(page, 'QA Matrix Unit')

  await clickButton(page, 'Archive')
  await page.getByTestId('app-confirm-dialog').waitFor({ state: 'visible', timeout: 10_000 })
  await clickButton(page, 'Archive rack')
  await expectHiddenText(page, 'QA Matrix Rack')

  await clickButton(page, 'Archived Items')
  await page.getByPlaceholder('Search archived items...').fill('QA Matrix Rack')
  await expectVisibleText(page, 'QA Matrix Rack')
  const archivedRack = page.locator('article').filter({ hasText: 'QA Matrix Rack' }).first()
  await archivedRack.getByRole('button', { name: 'Restore item' }).click()
  await archivedRack.waitFor({ state: 'hidden', timeout: 10_000 })
  await clickButton(page, 'Network')
  await clickButton(page, 'Racks')
  await expectVisibleText(page, 'QA Matrix Rack')
}

async function expectHiddenText(page, text) {
  await page.getByText(text, { exact: false }).first().waitFor({ state: 'hidden', timeout: 10_000 })
}

async function waitForEditorClosed(page) {
  await page.getByTestId('entity-editor-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
}

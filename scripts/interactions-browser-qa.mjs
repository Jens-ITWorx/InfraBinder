import { clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { assertNoConsoleErrors, createBrowserQaSession, openMobileNavigationItem, openPrimaryWorkspace, openSeededInfraBinder, switchWorkspace } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)
  await openPrimaryWorkspace(page, null)

  await verifyQuickNavigation(page)
  await verifyKeyboardShell(page)
  await verifyCoreEditorFlows(page)

  await clickButton(page, 'Archived Items')
  await page.getByPlaceholder('Search archived items...').fill('QA A11y Asset')
  await expectVisibleText(page, 'QA A11y Asset')
  await page.locator('article').filter({ hasText: 'QA A11y Asset' }).first().getByRole('button', { name: 'Restore item' }).click()
  await expectVisibleText(page, 'QA A11y Asset restored')

  await switchWorkspace(page, 'ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA A11y Asset')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Assets', 'Assets')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    keyboardShell: 'passed',
    formLabels: 'passed',
    validationFeedback: 'passed',
    editorCreateFlows: ['asset', 'site', 'location', 'user', 'service', 'procedure', 'knownIssue'],
    confirmCancel: 'passed',
    confirmArchiveRestore: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

/** Someone who clicks on right away must not lose that click while the first page is still coming in. */
async function verifyQuickNavigation(page) {
  await clickButton(page, 'Assets')
  const middleOf = async (name) => {
    const box = await page.getByRole('button', { name, exact: true }).filter({ visible: true }).first().boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  const [assets, network] = [await middleOf('Assets'), await middleOf('Network')]
  for (let round = 0; round < 3; round += 1) {
    for (const [target, path] of [[network, /\/network$/], [assets, /\/assets$/]]) {
      await page.mouse.click(...target)
      await page.waitForURL(path, { timeout: 5_000 }).catch(() => { throw new Error('A click right after a navigation got lost') })
    }
  }
}

async function verifyKeyboardShell(page) {
  await page.keyboard.press('Control+K')
  const input = page.getByTestId('command-palette-input')
  await input.waitFor({ state: 'visible', timeout: 10_000 })
  await input.fill('Settings')
  await page.getByTestId('command-palette-item-view-settings').waitFor({ state: 'visible', timeout: 10_000 })
  await page.keyboard.press('Escape')
  await page.getByTestId('command-palette').waitFor({ state: 'hidden', timeout: 10_000 })
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('Quick capture note')
  await page.getByTestId('command-palette-item-create-capture').click()
  await page.getByRole('dialog', { name: 'Quick capture' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Close quick capture').click()
  await page.getByRole('dialog', { name: 'Quick capture' }).waitFor({ state: 'hidden', timeout: 10_000 })
}

async function verifyCoreEditorFlows(page) {
  await createAsset(page)
  await createSite(page)
  await createLocation(page)
  await createUser(page)
  await createService(page)
  await createProcedure(page)
  await createKnownIssue(page)
}

async function createAsset(page) {
  await clickButton(page, 'Assets')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create asset' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Name').fill('QA A11y Asset')
  await page.getByLabel('Asset tag').fill('QA-A11Y-01')
  await page.getByLabel('IP address').fill('not-an-ip')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'Fix these before saving')
  await page.getByLabel('IP address').fill('192.168.40.77')
  await page.getByLabel('Notes').fill('Created by interaction QA.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA A11y Asset')
  await page.getByRole('button', { name: /QA A11y Asset/ }).click()
  await clickButton(page, 'Edit')
  await page.getByRole('dialog', { name: /Edit QA A11y Asset/ }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Notes').fill('Edited then cancelled by interaction QA.')
  await clickButton(page, 'Cancel')
  await expectVisibleText(page, 'Discard your changes?')
  await clickButton(page, 'Discard changes')
  await page.getByTestId('entity-editor-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
  const confirmation = page.getByTestId('app-confirm-dialog')
  await clickButton(page, 'Archive')
  await Promise.all([
    expectVisibleText(page, 'Archive cancelled'),
    confirmation.getByRole('button', { name: 'Cancel', exact: true }).click(),
  ])
  await confirmation.waitFor({ state: 'hidden', timeout: 10_000 })
  await expectVisibleText(page, 'QA A11y Asset')

  await clickButton(page, 'Archive')
  await Promise.all([
    expectVisibleText(page, 'Asset archived locally'),
    confirmation.getByRole('button', { name: 'Archive asset', exact: true }).click(),
  ])
}

async function createSite(page) {
  await clickButton(page, 'Sites & Locations')
  await clickButton(page, 'Add site')
  await page.getByRole('dialog', { name: 'Create site' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Name').fill('QA A11y Site')
  await page.getByRole('textbox', { name: 'Type', exact: true }).fill('Warehouse')
  await page.getByLabel('Address').fill('QA Street 1')
  await page.getByLabel('Primary contact').fill('Local support')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA A11y Site')
}

async function createLocation(page) {
  await clickButton(page, 'Add location')
  await page.getByRole('dialog', { name: 'Create location' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Name').fill('QA A11y Room')
  await page.getByTestId('entity-editor-dialog').getByLabel('Site', { exact: true }).selectOption({ label: 'QA A11y Site' })
  await page.getByRole('textbox', { name: 'Type', exact: true }).fill('Support Room')
  await page.getByLabel('Floor').fill('1')
  await page.getByLabel('Room').fill('QA-101')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA A11y Room')
}

async function createUser(page) {
  await clickButton(page, 'Users')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create user' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Display name').fill('QA A11y User')
  await page.getByLabel('Username').fill('qa.a11y.user')
  await page.getByLabel('Email').fill('qa.a11y@example.invalid')
  await page.getByLabel('Department').fill('Support QA')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA A11y User')
}

async function createService(page) {
  await clickButton(page, 'Services')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create service' }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Name').fill('QA A11y Service')
  await page.getByLabel('Purpose').fill('Browser interaction QA coverage.')
  await page.getByRole('textbox', { name: 'Owner', exact: true }).fill('Local support')
  await page.getByRole('textbox', { name: 'Escalation', exact: true }).fill('Escalate to local workspace owner.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA A11y Service')
}

async function createProcedure(page) {
  await clickButton(page, 'Procedures')
  await clickButton(page, 'Add')
  const dialog = page.getByTestId('entity-editor-dialog')
  await page.getByRole('dialog', { name: 'Create procedure' }).waitFor({ state: 'visible', timeout: 10_000 })
  await dialog.getByLabel('Title').fill('QA A11y Procedure')
  await dialog.getByLabel('Category').fill('QA')
  await dialog.getByLabel('Purpose').fill('Validate editor label and save behavior.')
  await dialog.getByLabel('When to use').fill('During browser QA hardening.')
  await dialog.getByLabel('Verification').fill('The procedure appears in the list.')
  await dialog.getByLabel('Escalation').fill('No escalation required.')
  await dialog.getByTestId('add-procedure-step').click()
  await dialog.getByTestId('procedure-step-text').first().fill('Confirm editor fields are reachable by label.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA A11y Procedure')
}

async function createKnownIssue(page) {
  await clickButton(page, 'Known Issues')
  await clickButton(page, 'Add')
  const dialog = page.getByTestId('entity-editor-dialog')
  await page.getByRole('dialog', { name: 'Create known issue' }).waitFor({ state: 'visible', timeout: 10_000 })
  await dialog.getByLabel('Title').fill('QA A11y Known Issue')
  await dialog.getByLabel('Symptoms').fill('Interaction QA checks known issue form fields.')
  await dialog.getByLabel('Impact').fill('No customer impact.')
  await dialog.getByLabel('Workaround').fill('Use the local form shell.')
  await dialog.getByLabel('Permanent fix').fill('Keep labels explicit.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA A11y Known Issue')
}

async function waitForEditorClosed(page) {
  await page.getByTestId('entity-editor-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
}

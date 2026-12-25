import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clickButton, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { assertNoConsoleErrors, createBrowserQaSession, openPrimaryWorkspace, openSeededInfraBinder } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath, reducedMotion: 'reduce' })
page.setDefaultTimeout(8_000)
page.setDefaultNavigationTimeout(60_000)

const editor = page.getByTestId('entity-editor-dialog')
const palette = page.getByTestId('command-palette')
const detailTitle = (name) => page.locator('article h2.ib-detail-title').filter({ hasText: name }).first()
const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-editor-safety-qa-'))
const failures = []
const passed = []

const checks = {
  'Back asks before it leaves an editor with changes, and the record stays in its workspace': async () => {
    await clickButton(page, 'Assets')
    await clickButton(page, 'Edit')
    await editor.waitFor()
    const name = editor.getByLabel('Name', { exact: true })
    await name.fill('Half typed name')
    const path = new URL(page.url()).pathname
    await page.goBack()
    await editor.getByText('Discard your changes?').waitFor()
    if (new URL(page.url()).pathname !== path) throw new Error(`Back moved the page to ${page.url()}`)
    await editor.getByRole('button', { name: 'Keep editing' }).click()
    if (await name.inputValue() !== 'Half typed name') throw new Error('The typed text is gone')
    await editor.getByRole('button', { name: 'Cancel' }).click()
    await editor.getByRole('button', { name: 'Discard changes' }).click()
    await editor.waitFor({ state: 'hidden' })
  },
  'Back closes an untouched editor and nothing else': async () => {
    await clickButton(page, 'Assets')
    await clickButton(page, 'Edit')
    await editor.waitFor()
    const path = new URL(page.url()).pathname
    await page.goBack()
    await editor.waitFor({ state: 'hidden' })
    if (new URL(page.url()).pathname !== path) throw new Error(`Back moved the page to ${page.url()}`)
  },
  'Ctrl+K does not open the command palette over an editor': async () => {
    await clickButton(page, 'Assets')
    await clickButton(page, 'Edit')
    await editor.getByRole('button', { name: 'Cancel' }).focus()
    await page.keyboard.press('Control+K')
    await page.waitForTimeout(300)
    if (await palette.count()) throw new Error('The command palette opened')
  },
  'Enter adds a list item, and an item without Enter is saved as well': async () => {
    await clickButton(page, 'Services')
    await clickButton(page, 'Edit')
    await editor.waitFor()
    const dependencies = editor.getByLabel('Dependencies', { exact: true })
    await dependencies.fill('QA first dependency')
    await dependencies.press('Enter')
    if (!(await editor.isVisible())) throw new Error('Enter saved the record')
    await editor.getByText('QA first dependency').waitFor()
    await editor.getByLabel('Linked assets filter').press('Enter')
    if (!(await editor.isVisible())) throw new Error('Enter in a filter saved the record')
    await dependencies.fill('QA second dependency')
    await editor.getByRole('button', { name: 'Save' }).click()
    await editor.waitFor({ state: 'hidden' })
    await page.locator('article').getByText('QA second dependency').first().waitFor()
  },
  'Add unit starts with the rack that is open': async () => {
    await clickButton(page, 'Network')
    await clickButton(page, 'Racks')
    await clickButton(page, 'Add rack')
    if (await editor.getByLabel('Location', { exact: true }).inputValue()) throw new Error('A location was picked for the user')
    await editor.getByLabel('Name', { exact: true }).fill('QA Second Rack')
    await editor.getByRole('button', { name: 'Save' }).click()
    await editor.waitFor({ state: 'hidden' })
    const list = page.getByRole('button', { name: /QA Second Rack/ }).first()
    if (!(await list.isVisible())) await page.getByRole('button', { name: /rack list|choose rack|racks/i }).last().click()
    await list.click()
    await detailTitle('QA Second Rack').waitFor()
    await clickButton(page, 'Add unit')
    const rack = editor.getByLabel('Rack', { exact: true })
    const label = await rack.evaluate((select) => select.selectedOptions[0]?.textContent)
    if (!label?.startsWith('QA Second Rack')) throw new Error(`The editor starts with ${label}`)
  },
  'Opening a record from the palette shows it, whatever the filter or the earlier choice': async () => {
    await clickButton(page, 'Assets')
    await page.getByLabel('Filter assets').fill('FW-ACME')
    await openFromPalette('LP-MAG-02', 'object-Asset-ast-acme-lpmag02')
    await detailTitle('LP-MAG-02').waitFor()
    await page.getByLabel('Filter assets').fill('FW-ACME')
    await detailTitle('FW-ACME').waitFor()
    await openFromPalette('LP-MAG-02', 'object-Asset-ast-acme-lpmag02')
    await detailTitle('LP-MAG-02').waitFor()
  },
  'The chosen command stays in sight and is announced': async () => {
    await page.keyboard.press('Control+K')
    const input = page.getByTestId('command-palette-input')
    await input.waitFor()
    for (let step = 0; step < 25; step += 1) await page.keyboard.press('ArrowDown')
    const state = await input.evaluate((element) => {
      const option = document.getElementById(element.getAttribute('aria-activedescendant') ?? '')
      const list = option?.closest('[role="listbox"]')
      if (!option || !list) return 'no active option'
      const [inner, outer] = [option.getBoundingClientRect(), list.getBoundingClientRect()]
      if (option.getAttribute('aria-selected') !== 'true') return 'the active option is not selected'
      return inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1 ? '' : 'the active option is out of sight'
    })
    if (state) throw new Error(state)
  },
  'An attachment draft does not move along to another record': async () => {
    await clickButton(page, 'Assets')
    await openFromPalette('LP-MAG-02', 'object-Asset-ast-acme-lpmag02')
    await openAttachments()
    await page.getByTestId('attachment-file-input').first().setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('note') })
    await page.getByText('Selected: note.txt').first().waitFor()
    await openFromPalette('FW-ACME-01', 'object-Asset-ast-acme-fw01')
    await detailTitle('FW-ACME-01').waitFor()
    await openAttachments()
    if (await page.getByText('Selected: note.txt').count()) throw new Error('The file is still selected')
  },
  'The same file can be chosen again after the text was changed': async () => {
    await clickButton(page, 'Import / Export')
    const file = join(qaDir, 'backup.json')
    await writeFile(file, '{"from":"the file"}')
    const text = page.getByTestId('import-export-json-textarea')
    for (let round = 0; round < 2; round += 1) {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByLabel('Select JSON backup file').click()])
      await chooser.setFiles(file)
      await page.waitForFunction((element) => element.value.includes('the file'), await text.elementHandle())
      await text.fill('changed by hand')
    }
  },
  'A new command snippet belongs to the open procedure': async () => {
    await clickButton(page, 'Procedures')
    for (const [title, id] of [['WiFi', 'proc-acme-wifi-chk'], ['VPN', 'proc-acme-vpn-diag']]) {
      await openFromPalette(title, `object-Procedure-${id}`)
      const open = (await page.locator('article h2.ib-detail-title').first().textContent())?.trim()
      const linked = await page.getByTestId('command-library-panel').locator('fieldset').first().locator('label:has(input:checked)').allTextContents()
      if (linked.length !== 1 || linked[0].trim() !== open) throw new Error(`${open} is open, the snippet is linked to ${linked.join(', ') || 'nothing'}`)
    }
  },
  'Template dialogs say what is wrong and keep the text': async () => {
    await clickButton(page, 'Templates')
    await page.getByTestId('create-workspace-from-starter').first().click()
    await page.getByTestId('starter-workspace-name').fill('  ')
    if (await page.getByTestId('confirm-create-workspace-from-starter').isEnabled()) throw new Error('A workspace without a name can be created')
    await page.keyboard.press('Escape')
    await page.getByTestId('import-templates-open').click()
    await page.getByTestId('template-import-text').fill('{"nothing":true}')
    await page.getByTestId('submit-template-import').click()
    await page.getByText('Template import does not contain templates').waitFor()
    if (await page.getByTestId('template-import-text').inputValue() !== '{"nothing":true}') throw new Error('The pasted text is gone')
  },
}

try {
  await openSeededInfraBinder(page, baseUrl)
  await openPrimaryWorkspace(page, null)
  for (const [name, check] of Object.entries(checks)) {
    try {
      await check()
      passed.push(name)
    } catch (error) {
      failures.push(`${name}: ${error.message.split('\n')[0]}`)
    }
    // Every check starts from a fresh page: an open dialog of one must not break the next.
    await page.goto(new URL('/w/ws-acme/dashboard', baseUrl).href, { waitUntil: 'domcontentloaded' })
    await page.locator('#workspace-content').waitFor()
  }
  if (failures.length) throw new Error(`Editor safety checks failed (${failures.length}):\n- ${failures.join('\n- ')}`)
  assertNoConsoleErrors(consoleMessages)
  console.log(JSON.stringify({ status: 'passed', baseUrl, executablePath, checks: passed }, null, 2))
} finally {
  await browser.close()
  await rm(qaDir, { recursive: true, force: true })
}

async function openFromPalette(query, itemId) {
  await page.locator('#workspace-content').click({ position: { x: 2, y: 2 } }).catch(() => undefined)
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill(query)
  await page.getByTestId(`command-palette-item-${itemId}`).click()
  await palette.waitFor({ state: 'hidden' })
}

async function openAttachments() {
  const section = page.locator('details[data-testid^="attachments-"]').first()
  if (!(await section.evaluate((element) => element.open))) await section.locator('summary').click()
}

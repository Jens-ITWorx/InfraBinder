import { clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { assertNoConsoleErrors, createBrowserQaSession, openMobileNavigationItem, openPrimaryWorkspace, openSeededInfraBinder, switchWorkspace } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath, grantClipboard: true })

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page, null)
  await switchWorkspace(page, 'ws-acme')
  await clickButton(page, 'Local Assistant')
  await expectVisibleText(page, 'Provider: none')
  await expectVisibleText(page, 'Scope: ACME Logistics only')
  await page.getByTestId('assistant-context-preview').waitFor({ state: 'visible', timeout: 10_000 })
  const contextText = await page.getByTestId('assistant-context-preview').innerText()
  if (contextText.includes('Nova Accountancy')) throw new Error('Assistant context leaked Nova workspace data.')
  if (contextText.includes('blobDataUrl')) throw new Error('Assistant context contains attachment blob data.')

  const draft = page.getByTestId('assistant-draft-preview')
  const internalDraft = await draft.innerText()
  await page.getByTestId('assistant-tone-select').selectOption('customer-facing')
  await expectVisibleText(page, 'Your IT documentation at ACME Logistics')
  if ((await draft.innerText()) === internalDraft) throw new Error('Assistant tone does not change the draft.')
  await page.getByTestId('assistant-task-select').selectOption('missing_field_suggestions')
  await expectVisibleText(page, 'Missing fields per record')
  if (await page.getByTestId('assistant-tone-select').count()) throw new Error('Assistant offers a tone for a task that ignores it.')

  await page.getByTestId('assistant-task-select').selectOption('capture_to_known_issue')
  await expectVisibleText(page, 'Suggested known issue')
  await page.getByTestId('assistant-copy-draft').click()
  await expectVisibleText(page, 'Draft copied')

  await clickButton(page, 'Open Missing Info')
  await page.getByRole('heading', { name: 'Review Queue', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await clickButton(page, 'Local Assistant')
  await clickButton(page, 'Open Document Generator')
  await expectVisibleText(page, 'Document Generator')

  await switchWorkspace(page, 'ws-nova')
  await clickButton(page, 'Local Assistant')
  await expectVisibleText(page, 'Scope: Nova Accountancy only')
  const novaContext = await page.getByTestId('assistant-context-preview').innerText()
  if (novaContext.includes('ACME Logistics')) throw new Error('Assistant context leaked ACME workspace data into Nova.')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Local Assistant', 'Local Assistant')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    localOnlyGuardrails: 'passed',
    contextPreview: 'passed',
    captureDraft: 'passed',
    copyDraft: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

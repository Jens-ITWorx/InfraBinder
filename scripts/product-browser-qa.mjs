import { awaitDownload, clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { assertNoConsoleErrors, createBrowserQaSession, openMobileNavigationItem, openPrimaryWorkspace, openSeededInfraBinder, switchWorkspace } from './browserQaScenarios.mjs'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const evidenceDir = mkdtempSync(join(tmpdir(), 'infrabinder-capture-evidence-'))
const quickCaptureImagePath = join(evidenceDir, 'qa-capture-evidence.png')
writeFileSync(quickCaptureImagePath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lVgU1wAAAABJRU5ErkJggg==', 'base64'))
const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath, grantClipboard: true })

try {
  await openSeededInfraBinder(page, baseUrl)
  await verifyPwaShell(page)

  await openPrimaryWorkspace(page)
  await expectVisibleText(page, 'Needs attention')
  await page.getByRole('heading', { name: 'Relationship map', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  for (const layer of ['Capture', 'Sites', 'Locations', 'Assets', 'Services', 'Procedures', 'Network', 'Vendors', 'Known issues']) {
    await page.getByRole('button', { name: new RegExp(`^${layer}: \\d+`) }).waitFor({ state: 'visible', timeout: 10_000 })
  }
  await page.getByRole('button', { name: /^Assets: \d+/ }).click()
  await expectVisibleText(page, 'asset-to-service links')
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  await page.getByRole('heading', { name: 'Lens · Review', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.keyboard.press('Escape')
  await page.getByRole('heading', { name: 'Needs attention', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })

  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette').waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('command-palette-input').fill('LP-MAG-02')
  await page.getByTestId('command-palette-item-object-Asset-ast-acme-lpmag02').click()
  await expectVisibleText(page, 'LP-MAG-02 opened in assets')
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('FW-ACME-01')
  await page.getByTestId('command-palette-item-object-Asset-ast-acme-fw01').click()
  await expectVisibleText(page, 'FW-ACME-01')
  await page.keyboard.press('Control+K')
  await expectVisibleText(page, 'Recent')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('Zebra Technologies')
  await page.getByTestId('command-palette-item-object-Vendor-vendor-acme-zebra').click()
  await expectVisibleText(page, 'Zebra Technologies')
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('SW-MAG-01 port 24')
  await page.getByTestId('command-palette-item-object-Network-net-acme-swmag01-p24').click()
  await expectVisibleText(page, 'SW-MAG-01 port 24')
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('Settings')
  await page.getByTestId('command-palette-item-view-settings').click()
  await expectVisibleText(page, 'Settings opened')
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('Nova')
  await page.getByTestId('command-palette-item-workspace-ws-nova').click()
  await page.getByRole('heading', { name: 'Nova Accountancy', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('ACME')
  await page.getByTestId('command-palette-item-workspace-ws-acme').click()
  await page.getByRole('heading', { name: 'ACME Logistics', exact: true }).waitFor({ state: 'visible', timeout: 10_000 })

  await page.keyboard.press('Control+K')
  await page.getByTestId('command-palette-input').fill('Quick capture note')
  await page.getByTestId('command-palette-item-create-capture').click()
  await page.getByRole('textbox', { name: 'Raw note' }).fill('QA quick capture with screenshot evidence for LP-MAG-02.')
  await page.getByTestId('quick-capture-file-input').setInputFiles(quickCaptureImagePath)
  await page.getByLabel('Evidence category').selectOption('screenshot')
  await page.getByLabel('Evidence description').fill('Small QA screenshot evidence.')
  await page.getByRole('button', { name: 'Save capture' }).click()
  await expectVisibleText(page, 'QA quick capture with screenshot evidence')
  await page.getByText('Evidence attachments', { exact: true }).first().click()
  await expectVisibleText(page, 'qa-capture-evidence.png')
  await page.getByAltText('Preview of qa-capture-evidence.png').waitFor({ state: 'visible', timeout: 10_000 })

  await clickButton(page, 'Capture Inbox')
  await expectVisibleText(page, 'Triage board')
  await expectVisibleText(page, 'Needs linking')
  await expectVisibleText(page, 'Ready to convert')
  await expectVisibleText(page, 'Waiting')
  const qaCaptureCard = await addCaptureNote(page, 'QA capture triage LP-MAG-02 needs status flow.')
  await openCaptureRefinementActions(qaCaptureCard)
  await qaCaptureCard.getByRole('button', { name: 'Needs linking' }).click()
  await qaCaptureCard.getByText('triaged', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await qaCaptureCard.getByRole('button', { name: 'Ready to convert' }).click()
  await qaCaptureCard.getByText('ready_to_convert', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await qaCaptureCard.getByRole('button', { name: 'Waiting' }).click()
  await qaCaptureCard.getByText('waiting', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await qaCaptureCard.getByLabel(/Select QA capture triage/).check()
  await clickButton(page, 'Show bulk actions')
  await page.getByLabel('Bulk tag').selectOption({ label: 'needs-review' })
  await clickButton(page, 'Add tag')
  await qaCaptureCard.getByLabel(/Select QA capture triage/).check()
  await page.getByLabel('Bulk link target').selectOption('srv-acme-print')
  await clickButton(page, 'Link selected')
  await qaCaptureCard.getByLabel(/Select QA capture triage/).check()
  await clickButton(page, 'Mark review reminder')
  await qaCaptureCard.getByLabel(/Select QA capture triage/).check()
  await clickButton(page, 'Process as notes')
  const qaDismissCaptureCard = await addCaptureNote(page, 'QA capture bulk dismiss item.')
  await qaDismissCaptureCard.getByLabel(/Select QA capture bulk dismiss/).check()
  await clickButton(page, 'Dismiss selected')
  const qaVendorCaptureCard = await addCaptureNote(page, 'QA capture vendor note for Zebra escalation contact.')
  await qaVendorCaptureCard.locator('select').first().selectOption({ label: 'Zebra Technologies - Vendor' })
  await qaVendorCaptureCard.getByRole('button', { name: 'Link object' }).click()
  await openCaptureRefinementActions(qaVendorCaptureCard)
  await waitForEnabled(qaVendorCaptureCard.getByRole('button', { name: 'Add as Vendor Note' }))
  await qaVendorCaptureCard.getByRole('button', { name: 'Add as Vendor Note' }).click()
  await waitForProcessedOrHidden(qaVendorCaptureCard)
  const qaNetworkCaptureCard = await addCaptureNote(page, 'QA capture network note for VLAN 40 firewall review.')
  await openCaptureRefinementActions(qaNetworkCaptureCard)
  await qaNetworkCaptureCard.getByRole('button', { name: 'Add as Network Note' }).click()
  await waitForProcessedOrHidden(qaNetworkCaptureCard)
  const qaDocumentCaptureCard = await addCaptureNote(page, 'QA capture document draft for LP-MAG-02 handover.')
  await openCaptureRefinementActions(qaDocumentCaptureCard)
  await qaDocumentCaptureCard.getByRole('button', { name: 'Create Document Draft' }).click()
  await waitForProcessedOrHidden(qaDocumentCaptureCard)

  await clickButton(page, 'Search')
  if (await page.getByPlaceholder('Search active workspace...').inputValue()) throw new Error('Fresh workspace search should start empty')
  await page.getByPlaceholder('Search active workspace...').fill('VLAN 40')
  await page.getByLabel('Object type').selectOption('Network')
  await expectVisibleText(page, 'Network')
  await expectVisibleText(page, 'Warehouse Operations VLAN')
  await page.getByLabel('Missing info').click()
  await expectVisibleText(page, 'Missing info')

  await clickButton(page, 'Assets')
  await page.getByLabel('Select LP-MAG-02').check()
  await clickButton(page, 'Select multiple')
  await clickButton(page, 'Bulk mark reviewed')
  await page.getByLabel('Select LP-MAG-02').check()
  await clickButton(page, 'Bulk archive')
  const archiveConfirmButton = page.getByRole('button', { name: 'Archive selected assets' })
  await archiveConfirmButton.click()
  await archiveConfirmButton.waitFor({ state: 'hidden', timeout: 10_000 })

  await clickButton(page, 'Archived Items')
  await page.getByPlaceholder('Search archived items...').fill('LP-MAG-02')
  await expectVisibleText(page, 'LP-MAG-02')
  const archivedLpMag = page.locator('article').filter({ hasText: 'LP-MAG-02' }).first()
  await archivedLpMag.getByRole('button', { name: 'Restore item' }).click()
  await archivedLpMag.waitFor({ state: 'hidden', timeout: 10_000 })

  await clickButton(page, 'Assets')
  await expectVisibleText(page, 'Related context')
  await clickButton(page, 'Services')
  await expectVisibleText(page, 'Relation context')
  await clickButton(page, 'Procedures')
  await clickButton(page, 'Add')
  await page.getByLabel('Title', { exact: true }).fill('QA structured spooler runbook')
  await page.getByRole('textbox', { name: 'Category' }).fill('Support')
  await page.getByLabel('Purpose').fill('Validate structured procedure steps in browser QA.')
  await page.getByLabel('When to use').fill('When printer queue validation needs a repeatable runbook.')
  await page.getByTestId('add-procedure-step').click()
  await page.getByTestId('add-procedure-step').click()
  await page.getByTestId('procedure-step-type').nth(0).selectOption('check')
  await page.getByTestId('procedure-step-text').nth(0).fill('Confirm LP-MAG-02 is powered on')
  await page.getByTestId('procedure-step-type').nth(1).selectOption('command')
  await page.getByTestId('procedure-step-text').nth(1).fill('Restart-Service Spooler')
  await page.getByTestId('procedure-step-notes').nth(1).fill('Copy command only; execute outside InfraBinder.')
  await page.getByRole('textbox', { name: 'Verification' }).fill('Print a test label.')
  await page.getByRole('textbox', { name: 'Escalation' }).fill('Escalate to infrastructure owner if queue remains stuck.')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'QA structured spooler runbook')
  await page.getByRole('button', { name: /QA structured spooler runbook/ }).click()
  await expectVisibleText(page, 'Check')
  await expectVisibleText(page, 'Command')
  await expectVisibleText(page, 'Restart-Service Spooler')
  await clickButton(page, 'Start run')
  await page.getByRole('button', { name: 'Mark done' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByPlaceholder('What proved the procedure worked?').waitFor({ state: 'visible', timeout: 10_000 })
  for (const button of await page.getByRole('button', { name: 'Mark done' }).all()) await button.click()
  await page.getByPlaceholder('What proved the procedure worked?').fill('Test label printed successfully.')
  await clickButton(page, 'Complete run')
  await page.getByRole('button', { name: 'Download run report' }).waitFor({ state: 'visible', timeout: 10_000 })
  await expectVisibleText(page, 'completed')
  const runReport = await awaitDownload(page, () => clickButton(page, 'Download run report'))
  if (!runReport.suggestedFilename().endsWith('.md')) throw new Error(`Unexpected procedure run report filename: ${runReport.suggestedFilename()}`)
  await expectVisibleText(page, 'Command Library')
  await page.getByLabel('Command snippet title').fill('QA spooler status command')
  await page.getByLabel('Command snippet platform').selectOption('powershell')
  await page.getByLabel('Command snippet risk').selectOption('high')
  await page.getByLabel('Command snippet description').fill('Copy-only command for checking the Windows Print Spooler service.')
  await page.getByLabel('Command snippet command').fill('Get-Service Spooler')
  await clickButton(page, 'Add snippet')
  await expectVisibleText(page, 'QA spooler status command')
  const commandSnippetCard = page.locator('article').filter({ hasText: 'QA spooler status command' }).first()
  await commandSnippetCard.getByText('Get-Service Spooler', { exact: false }).waitFor({ state: 'visible', timeout: 10_000 })
  await commandSnippetCard.getByRole('button', { name: 'Copy' }).click()
  await commandSnippetCard.getByRole('button', { name: 'Copy' }).waitFor({ state: 'visible', timeout: 10_000 })
  const commandMarkdown = await awaitDownload(page, () => commandSnippetCard.getByRole('button', { name: 'Markdown' }).click())
  if (!commandMarkdown.suggestedFilename().endsWith('.md')) throw new Error(`Unexpected command snippet filename: ${commandMarkdown.suggestedFilename()}`)
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA spooler status command')
  await page.getByLabel('Object type').selectOption('Command Snippet')
  await expectVisibleText(page, 'QA spooler status command')
  await expectVisibleText(page, 'high risk')
  await clickButton(page, 'Document Generator')
  await page.getByLabel('Document type').selectOption('procedure document')
  await page.getByLabel('Object').selectOption({ label: 'QA structured spooler runbook' })
  await expectVisibleText(page, '**Check:** Confirm LP-MAG-02 is powered on')
  await expectVisibleText(page, '**Command:** Restart-Service Spooler')
  await clickButton(page, 'Network')
  // The earlier switch-port lookup leaves this workspace on the matrix tab.
  await page.getByRole('navigation', { name: 'Network sections' }).getByRole('button', { name: 'Overview', exact: true }).click()
  await expectVisibleText(page, 'Relation context')
  await clickButton(page, 'Vendors & Renewals')
  await expectVisibleText(page, 'Relation context')

  await clickButton(page, 'Settings')
  await expectVisibleText(page, 'Estimated storage')
  await expectVisibleText(page, 'Migration info')
  await expectVisibleText(page, 'Platform Health')
  await expectVisibleText(page, 'Backup readiness')
  await clickButton(page, 'Backup & safety')
  await expectVisibleText(page, 'Local backup reminder')
  await expectVisibleText(page, 'Backup')
  await expectVisibleText(page, 'Reporting & Insights')
  await page.getByLabel('Reminder interval').selectOption('30')
  await expectVisibleText(page, 'Backup reminder saved locally')
  const qaEvidenceReport = await awaitDownload(page, () => page.getByTestId('download-qa-evidence-report').click())
  if (!qaEvidenceReport.suggestedFilename().endsWith('.md')) throw new Error(`Unexpected QA evidence filename: ${qaEvidenceReport.suggestedFilename()}`)
  const workspaceHealthReport = await awaitDownload(page, () => page.getByTestId('download-workspace-health-report').click())
  if (!workspaceHealthReport.suggestedFilename().endsWith('.md')) throw new Error(`Unexpected workspace health report filename: ${workspaceHealthReport.suggestedFilename()}`)

  await switchWorkspace(page, 'ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('LP-MAG-02')
  await expectVisibleText(page, 'No Nova Accountancy results')
  await page.getByPlaceholder('Search active workspace...').fill('QA spooler status command')
  await page.getByLabel('Object type').selectOption('Command Snippet')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Archived Items', 'Archived Items')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    dashboardCockpit: 'passed',
    captureTriageBoard: 'passed',
    captureEvidenceUpload: 'passed',
    captureBulkProcessing: 'passed',
    captureMultiOutputConversion: 'passed',
    commandPalette: 'passed',
    procedureReviewPolicies: 'passed',
    advancedSearch: 'passed',
    bulkMarkReviewed: 'passed',
    bulkArchiveRestore: 'passed',
    structuredProcedures: 'passed',
    procedureExecutionMode: 'passed',
    commandLibrary: 'passed',
    workspaceReports: 'passed',
    platformHealth: 'passed',
    qaEvidenceReport: 'passed',
    pwaShell: 'passed',
    relationPanels: ['asset', 'service', 'network', 'vendor'],
    settingsStorageStatus: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

async function openCaptureRefinementActions(card) {
  const summary = card.getByText('More refinement actions', { exact: true })
  await summary.click()
}

async function verifyPwaShell(page) {
  const result = await page.evaluate(async () => {
    const [manifest, offline, worker] = await Promise.all([
      fetch('/manifest.webmanifest').then(async (response) => ({ ok: response.ok, json: await response.json() })),
      fetch('/offline.html').then(async (response) => ({ ok: response.ok, text: await response.text() })),
      fetch('/sw.js').then(async (response) => ({ ok: response.ok, text: await response.text() })),
    ])
    return {
      manifestOk: manifest.ok && manifest.json.name === 'InfraBinder by ITWorx',
      offlineOk: offline.ok && offline.text.includes('InfraBinder is offline'),
      workerOk: worker.ok && worker.text.includes('infrabinder-local-shell-v3'),
    }
  })
  if (!result.manifestOk || !result.offlineOk || !result.workerOk) throw new Error(`PWA shell assets failed: ${JSON.stringify(result)}`)
}

async function addCaptureNote(page, text) {
  await page.locator('textarea[placeholder^="Example:"]').fill(text)
  await clickButton(page, 'Add capture')
  const card = page.locator('article').filter({ hasText: text.replace(/\.$/, '') }).first()
  await card.waitFor({ state: 'visible', timeout: 10_000 })
  return card
}

async function waitForEnabled(locator) {
  await locator.waitFor({ state: 'visible', timeout: 10_000 })
  const deadline = Date.now() + 10_000
  while (Date.now() < deadline) {
    if (await locator.isEnabled()) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('Timed out waiting for control to become enabled')
}

async function waitForProcessedOrHidden(card) {
  await Promise.race([
    card.getByText('processed', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 }),
    card.waitFor({ state: 'hidden', timeout: 10_000 }),
  ])
}

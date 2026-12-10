import { clickButton, hasHorizontalOverflow, isReachable, resolveBrowserExecutable, stopServer, waitForServer } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openPrimaryWorkspace, openMobileNavigationItem } from './browserQaScenarios.mjs'
import { unzipSync, strFromU8 } from 'fflate'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'

const preferredUrl = process.env.QA_BASE_URL
const executablePath = resolveBrowserExecutable()

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-export-artifacts-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })

const leanPackTemplatePayload = {
  app: 'InfraBinder',
  scope: 'global-templates',
  templates: [{
    id: 'tpl-qa-lean-export-artifact-pack',
    templateType: 'documentation_pack',
    name: 'QA lean export artifact pack',
    description: 'Safe browser QA pack template that excludes optional artifact sections.',
    category: 'Document Pack',
    version: '1.0',
    tags: ['qa', 'export'],
    content: {
      documentationPack: {
        includeAssets: false,
        includeServices: true,
        includeKnownIssues: false,
        includeAttachmentsMetadata: false,
        includeNetwork: false,
        includeVendorsLicensesContracts: false,
        includeMissingInfo: false,
        includeReviewLifecycle: true,
      },
    },
    createdAt: '2026-07-05T00:00:00.000Z',
    updatedAt: '2026-07-05T00:00:00.000Z',
    isBuiltIn: false,
    noCustomerData: true,
  }],
}

let server
let baseUrl = preferredUrl
if (!baseUrl) {
  baseUrl = 'http://127.0.0.1:5191/'
  server = spawnCommand('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5191', '--strictPort'], {
    cwd: resolve('.'),
    shell: true,
    stdio: 'pipe',
  })
  baseUrl = await waitForServer(['http://127.0.0.1:5191/'])
} else if (!(await isReachable(baseUrl))) {
  throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)
}

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page, null)
  await clickButton(page, 'Pack Builder')

  const fullWorkspace = await downloadAndUnzip(page, 'Generate ZIP', downloadDir)
  assertZipContains(fullWorkspace, [
    '01_workspace_overview.md',
    '04_assets.md',
    '10_attachments.md',
    '15_network_overview.md',
    '22_saved_documents.md',
    '24_tags.md',
    '25_saved_views.md',
    'data_export.json',
  ], 'full workspace pack')
  const fullOverview = readZipText(fullWorkspace, '01_workspace_overview.md')
  assertIncludes(fullOverview, 'Workspace: ACME Logistics', 'full workspace metadata')
  assertIncludes(fullOverview, 'Scope: Full workspace: ACME Logistics', 'full workspace scope metadata')
  assertIncludes(fullOverview, 'Data source: local-first browser data', 'full workspace data source metadata')
  assertIncludes(fullOverview, 'Included: current workspace data only', 'full workspace inclusion metadata')
  assertIncludes(fullOverview, 'Excluded: all other workspaces', 'full workspace exclusion metadata')
  const dataExport = JSON.parse(readZipText(fullWorkspace, 'data_export.json'))
  assertNoWorkspaceLeak(dataExport, 'full workspace data_export.json')
  if (dataExport?.meta?.scope !== 'workspace') throw new Error(`Expected workspace-scoped data_export.json, got ${dataExport?.meta?.scope}`)
  if (JSON.stringify(dataExport).includes('blobDataUrl')) throw new Error('data_export.json contains blobDataUrl')

  const staticSite = await downloadAndUnzip(page, 'Static site ZIP', downloadDir)
  assertZipContains(staticSite, ['index.html', 'search-index.json'], 'static documentation site')
  assertNoWorkspaceLeak(JSON.parse(readZipText(staticSite, 'search-index.json')), 'static site search index')

  await importLeanPackTemplate(page)
  await clickButton(page, 'Pack Builder')
  await page.getByTestId('pack-template-select').selectOption({ label: 'QA lean export artifact pack' })
  const leanTemplatePack = await downloadAndUnzip(page, 'Generate ZIP', downloadDir)
  assertZipContains(leanTemplatePack, [
    '01_workspace_overview.md',
    '02_sites.md',
    '03_users.md',
    '05_services.md',
    '06_procedures.md',
    '09_handover.md',
    '22_saved_documents.md',
    '23_pack_history.md',
    '24_tags.md',
    '25_saved_views.md',
    '26_procedure_runs.md',
    '27_command_library.md',
    '28_procedure_review_policies.md',
    'data_export.json',
  ], 'lean template full workspace pack')
  assertZipMissing(leanTemplatePack, [
    '04_assets.md',
    '07_known_issues.md',
    '08_missing_information.md',
    '10_attachments.md',
    '11_vendors.md',
    '12_licenses.md',
    '13_contracts.md',
    '14_renewals.md',
    '15_network_overview.md',
    '16_vlans_subnets.md',
    '17_switches_ports.md',
    '18_wifi_access_points.md',
    '19_firewalls_internet.md',
    '20_ip_registry.md',
    '21_subnet_vlan_usage.md',
  ], 'lean template full workspace pack')
  assertNoZipTextLeak(leanTemplatePack, 'lean template full workspace pack')

  await page.getByTestId('pack-type-select').selectOption('site-handover')
  const selectedSite = await selectFirstOption(page, 'site-scope-select')
  const sitePack = await downloadAndUnzip(page, 'Generate ZIP', downloadDir)
  assertZipContains(sitePack, [
    '01_site_overview.md',
    '02_site_assets.md',
    '03_site_services.md',
    '04_site_known_issues.md',
    '05_site_procedures.md',
    '06_site_missing_information.md',
    '07_site_handover.md',
  ], 'site handover pack')
  assertIncludes(readZipText(sitePack, '01_site_overview.md'), 'Scope:', 'site pack scope metadata')
  assertIncludes(readZipText(sitePack, '01_site_overview.md'), selectedSite.label, 'site pack selected site content')
  assertNoZipTextLeak(sitePack, 'site handover pack')

  await page.getByTestId('pack-type-select').selectOption('service-runbook')
  const selectedService = await selectFirstOption(page, 'service-scope-select')
  const servicePack = await downloadAndUnzip(page, 'Generate ZIP', downloadDir)
  assertZipContains(servicePack, [
    '01_service_description.md',
    '02_related_assets.md',
    '03_procedures.md',
    '04_known_issues.md',
    '05_escalation.md',
    '06_missing_information.md',
  ], 'service runbook pack')
  assertIncludes(readZipText(servicePack, '01_service_description.md'), selectedService.label, 'service runbook selected service content')
  assertNoZipTextLeak(servicePack, 'service runbook pack')

  await page.getByTestId('pack-type-select').selectOption('missing-information')
  const missingPack = await downloadAndUnzip(page, 'Generate ZIP', downloadDir)
  assertZipContains(missingPack, [
    '01_missing_information_summary.md',
    '02_assets_missing_info.md',
    '03_services_missing_info.md',
    '04_procedures_missing_info.md',
    '05_recommended_next_actions.md',
  ], 'missing information pack')
  assertIncludes(readZipText(missingPack, '01_missing_information_summary.md'), 'Workspace: ACME Logistics', 'missing pack workspace metadata')
  assertNoZipTextLeak(missingPack, 'missing information pack')

  await clickButton(page, 'Import / Export')
  const workspaceJson = JSON.parse(await downloadTextFromButton(page, 'Download workspace JSON', downloadDir))
  if (workspaceJson?.meta?.scope !== 'workspace') throw new Error(`Expected workspace JSON scope workspace, got ${workspaceJson?.meta?.scope}`)
  assertNoWorkspaceLeak(workspaceJson, 'workspace JSON export')
  if (JSON.stringify(workspaceJson).includes('blobDataUrl')) throw new Error('Workspace JSON export contains blobDataUrl')

  const allJson = JSON.parse(await downloadTextFromButton(page, 'Download all local JSON', downloadDir))
  if (allJson?.meta?.scope !== 'all-workspaces') throw new Error(`Expected all-data JSON scope all-workspaces, got ${allJson?.meta?.scope}`)
  if (!JSON.stringify(allJson).includes('Nova Accountancy')) throw new Error('All-data JSON export should include Nova workspace data')
  if (JSON.stringify(allJson).includes('blobDataUrl')) throw new Error('All-data JSON export contains blobDataUrl')

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Pack Builder')
  const novaPack = await downloadAndUnzip(page, 'Generate ZIP', downloadDir)
  assertZipContains(novaPack, ['01_workspace_overview.md', 'data_export.json'], 'Nova full workspace pack')
  assertIncludes(readZipText(novaPack, '01_workspace_overview.md'), 'Workspace: Nova Accountancy', 'Nova pack workspace metadata')
  if (zipText(novaPack).includes('ACME Logistics') || zipText(novaPack).includes('LP-MAG-02')) {
    throw new Error('Nova pack leaked ACME workspace content')
  }

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Pack Builder', 'Documentation Pack Builder')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    fullWorkspaceZip: fullWorkspace.filename,
    staticSiteZip: staticSite.filename,
    leanTemplateZip: leanTemplatePack.filename,
    siteHandoverZip: sitePack.filename,
    serviceRunbookZip: servicePack.filename,
    missingInformationZip: missingPack.filename,
    novaIsolation: 'passed',
    workspaceJsonMetadataOnly: true,
    allJsonMetadataOnly: true,
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
  if (server) await stopServer(server)
  if (process.env.KEEP_QA_ARTIFACTS !== '1') {
    await rm(qaDir, { recursive: true, force: true })
  }
}

async function selectFirstOption(page, testId) {
  return page.getByTestId(testId).evaluate((select) => {
    if (!(select instanceof HTMLSelectElement)) throw new Error(`${testId} is not a select element`)
    const option = Array.from(select.options).find((item) => !item.disabled && item.value)
    if (!option) throw new Error(`${testId} has no selectable options`)
    select.value = option.value
    select.dispatchEvent(new Event('change', { bubbles: true }))
    return { value: option.value, label: option.textContent?.trim() ?? option.value }
  })
}

async function importLeanPackTemplate(page) {
  await clickButton(page, 'Template Library')
  await page.getByTestId('import-templates-open').click()
  await page.getByTestId('template-import-text').fill(JSON.stringify(leanPackTemplatePayload))
  await page.getByTestId('submit-template-import').click()
  await page.getByTestId('app-confirm-apply').click()
  await page.getByTestId('app-confirm-apply').waitFor({ state: 'detached', timeout: 10_000 })
}

async function downloadAndUnzip(page, buttonName, downloadDir) {
  const download = await downloadFromButton(page, buttonName, downloadDir)
  const zipBuffer = new Uint8Array(await readFile(download.path))
  return {
    ...download,
    entries: unzipSync(zipBuffer),
  }
}

async function downloadTextFromButton(page, buttonName, downloadDir) {
  const download = await downloadFromButton(page, buttonName, downloadDir)
  return readFile(download.path, 'utf8')
}

async function downloadFromButton(page, buttonName, downloadDir) {
  const downloadPromise = page.waitForEvent('download', { timeout: 15_000 })
  await page.getByRole('button', { name: buttonName, exact: true }).first().click()
  const download = await downloadPromise
  const filename = download.suggestedFilename()
  const path = join(downloadDir, `${Date.now()}-${filename}`)
  await download.saveAs(path)
  return { filename, path }
}

function assertZipContains(zip, expectedFileNames, label) {
  const names = Object.keys(zip.entries)
  for (const expected of expectedFileNames) {
    if (!names.some((name) => name.endsWith(`/${expected}`) || name === expected)) {
      throw new Error(`${label} is missing ${expected}; entries: ${names.join(', ')}`)
    }
  }
}

function assertZipMissing(zip, expectedMissingFileNames, label) {
  const names = Object.keys(zip.entries)
  for (const expected of expectedMissingFileNames) {
    if (names.some((name) => name.endsWith(`/${expected}`) || name === expected)) {
      throw new Error(`${label} should not include ${expected}; entries: ${names.join(', ')}`)
    }
  }
}

function readZipText(zip, fileName) {
  const entryName = Object.keys(zip.entries).find((name) => name.endsWith(`/${fileName}`) || name === fileName)
  if (!entryName) throw new Error(`ZIP entry not found: ${fileName}`)
  return strFromU8(zip.entries[entryName])
}

function zipText(zip) {
  return Object.entries(zip.entries)
    .filter(([name]) => /\.(md|json|html|txt)$/i.test(name))
    .map(([, bytes]) => strFromU8(bytes))
    .join('\n')
}

function assertIncludes(text, expected, label) {
  if (!text.includes(expected)) throw new Error(`${label} does not include ${expected}`)
}

function assertNoWorkspaceLeak(value, label) {
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  if (text.includes('Nova Accountancy') || text.includes('ws-nova')) {
    throw new Error(`${label} leaked Nova workspace data`)
  }
}

function assertNoZipTextLeak(zip, label) {
  assertNoWorkspaceLeak(zipText(zip), label)
}

function spawnCommand(command, args, options) {
  if (process.platform === 'win32') {
    return spawn('cmd.exe', ['/c', command, ...args], options)
  }
  return spawn(command, args, options)
}

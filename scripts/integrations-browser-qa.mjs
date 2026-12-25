import { awaitDownload, clickButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { assertNoConsoleErrors, createBrowserQaSession, openMobileNavigationItem, openPrimaryWorkspace, openSeededInfraBinder, switchWorkspace } from './browserQaScenarios.mjs'
import { unzipSync, strFromU8 } from 'fflate'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)
  await openPrimaryWorkspace(page, null)
  await clickButton(page, 'Import / Export')

  const templateDownload = await awaitDownload(page, () => page.getByTestId('download-csv-template-pack').click())
  const templatePath = await templateDownload.path()
  if (!templatePath) throw new Error('Template CSV pack download path unavailable.')
  const templateZip = unzipSync(await readDownload(templatePath))
  assertZipText(templateZip, 'assets_template.csv', 'Example laptop')
  assertZipText(templateZip, 'README.md', 'no customer data')
  if (Object.values(templateZip).some((content) => strFromU8(content).includes('LP-MAG-02'))) throw new Error('Template pack contains customer data.')

  const workspaceDownload = await awaitDownload(page, () => page.getByTestId('download-workspace-csv-pack').click())
  const workspacePath = await workspaceDownload.path()
  if (!workspacePath) throw new Error('Workspace CSV pack download path unavailable.')
  const workspaceZip = unzipSync(await readDownload(workspacePath))
  assertZipText(workspaceZip, 'assets.csv', 'LP-MAG-02')
  assertZipText(workspaceZip, 'README.md', 'Included: current workspace data only')
  if (Object.values(workspaceZip).some((content) => strFromU8(content).includes('Nova Accountancy'))) throw new Error('Workspace CSV pack leaked Nova data.')

  await page.getByTestId('csv-import-type').selectOption('assets')
  await page.getByTestId('csv-import-textarea').fill([
    'name,assetType,assetTag,serialNumber,ipAddress,notes',
    'QA CSV Import Scanner,scanner,QA-CSV-SCAN-01,SN-QA-CSV-01,192.168.40.91,Imported by integration QA',
    'QA CSV Duplicate Printer,printer,AST-ACME-1082,SN-QA-DUP,192.168.40.92,Duplicate should skip',
  ].join('\n'))
  await expectVisibleText(page, 'Preview: 1 importable, 1 skipped, 0 errors')
  await page.getByTestId('csv-import-apply').click()
  await expectVisibleText(page, 'CSV Assets import complete from Generic CSV: 1 imported, 1 skipped, 0 errors')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA CSV Import Scanner')
  await expectVisibleText(page, 'QA CSV Import Scanner')
  await clickButton(page, 'Import / Export')
  const importedWorkspaceDownload = await awaitDownload(page, () => page.getByTestId('download-workspace-csv-pack').click())
  const importedWorkspacePath = await importedWorkspaceDownload.path()
  if (!importedWorkspacePath) throw new Error('Imported workspace CSV pack download path unavailable.')
  const importedWorkspaceZip = unzipSync(await readDownload(importedWorkspacePath))
  assertZipText(importedWorkspaceZip, 'assets.csv', 'QA CSV Import Scanner')

  await page.getByTestId('csv-import-type').selectOption('assets')
  await page.getByTestId('csv-import-textarea').fill([
    'Device Label,Kind,Inventory Code,Serial ID,IPv4,Support Memo',
    'QA Mapped Import Scanner,scanner,MAP-QA-01,MAP-SN-QA-01,192.168.40.93,Imported through mapping editor',
  ].join('\n'))
  await page.getByTestId('csv-mapping-editor').waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('csv-mapping-suggest').click()
  await expectVisibleText(page, 'Mapping suggestions applied')
  await expectVisibleText(page, 'Preview: 1 importable, 0 skipped, 0 errors')
  await page.getByTestId('csv-import-apply').click()
  await expectVisibleText(page, 'CSV Assets import complete from Generic CSV: 1 imported, 0 skipped, 0 errors')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA Mapped Import Scanner')
  await expectVisibleText(page, 'QA Mapped Import Scanner')
  await clickButton(page, 'Import / Export')
  await page.getByTestId('csv-import-type').selectOption('locations')
  await page.getByTestId('csv-import-textarea').fill([
    'name,site,type,floor,room,notes',
    'QA CSV Attic,Headquarters Geel,Storage,3,3.01,Imported by integration QA',
    'QA CSV Lost Room,Atlantis,Storage,,,Has no known site',
  ].join('\n'))
  await expectVisibleText(page, 'Preview: 1 importable, 0 skipped, 1 errors')
  await expectVisibleText(page, 'Site "Atlantis" is not documented in this workspace; a location needs one documented site.')
  await page.getByTestId('csv-import-apply').click()
  await expectVisibleText(page, 'CSV Locations import complete from Generic CSV: 1 imported, 0 skipped, 1 errors')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA CSV Attic')
  await expectVisibleText(page, 'QA CSV Attic')
  await clickButton(page, 'Import / Export')

  await page.getByTestId('csv-import-profile').selectOption('snipe_it_assets')
  await page.getByTestId('csv-import-textarea').fill([
    'Asset Name,Asset Tag,Serial,Manufacturer,Model,Status,Location,Notes',
    'QA Snipe Import Laptop,SNIPE-QA-01,SNIPE-QA-SN-01,Dell,Latitude 5450,Ready to Deploy,Warehouse Zone B,Imported from Snipe-IT profile',
  ].join('\n'))
  await expectVisibleText(page, 'Preview: 1 importable, 0 skipped, 0 errors')
  await page.getByTestId('csv-import-apply').click()
  await expectVisibleText(page, 'CSV Assets import complete from Snipe-IT assets CSV: 1 imported, 0 skipped, 0 errors')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA Snipe Import Laptop')
  await expectVisibleText(page, 'QA Snipe Import Laptop')
  await clickButton(page, 'Import / Export')

  await page.getByTestId('csv-import-profile').selectOption('unraid_containers')
  await page.getByTestId('csv-import-textarea').fill([
    'Name,Image,Status,Ports,Stack,Description',
    'qa-roadmap-container,ghcr.io/example/roadmap:latest,running,1216:80,infra,Imported Unraid reference',
  ].join('\n'))
  await expectVisibleText(page, 'Preview: 1 importable, 0 skipped, 0 errors')
  await page.getByTestId('csv-import-apply').click()
  await expectVisibleText(page, 'CSV Services import complete from Unraid containers CSV: 1 imported, 0 skipped, 0 errors')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('qa-roadmap-container')
  await expectVisibleText(page, 'qa-roadmap-container')
  await clickButton(page, 'Import / Export')

  await page.getByTestId('csv-import-profile').selectOption('uptime_kuma_monitors')
  await page.getByTestId('csv-import-textarea').fill(JSON.stringify({
    monitors: [
      {
        name: 'qa-json-monitor',
        type: 'http',
        url: 'https://status.example.invalid',
        status: 'up',
        interval: 60,
      },
    ],
  }))
  await expectVisibleText(page, 'Preview: 1 importable, 0 skipped, 0 errors')
  await page.getByTestId('csv-import-apply').click()
  await expectVisibleText(page, 'CSV Services import complete from Uptime Kuma monitors CSV: 1 imported, 0 skipped, 0 errors')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('qa-json-monitor')
  await expectVisibleText(page, 'qa-json-monitor')
  await clickButton(page, 'Import / Export')

  await switchWorkspace(page, 'ws-nova')
  await clickButton(page, 'Import / Export')
  const novaDownload = await awaitDownload(page, () => page.getByTestId('download-workspace-csv-pack').click())
  const novaPath = await novaDownload.path()
  if (!novaPath) throw new Error('Nova CSV pack download path unavailable.')
  const novaZip = unzipSync(await readDownload(novaPath))
  if (Object.values(novaZip).some((content) => strFromU8(content).includes('LP-MAG-02'))) throw new Error('Nova CSV pack leaked ACME data.')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Import / Export', 'Import / Export')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    templatePack: 'passed',
    workspaceCsvPack: 'passed',
    csvImportPreviewApply: 'passed',
    customMappingImport: 'passed',
    sourceProfiles: 'passed',
    infrastructureReferenceProfiles: 'passed',
    jsonReferenceImport: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

async function readDownload(path) {
  const { readFile } = await import('node:fs/promises')
  return readFile(path)
}

function assertZipText(zip, filename, expected) {
  const file = zip[filename]
  if (!file) throw new Error(`ZIP missing ${filename}`)
  const content = strFromU8(file)
  if (!content.includes(expected)) throw new Error(`${filename} missing expected content: ${expected}`)
}

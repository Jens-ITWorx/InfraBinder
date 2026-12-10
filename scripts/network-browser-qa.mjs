import { clickButton, downloadFromButton, expectAnyVisibleText, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openMobileNavigationItem } from './browserQaScenarios.mjs'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-network-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await clickButton(page, 'Network')
  await expectVisibleText(page, 'VLAN 40')
  await expectVisibleText(page, '192.168.40.0/24')
  await clickButton(page, 'Switch Port Matrix')
  await expectVisibleText(page, 'Switch Port Matrix')
  await expectVisibleText(page, 'SW-MAG-01')
  await expectVisibleText(page, 'Port')
  const csvDownload = await downloadFromButton(page, 'Export CSV', downloadDir)
  const csv = await readFile(csvDownload.path, 'utf8')
  if (!csv.includes('Switch,Port,Status,VLAN,Patch panel,Location,Asset,Review,Missing info,Notes')) {
    throw new Error('Switch port CSV is missing the expected header')
  }
  if (!csv.includes('SW-MAG-01,24,active')) {
    throw new Error('Switch port CSV is missing SW-MAG-01 port 24')
  }
  if (!csv.includes('Warehouse Patch Panel PP-WH-01')) {
    throw new Error('Switch port CSV is missing patch panel context')
  }
  await clickButton(page, 'Patch Panels')
  await expectVisibleText(page, 'Patch Panel Mapping')
  await expectVisibleText(page, 'Warehouse Patch Panel PP-WH-01')
  await expectVisibleText(page, 'PP-24')
  await expectVisibleText(page, 'AP-MAG-02')
  await clickButton(page, 'Racks')
  await expectVisibleText(page, 'Rack Layout')
  await expectVisibleText(page, 'Rack WH-01')
  await expectVisibleText(page, 'U24')
  await expectVisibleText(page, 'SW-MAG-01')
  await page.locator('main').getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByTestId('network-csv-import-type').selectOption('vlans')
  await page.getByTestId('network-csv-textarea').fill([
    'name,vlanId,description,notes',
    'QA CSV Cameras VLAN,64,CSV imported camera network,Imported by network browser QA',
    'QA CSV Duplicate VLAN,40,Duplicate warning row,Existing VLAN warning',
    ',65,Invalid row,Missing name should be skipped',
  ].join('\n'))
  await expectVisibleText(page, '2 importable rows')
  await expectVisibleText(page, '1 skipped rows')
  await expectVisibleText(page, 'This VLAN ID is already documented in this workspace.')
  await page.getByTestId('network-csv-import-apply').click()
  await expectVisibleText(page, '2 imported, 1 skipped, 1 warnings')
  await expectVisibleText(page, 'QA CSV Cameras VLAN')

  await clickButton(page, 'Add network object')
  await page.getByLabel('Name', { exact: true }).fill('QA Warehouse Scanner VLAN')
  await page.getByLabel('Network type').selectOption('vlan')
  await page.getByLabel('VLAN ID').fill('40')
  await page.locator('form').getByLabel('Description').fill('QA duplicate warning check for warehouse scanner traffic.')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'This VLAN ID is already documented in this workspace.')
  await clickButton(page, 'Save')
  await waitForEditorClosed(page)
  await expectVisibleText(page, 'QA Warehouse Scanner VLAN')

  const qaRow = page.getByRole('button').filter({ hasText: 'QA Warehouse Scanner VLAN' }).first()
  await qaRow.click()
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click()
  await page.locator('form').getByLabel('Description').fill('QA edited VLAN description for browser validation.')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'This VLAN ID is already documented in this workspace.')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'QA edited VLAN description')

  await clickButton(page, 'IP Registry')
  await clickButton(page, 'Add IP record')
  await page.getByLabel('IP address', { exact: true }).fill('192.168.40.88')
  await page.getByLabel('Status').selectOption('reserved')
  await page.getByLabel(/^Subnet/).selectOption('net-acme-subnet40')
  await page.getByLabel(/^Linked asset/).selectOption('ast-acme-lpmag02')
  await page.locator('form').getByLabel('Notes').fill('QA reserved IP for label printer replacement.')
  await clickButton(page, 'Save')
  await expectVisibleText(page, '192.168.40.88')
  await page.getByRole('button').filter({ hasText: '192.168.40.88' }).first().click()
  const ipDetail = page.locator('article').filter({ hasText: '192.168.40.88' }).filter({ hasText: 'IP registry record - reserved' }).first()
  await ipDetail.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.locator('form').getByLabel('Notes').fill('QA edited reserved IP note for browser validation.')
  await clickButton(page, 'Save')
  await expectAnyVisibleText(page, ['IP address record saved locally', 'QA edited reserved IP note'])
  await expectVisibleText(page, 'QA edited reserved IP note')

  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('192.168.40.88')
  await expectVisibleText(page, 'Network')
  await expectVisibleText(page, 'IP registry - reserved')

  await clickButton(page, 'Document Generator')
  await page.getByLabel('Scope').selectOption('network')
  await page.getByLabel('Document type').selectOption('network overview')
  await page.locator('article').filter({ hasText: 'Network Overview' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'QA CSV Cameras VLAN' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'QA Warehouse Scanner VLAN' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: '192.168.40.88' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'Patch Panel Mapping' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'Rack Layout' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'Rack WH-01' }).first().waitFor({ state: 'visible', timeout: 10_000 })

  await clickButton(page, 'Pack Builder')
  for (const expected of ['15_network_overview.md', '16_vlans_subnets.md', '17_switches_ports.md', '18_wifi_access_points.md', '19_firewalls_internet.md', '20_ip_registry.md', '21_subnet_vlan_usage.md']) {
    await expectVisibleText(page, expected)
  }
  const zipDownload = await downloadFromButton(page, 'Generate ZIP', downloadDir)
  const zip = unzipSync(new Uint8Array(await readFile(zipDownload.path)))
  const names = Object.keys(zip)
  for (const expected of ['15_network_overview.md', '16_vlans_subnets.md', '17_switches_ports.md', '18_wifi_access_points.md', '19_firewalls_internet.md', '20_ip_registry.md', '21_subnet_vlan_usage.md']) {
    const match = names.find((name) => name.endsWith(`/${expected}`))
    if (!match) throw new Error(`ZIP is missing ${expected}`)
    if (expected === '16_vlans_subnets.md' && !strFromU8(zip[match]).includes('QA Warehouse Scanner VLAN')) {
      throw new Error('VLAN/subnet markdown is missing QA network object')
    }
    if (expected === '16_vlans_subnets.md' && !strFromU8(zip[match]).includes('QA CSV Cameras VLAN')) {
      throw new Error('VLAN/subnet markdown is missing CSV imported network object')
    }
    if (expected === '17_switches_ports.md' && !strFromU8(zip[match]).includes('Patch Panel Mapping')) {
      throw new Error('Switches/ports markdown is missing patch panel mapping')
    }
    if (expected === '17_switches_ports.md' && !strFromU8(zip[match]).includes('PP-WH-01')) {
      throw new Error('Switches/ports markdown is missing patch panel records')
    }
    if (expected === '17_switches_ports.md' && !strFromU8(zip[match]).includes('Rack Layout')) {
      throw new Error('Switches/ports markdown is missing rack layout')
    }
    if (expected === '17_switches_ports.md' && !strFromU8(zip[match]).includes('Rack WH-01')) {
      throw new Error('Switches/ports markdown is missing rack records')
    }
    if (expected === '20_ip_registry.md' && !strFromU8(zip[match]).includes('192.168.40.88')) {
      throw new Error('IP registry markdown is missing QA IP address record')
    }
    if (expected === '21_subnet_vlan_usage.md' && !strFromU8(zip[match]).includes('Subnet and VLAN Usage')) {
      throw new Error('Subnet/VLAN usage markdown is missing its report heading')
    }
  }

  await clickButton(page, 'Import / Export')
  const jsonDownload = await downloadFromButton(page, 'Download workspace JSON', downloadDir)
  const json = JSON.parse(await readFile(jsonDownload.path, 'utf8'))
  if (!json.data.networkObjects.some((item) => item.name === 'QA Warehouse Scanner VLAN')) {
    throw new Error('Workspace JSON is missing QA network object')
  }
  if (!json.data.networkObjects.some((item) => item.name === 'QA CSV Cameras VLAN')) {
    throw new Error('Workspace JSON is missing CSV imported network object')
  }
  if (json.data.networkObjects.some((item) => item.workspaceId !== 'ws-acme')) {
    throw new Error('Workspace JSON contains cross-workspace network objects')
  }
  if (!json.data.ipAddressRecords.some((item) => item.ipAddress === '192.168.40.88')) {
    throw new Error('Workspace JSON is missing QA IP address record')
  }
  if (json.data.ipAddressRecords.some((item) => item.workspaceId !== 'ws-acme')) {
    throw new Error('Workspace JSON contains cross-workspace IP address records')
  }
  if (!json.data.racks.some((item) => item.name === 'Rack WH-01')) {
    throw new Error('Workspace JSON is missing rack records')
  }
  if (!json.data.rackUnits.some((item) => item.rackId === 'rack-acme-wh01' && item.unit === 24)) {
    throw new Error('Workspace JSON is missing rack unit records')
  }
  if (json.data.racks.some((item) => item.workspaceId !== 'ws-acme') || json.data.rackUnits.some((item) => item.workspaceId !== 'ws-acme')) {
    throw new Error('Workspace JSON contains cross-workspace rack data')
  }

  await clickButton(page, 'Network')
  await clickButton(page, 'IP Registry')
  await page.getByRole('button').filter({ hasText: '192.168.40.88' }).first().click()
  await clickButton(page, 'Archive')
  await page.getByRole('button', { name: 'Archive network object', exact: true }).first().click()
  await page.getByText('192.168.40.88', { exact: false }).waitFor({ state: 'hidden', timeout: 10_000 })

  await clickButton(page, 'VLANs & Subnets')
  await page.getByRole('button').filter({ hasText: 'QA Warehouse Scanner VLAN' }).first().click()
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click()
  await page.getByLabel('Name', { exact: true }).fill('QA Warehouse Scanner VLAN Edited')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'This VLAN ID is already documented in this workspace.')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'QA Warehouse Scanner VLAN Edited')
  await clickButton(page, 'Archive')
  await page.getByRole('button', { name: 'Archive network object', exact: true }).first().click()
  await page.getByText('QA Warehouse Scanner VLAN Edited', { exact: false }).waitFor({ state: 'hidden', timeout: 10_000 })

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA Warehouse Scanner VLAN')
  await expectVisibleText(page, 'No Nova Accountancy results')
  if ((await page.locator('article').filter({ hasText: 'QA Warehouse Scanner VLAN' }).count()) > 0) throw new Error('Nova workspace shows ACME network data')
  await page.getByPlaceholder('Search active workspace...').fill('QA CSV Cameras VLAN')
  await expectVisibleText(page, 'No Nova Accountancy results')
  if ((await page.locator('article').filter({ hasText: 'QA CSV Cameras VLAN' }).count()) > 0) throw new Error('Nova workspace shows ACME CSV import data')
  await page.getByPlaceholder('Search active workspace...').fill('Rack WH-01')
  await expectVisibleText(page, 'No Nova Accountancy results')
  if ((await page.locator('article').filter({ hasText: 'Rack WH-01' }).count()) > 0) throw new Error('Nova workspace shows ACME rack data')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.locator('header select').selectOption('ws-acme')
  await page.setViewportSize({ width: 390, height: 844 })
  await openMobileNavigationItem(page, 'Network', 'Network')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    zipFile: zipDownload.filename,
    switchPortCsv: csvDownload.filename,
    workspaceJson: jsonDownload.filename,
    networkCreateEditArchive: 'passed',
    networkCsvImport: 'passed',
    switchPortMatrix: 'passed',
    patchPanelMapping: 'passed',
    rackLayout: 'passed',
    networkSearch: 'passed',
    networkDocumentGenerator: 'passed',
    ipRegistryCreateEditArchive: 'passed',
    packFiles: ['15_network_overview.md', '16_vlans_subnets.md', '17_switches_ports.md', '18_wifi_access_points.md', '19_firewalls_internet.md', '20_ip_registry.md', '21_subnet_vlan_usage.md'],
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
  if (process.env.KEEP_QA_ARTIFACTS !== '1') {
    await rm(qaDir, { recursive: true, force: true })
  }
}

async function waitForEditorClosed(page) {
  await page.getByTestId('entity-editor-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
}

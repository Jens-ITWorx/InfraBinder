import { clickButton, downloadFromButton, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openPrimaryWorkspace } from './browserQaScenarios.mjs'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-forms-matrix-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)
  await openPrimaryWorkspace(page, null)

  await createCoreDocumentationForms(page)
  await createCommercialForms(page)
  await createNetworkForms(page)

  await clickButton(page, 'Import / Export')
  const jsonDownload = await downloadFromButton(page, 'Download workspace JSON', downloadDir)
  const json = JSON.parse(await readFile(jsonDownload.path, 'utf8'))
  verifyExportedFields(json.data)

  const desktopOverflow = await hasHorizontalOverflow(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await clickButton(page, 'More')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    workspaceJson: jsonDownload.filename,
    formFamilies: [
      'site',
      'location',
      'asset',
      'user',
      'service',
      'procedure',
      'known issue',
      'vendor',
      'license',
      'contract',
      'network object',
      'IP record',
      'rack',
      'rack unit',
    ],
    persistenceChecks: 'workspace JSON field assertions passed',
    relationChecks: 'workspace-scoped relation fields persisted',
    workspaceScopedExport: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
  if (process.env.KEEP_QA_ARTIFACTS !== '1') {
    await rm(qaDir, { recursive: true, force: true })
  }
}

async function createCoreDocumentationForms(page) {
  await clickButton(page, 'Sites & Locations')
  await clickButton(page, 'Add site')
  await page.getByRole('dialog', { name: 'Create site' }).waitFor({ state: 'visible', timeout: 10_000 })
  await fillByLabel(page, 'Name', 'QA Matrix Site')
  await fillByLabel(page, 'Type', 'Warehouse')
  await fillByLabel(page, 'Address', 'QA Matrix Street 12')
  await fillByLabel(page, 'Primary contact', 'QA Facilities Desk')
  await fillByLabel(page, 'Notes', 'QA site notes persisted by forms matrix.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Add location')
  await page.getByRole('dialog', { name: 'Create location' }).waitFor({ state: 'visible', timeout: 10_000 })
  await fillByLabel(page, 'Name', 'QA Matrix Location')
  await selectByOptionText(page, 'Site', 'QA Matrix Site')
  await fillByLabel(page, 'Type', 'Comms room')
  await fillByLabel(page, 'Floor', '2')
  await fillByLabel(page, 'Room', 'QA-204')
  await fillByLabel(page, 'Notes', 'QA location notes persisted by forms matrix.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Services')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create service' }).waitFor({ state: 'visible', timeout: 10_000 })
  await fillByLabel(page, 'Name', 'QA Matrix Service')
  await selectByValue(page, 'Criticality', 'high')
  await page.getByRole('textbox', { name: 'Owner', exact: true }).fill('QA Service Owner')
  await fillByLabel(page, 'Purpose', 'Validates service form persistence.')
  await addListItem(page, 'Dependencies', 'QA Matrix Dependency')
  await fillByLabel(page, 'Escalation', 'Escalate to QA service owner.')
  await fillByLabel(page, 'Escalation owner', 'QA Escalation Owner')
  await fillByLabel(page, 'Escalation email', 'qa.service@example.invalid')
  await fillByLabel(page, 'Escalation phone', '+32 14 00 03 00')
  await fillByLabel(page, 'Escalation hours', 'Business hours')
  await fillByLabel(page, 'Notes', 'QA service notes persisted by forms matrix.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Procedures')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create procedure' }).waitFor({ state: 'visible', timeout: 10_000 })
  await fillByLabel(page, 'Title', 'QA Matrix Procedure')
  await fillByLabel(page, 'Category', 'QA')
  await fillByLabel(page, 'Purpose', 'Validates procedure field persistence.')
  await fillByLabel(page, 'When to use', 'When validating the production form matrix.')
  await addListItem(page, 'Requirements', 'QA prerequisite documented')
  await page.getByTestId('add-procedure-step').click()
  await page.getByTestId('procedure-step-type').first().selectOption('verification')
  await page.getByTestId('procedure-step-text').first().fill('Confirm fields persist after saving.')
  await page.getByTestId('procedure-step-notes').first().fill('Structured step notes persisted.')
  await fillByLabel(page, 'Verification', 'Saved procedure appears in export.')
  await fillByLabel(page, 'Escalation', 'No escalation required.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Users')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create user' }).waitFor({ state: 'visible', timeout: 10_000 })
  await fillByLabel(page, 'Display name', 'QA Matrix User')
  await fillByLabel(page, 'Username', 'qa.matrix.user')
  await fillByLabel(page, 'Department', 'QA Operations')
  await fillByLabel(page, 'Role', 'Support tester')
  await fillByLabel(page, 'Email', 'qa.matrix.user@example.invalid')
  await selectByOptionText(page, 'Site', 'QA Matrix Site')
  await selectByOptionText(page, 'Location', 'QA Matrix Location')
  await addRelation(page, 'Linked services', 'QA Matrix Service')
  await fillByLabel(page, 'Access notes', 'Reference-only access note.')
  await fillByLabel(page, 'Support notes', 'QA user support notes persisted.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Assets')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create asset' }).waitFor({ state: 'visible', timeout: 10_000 })
  await fillByLabel(page, 'Name', 'QA Matrix Asset')
  await fillByLabel(page, 'Asset type', 'Label printer')
  await fillByLabel(page, 'Brand', 'Zebra')
  await fillByLabel(page, 'Model', 'ZD421')
  await fillByLabel(page, 'Serial number', 'QA-SERIAL-214')
  await fillByLabel(page, 'Asset tag', 'QA-ASSET-214')
  await selectByValue(page, 'Status', 'maintenance')
  await selectByOptionText(page, 'Site', 'QA Matrix Site')
  await selectByOptionText(page, 'Location', 'QA Matrix Location')
  await selectByOptionText(page, 'Assigned user', 'QA Matrix User')
  await fillByLabel(page, 'IP address', '192.168.40.214')
  await fillByLabel(page, 'MAC address', 'AA:BB:CC:DD:EE:14')
  await fillByLabel(page, 'Notes', 'QA asset notes persisted.')
  await addRelation(page, 'Linked services', 'QA Matrix Service')
  await addRelation(page, 'Linked procedures', 'QA Matrix Procedure')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Known Issues')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create known issue' }).waitFor({ state: 'visible', timeout: 10_000 })
  await fillByLabel(page, 'Title', 'QA Matrix Known Issue')
  await selectByValue(page, 'Status', 'workaround_available')
  await fillByLabel(page, 'Last observed', '2026-07-01')
  await addRelation(page, 'Linked objects', 'QA Matrix Asset')
  await addRelation(page, 'Related procedures', 'QA Matrix Procedure')
  await fillByLabel(page, 'Symptoms', 'QA symptoms persisted.')
  await fillByLabel(page, 'Impact', 'QA impact persisted.')
  await fillByLabel(page, 'Workaround', 'QA workaround persisted.')
  await fillByLabel(page, 'Permanent fix', 'QA permanent fix persisted.')
  await saveFormAndWaitClosed(page)
}

async function createCommercialForms(page) {
  await clickButton(page, 'Vendors & Renewals')
  await clickButton(page, 'Vendor')
  await fillByLabel(page, 'Name', 'QA Matrix Vendor')
  await selectByValue(page, 'Vendor type', 'support_partner')
  await fillByLabel(page, 'Website', 'https://qa-matrix-vendor.example')
  await fillByLabel(page, 'Support URL', 'https://qa-matrix-vendor.example/support')
  await fillByLabel(page, 'Support email', 'support@qa-matrix-vendor.example')
  await fillByLabel(page, 'Support phone', '+32 14 00 04 00')
  await fillByLabel(page, 'Support contact name', 'QA Matrix Vendor Desk')
  await fillByLabel(page, 'Support contact role', 'Support desk')
  await fillByLabel(page, 'Support hours', 'Business hours')
  await fillByLabel(page, 'Account reference', 'QA-MATRIX-ACCOUNT')
  await fillByLabel(page, 'Credential location reference', 'Reference to secure external repository only.')
  await fillByLabel(page, 'Cost estimate', '2140')
  await fillByLabel(page, 'Currency', 'EUR')
  await fillByLabel(page, 'Billing cycle', 'annual')
  await fillByLabel(page, 'Cost center', 'QA Commercial')
  await fillByLabel(page, 'Budget owner', 'QA Budget Owner')
  await fillByLabel(page, 'Escalation path', 'Escalate through QA vendor desk.')
  await fillByLabel(page, 'Notes', 'QA vendor notes persisted.')
  await addRelation(page, 'Linked assets', 'QA Matrix Asset')
  await addRelation(page, 'Linked services', 'QA Matrix Service')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'License')
  await fillByLabel(page, 'Name', 'QA Matrix License')
  await selectByOptionText(page, 'Vendor', 'QA Matrix Vendor')
  await selectByValue(page, 'License type', 'subscription')
  await fillByLabel(page, 'Product name', 'QA Matrix Portal')
  await fillByLabel(page, 'Seat count', '7')
  await fillByLabel(page, 'Renewal date', '2026-08-15')
  await fillByLabel(page, 'Expiry date', '2026-09-15')
  await fillByLabel(page, 'Portal URL', 'https://qa-matrix-vendor.example/portal')
  await fillByLabel(page, 'License location reference', 'External license record reference.')
  await fillByLabel(page, 'Cost estimate', '214.5')
  await fillByLabel(page, 'Currency', 'EUR')
  await fillByLabel(page, 'Billing cycle', 'monthly')
  await fillByLabel(page, 'Cost center', 'QA Licenses')
  await fillByLabel(page, 'Budget owner', 'QA License Owner')
  await addRelation(page, 'Assigned users', 'QA Matrix User')
  await addRelation(page, 'Linked assets', 'QA Matrix Asset')
  await addRelation(page, 'Linked services', 'QA Matrix Service')
  await fillByLabel(page, 'Cost notes', 'QA cost notes persisted.')
  await fillByLabel(page, 'Notes', 'QA license notes persisted.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Contract')
  await fillByLabel(page, 'Name', 'QA Matrix Contract')
  await selectByOptionText(page, 'Vendor', 'QA Matrix Vendor')
  await selectByValue(page, 'Contract type', 'support')
  await fillByLabel(page, 'Support level', 'Priority support')
  await fillByLabel(page, 'Escalation contact name', 'QA Contract Desk')
  await fillByLabel(page, 'Escalation contact email', 'contract@qa-matrix-vendor.example')
  await fillByLabel(page, 'Escalation contact phone', '+32 14 00 05 00')
  await fillByLabel(page, 'Escalation window', 'Priority outages')
  await fillByLabel(page, 'Start date', '2026-01-01')
  await fillByLabel(page, 'End date', '2026-12-31')
  await fillByLabel(page, 'Renewal date', '2026-10-01')
  await fillByLabel(page, 'Cost estimate', '4210')
  await fillByLabel(page, 'Currency', 'EUR')
  await fillByLabel(page, 'Billing cycle', 'annual')
  await fillByLabel(page, 'Cost center', 'QA Contracts')
  await fillByLabel(page, 'Budget owner', 'QA Contract Owner')
  await addRelation(page, 'Linked assets', 'QA Matrix Asset')
  await addRelation(page, 'Linked services', 'QA Matrix Service')
  await fillByLabel(page, 'SLA notes', 'QA SLA notes persisted.')
  await fillByLabel(page, 'Contact notes', 'QA contact notes persisted.')
  await fillByLabel(page, 'Escalation instructions', 'QA escalation instructions persisted.')
  await fillByLabel(page, 'Notes', 'QA contract notes persisted.')
  await saveFormAndWaitClosed(page)
}

async function createNetworkForms(page) {
  await clickButton(page, 'Network')
  await clickButton(page, 'Add network object')
  await fillByLabel(page, 'Name', 'QA Matrix Network')
  await selectByValue(page, 'Network type', 'subnet')
  await selectByValue(page, 'Status', 'planned')
  await selectByOptionText(page, 'Site', 'QA Matrix Site')
  await selectByOptionText(page, 'Location', 'QA Matrix Location')
  await fillByLabel(page, 'VLAN ID', '214')
  await fillByLabel(page, 'CIDR', '10.214.0.0/24')
  await fillByLabel(page, 'Gateway', '10.214.0.1')
  await selectByValue(page, 'DHCP enabled', 'true')
  await fillByLabel(page, 'DNS name', 'qa-matrix-net.local')
  await fillByLabel(page, 'IP address', '10.214.0.10')
  await fillByLabel(page, 'MAC address', 'AA:BB:CC:DD:EE:15')
  await fillByLabel(page, 'Port label', 'Gi1/0/14')
  await fillByLabel(page, 'Description', 'QA network object description persisted.')
  await addRelation(page, 'Linked assets', 'QA Matrix Asset')
  await addRelation(page, 'Linked services', 'QA Matrix Service')
  await addRelation(page, 'Linked locations', 'QA Matrix Location')
  await addRelation(page, 'Linked vendors', 'QA Matrix Vendor')
  await addRelation(page, 'Linked contracts', 'QA Matrix Contract')
  await addRelation(page, 'Linked known issues', 'QA Matrix Known Issue')
  await fillByLabel(page, 'Notes', 'QA network object notes persisted.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'IP Registry')
  await clickButton(page, 'Add IP record')
  await fillByLabel(page, 'IP address', '10.214.0.25')
  await selectByValue(page, 'Status', 'reserved')
  await selectByOptionText(page, 'Subnet', 'QA Matrix Network')
  await selectByOptionText(page, 'Linked asset', 'QA Matrix Asset')
  await selectByOptionText(page, 'Linked network object', 'QA Matrix Network')
  await addRelation(page, 'Linked services', 'QA Matrix Service')
  await fillByLabel(page, 'Notes', 'QA IP record notes persisted.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Racks')
  await clickButton(page, 'Add rack')
  await fillByLabel(page, 'Name', 'QA Matrix Rack Full')
  await fillByLabel(page, 'Height (U)', '18')
  await selectByOptionText(page, 'Site', 'QA Matrix Site')
  await selectByOptionText(page, 'Location', 'QA Matrix Location')
  await fillByLabel(page, 'Notes', 'QA rack notes persisted.')
  await saveFormAndWaitClosed(page)

  await page.getByRole('button').filter({ hasText: 'QA Matrix Rack Full' }).first().click()
  await clickButton(page, 'Add unit')
  await selectByOptionText(page, 'Rack', 'QA Matrix Rack Full (18U)')
  await fillByLabel(page, 'Unit', '4')
  await selectByOptionText(page, 'Linked asset', 'QA Matrix Asset')
  await fillByLabel(page, 'Label', 'QA Matrix Rack Unit')
  await fillByLabel(page, 'Notes', 'QA rack unit notes persisted.')
  await saveFormAndWaitClosed(page)
}

function verifyExportedFields(data) {
  const site = findBy(data.sites, 'name', 'QA Matrix Site')
  assertFields(site, {
    type: 'Warehouse',
    address: 'QA Matrix Street 12',
    primaryContact: 'QA Facilities Desk',
    notes: 'QA site notes persisted by forms matrix.',
  }, 'site')

  const location = findBy(data.locations, 'name', 'QA Matrix Location')
  assertFields(location, {
    siteId: site.id,
    type: 'Comms room',
    floor: '2',
    room: 'QA-204',
    notes: 'QA location notes persisted by forms matrix.',
  }, 'location')

  const service = findBy(data.services, 'name', 'QA Matrix Service')
  assertFields(service, {
    purpose: 'Validates service form persistence.',
    criticality: 'high',
    owner: 'QA Service Owner',
    escalation: 'Escalate to QA service owner.',
    escalationOwner: 'QA Escalation Owner',
    escalationEmail: 'qa.service@example.invalid',
    escalationPhone: '+32 14 00 03 00',
    escalationHours: 'Business hours',
    notes: 'QA service notes persisted by forms matrix.',
  }, 'service')
  assertIncludes(service.dependencies, 'QA Matrix Dependency', 'service.dependencies')

  const procedure = findBy(data.procedures, 'title', 'QA Matrix Procedure')
  assertFields(procedure, {
    category: 'QA',
    purpose: 'Validates procedure field persistence.',
    whenToUse: 'When validating the production form matrix.',
    verification: 'Saved procedure appears in export.',
    escalation: 'No escalation required.',
  }, 'procedure')
  assertIncludes(procedure.requirements, 'QA prerequisite documented', 'procedure.requirements')
  if (!procedure.structuredSteps?.some((step) => step.type === 'verification' && step.text === 'Confirm fields persist after saving.' && step.notes === 'Structured step notes persisted.')) {
    throw new Error('procedure.structuredSteps missing QA verification step')
  }

  const user = findBy(data.users, 'displayName', 'QA Matrix User')
  assertFields(user, {
    username: 'qa.matrix.user',
    department: 'QA Operations',
    role: 'Support tester',
    email: 'qa.matrix.user@example.invalid',
    siteId: site.id,
    locationId: location.id,
    accessNotes: 'Reference-only access note.',
    supportNotes: 'QA user support notes persisted.',
  }, 'user')
  assertIncludes(user.serviceIds, service.id, 'user.serviceIds')

  const asset = findBy(data.assets, 'name', 'QA Matrix Asset')
  assertFields(asset, {
    assetType: 'Label printer',
    brand: 'Zebra',
    model: 'ZD421',
    serialNumber: 'QA-SERIAL-214',
    assetTag: 'QA-ASSET-214',
    status: 'maintenance',
    siteId: site.id,
    locationId: location.id,
    assignedUserId: user.id,
    ipAddress: '192.168.40.214',
    macAddress: 'AA:BB:CC:DD:EE:14',
    notes: 'QA asset notes persisted.',
  }, 'asset')
  assertIncludes(asset.serviceIds, service.id, 'asset.serviceIds')
  assertIncludes(asset.procedureIds, procedure.id, 'asset.procedureIds')

  const issue = findBy(data.knownIssues, 'title', 'QA Matrix Known Issue')
  assertFields(issue, {
    status: 'workaround_available',
    symptoms: 'QA symptoms persisted.',
    impact: 'QA impact persisted.',
    workaround: 'QA workaround persisted.',
    permanentFix: 'QA permanent fix persisted.',
  }, 'known issue')
  assertIncludes(issue.linkedObjectIds, asset.id, 'knownIssue.linkedObjectIds')
  assertIncludes(issue.procedureIds, procedure.id, 'knownIssue.procedureIds')

  const vendor = findBy(data.vendors, 'name', 'QA Matrix Vendor')
  assertFields(vendor, {
    vendorType: 'support_partner',
    website: 'https://qa-matrix-vendor.example',
    supportUrl: 'https://qa-matrix-vendor.example/support',
    supportEmail: 'support@qa-matrix-vendor.example',
    supportPhone: '+32 14 00 04 00',
    supportContactName: 'QA Matrix Vendor Desk',
    supportContactRole: 'Support desk',
    supportHours: 'Business hours',
    accountReference: 'QA-MATRIX-ACCOUNT',
    credentialLocation: 'Reference to secure external repository only.',
    costEstimate: 2140,
    currency: 'EUR',
    billingCycle: 'annual',
    costCenter: 'QA Commercial',
    budgetOwner: 'QA Budget Owner',
    escalationPath: 'Escalate through QA vendor desk.',
    notes: 'QA vendor notes persisted.',
  }, 'vendor')
  assertIncludes(vendor.linkedAssetIds, asset.id, 'vendor.linkedAssetIds')
  assertIncludes(vendor.linkedServiceIds, service.id, 'vendor.linkedServiceIds')

  const license = findBy(data.licenses, 'name', 'QA Matrix License')
  assertFields(license, {
    vendorId: vendor.id,
    licenseType: 'subscription',
    productName: 'QA Matrix Portal',
    seatCount: 7,
    renewalDate: '2026-08-15',
    expiryDate: '2026-09-15',
    portalUrl: 'https://qa-matrix-vendor.example/portal',
    licenseLocation: 'External license record reference.',
    costEstimate: 214.5,
    currency: 'EUR',
    billingCycle: 'monthly',
    costCenter: 'QA Licenses',
    budgetOwner: 'QA License Owner',
    costNotes: 'QA cost notes persisted.',
    notes: 'QA license notes persisted.',
  }, 'license')
  assertIncludes(license.assignedUserIds, user.id, 'license.assignedUserIds')
  assertIncludes(license.linkedAssetIds, asset.id, 'license.linkedAssetIds')
  assertIncludes(license.linkedServiceIds, service.id, 'license.linkedServiceIds')

  const contract = findBy(data.contracts, 'name', 'QA Matrix Contract')
  assertFields(contract, {
    vendorId: vendor.id,
    contractType: 'support',
    supportLevel: 'Priority support',
    escalationContactName: 'QA Contract Desk',
    escalationContactEmail: 'contract@qa-matrix-vendor.example',
    escalationContactPhone: '+32 14 00 05 00',
    escalationWindow: 'Priority outages',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    renewalDate: '2026-10-01',
    costEstimate: 4210,
    currency: 'EUR',
    billingCycle: 'annual',
    costCenter: 'QA Contracts',
    budgetOwner: 'QA Contract Owner',
    slaNotes: 'QA SLA notes persisted.',
    contactNotes: 'QA contact notes persisted.',
    escalationInstructions: 'QA escalation instructions persisted.',
    notes: 'QA contract notes persisted.',
  }, 'contract')
  assertIncludes(contract.linkedAssetIds, asset.id, 'contract.linkedAssetIds')
  assertIncludes(contract.linkedServiceIds, service.id, 'contract.linkedServiceIds')

  const networkObject = findBy(data.networkObjects, 'name', 'QA Matrix Network')
  assertFields(networkObject, {
    networkType: 'subnet',
    status: 'planned',
    siteId: site.id,
    locationId: location.id,
    vlanId: 214,
    cidr: '10.214.0.0/24',
    gateway: '10.214.0.1',
    dhcpEnabled: true,
    dnsName: 'qa-matrix-net.local',
    ipAddress: '10.214.0.10',
    macAddress: 'AA:BB:CC:DD:EE:15',
    portLabel: 'Gi1/0/14',
    description: 'QA network object description persisted.',
    notes: 'QA network object notes persisted.',
  }, 'network object')
  assertIncludes(networkObject.linkedAssetIds, asset.id, 'networkObject.linkedAssetIds')
  assertIncludes(networkObject.linkedServiceIds, service.id, 'networkObject.linkedServiceIds')
  assertIncludes(networkObject.linkedLocationIds, location.id, 'networkObject.linkedLocationIds')
  assertIncludes(networkObject.linkedVendorIds, vendor.id, 'networkObject.linkedVendorIds')
  assertIncludes(networkObject.linkedContractIds, contract.id, 'networkObject.linkedContractIds')
  assertIncludes(networkObject.linkedKnownIssueIds, issue.id, 'networkObject.linkedKnownIssueIds')

  const ipRecord = findBy(data.ipAddressRecords, 'ipAddress', '10.214.0.25')
  assertFields(ipRecord, {
    status: 'reserved',
    subnetId: networkObject.id,
    linkedAssetId: asset.id,
    linkedNetworkObjectId: networkObject.id,
    notes: 'QA IP record notes persisted.',
  }, 'IP record')
  assertIncludes(ipRecord.linkedServiceIds, service.id, 'ipRecord.linkedServiceIds')

  const rack = findBy(data.racks, 'name', 'QA Matrix Rack Full')
  assertFields(rack, {
    siteId: site.id,
    locationId: location.id,
    heightU: 18,
    notes: 'QA rack notes persisted.',
  }, 'rack')

  const rackUnit = findBy(data.rackUnits, 'label', 'QA Matrix Rack Unit')
  assertFields(rackUnit, {
    rackId: rack.id,
    unit: 4,
    linkedAssetId: asset.id,
    notes: 'QA rack unit notes persisted.',
  }, 'rack unit')

  for (const collectionName of ['sites', 'locations', 'assets', 'users', 'services', 'procedures', 'knownIssues', 'vendors', 'licenses', 'contracts', 'networkObjects', 'ipAddressRecords', 'racks', 'rackUnits']) {
    const leaked = data[collectionName]?.filter((item) => item.workspaceId && item.workspaceId !== 'ws-acme') ?? []
    if (leaked.length) throw new Error(`Workspace export contains cross-workspace ${collectionName}`)
  }
}

function findBy(collection, key, value) {
  const item = collection?.find((entry) => entry[key] === value)
  if (!item) throw new Error(`Missing exported item ${key}=${value}`)
  return item
}

function assertFields(item, expected, label) {
  for (const [key, value] of Object.entries(expected)) {
    if (item[key] !== value) {
      throw new Error(`${label}.${key} expected ${JSON.stringify(value)} but got ${JSON.stringify(item[key])}`)
    }
  }
}

function assertIncludes(items, value, label) {
  if (!Array.isArray(items) || !items.includes(value)) {
    throw new Error(`${label} expected to include ${JSON.stringify(value)} but got ${JSON.stringify(items)}`)
  }
}

async function addRelation(page, label, optionText) {
  const dialog = page.getByTestId('entity-editor-dialog')
  const select = dialog.getByLabel(`${label} relation`, { exact: true }).first()
  const value = await select.evaluate((element, expectedText) => {
    if (!(element instanceof HTMLSelectElement)) return null
    const option = Array.from(element.options).find((entry) => entry.textContent?.includes(expectedText))
    return option?.value ?? null
  }, optionText)
  if (!value) throw new Error(`No relation option containing ${JSON.stringify(optionText)} for ${label}`)
  await select.selectOption(value)
  const relation = select.locator('xpath=ancestor::div[contains(@class, "mt-4")][1]')
  await relation.getByRole('button', { name: 'Add', exact: true }).click()
}

async function addListItem(page, label, value) {
  const input = page.getByTestId('entity-editor-dialog').getByLabel(label, { exact: true }).last()
  await input.fill(value)
  const region = input.locator('xpath=ancestor::div[contains(@class, "mt-4")][1]')
  await region.getByRole('button', { name: 'Add', exact: true }).click()
}

async function fillByLabel(page, label, value) {
  const dialog = page.getByTestId('entity-editor-dialog')
  const control = dialog.getByLabel(label, { exact: true }).first()
  await control.fill(value)
}

async function selectByOptionText(page, label, text) {
  const select = page.getByTestId('entity-editor-dialog').getByLabel(label, { exact: true }).first()
  const value = await select.evaluate((element, expectedText) => {
    if (!(element instanceof HTMLSelectElement)) return null
    const option = Array.from(element.options).find((entry) => entry.textContent?.includes(expectedText))
    return option?.value ?? null
  }, text)
  if (!value) throw new Error(`No option containing ${JSON.stringify(text)} for ${label}`)
  await select.selectOption(value)
}

async function selectByValue(page, label, value) {
  await page.getByTestId('entity-editor-dialog').getByLabel(label, { exact: true }).first().selectOption(value)
}

async function saveFormAndWaitClosed(page) {
  await clickButton(page, 'Save')
  await page.getByTestId('entity-editor-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
}

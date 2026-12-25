import { clickButton, downloadFromButton, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { assertNoConsoleErrors, createBrowserQaSession, openSeededInfraBinder, switchWorkspace } from './browserQaScenarios.mjs'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:5189/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const licenseRenewalDate = dateFromNow(45)
const contractStartDate = dateFromNow(-30)
const contractRenewalDate = dateFromNow(50)
const contractEndDate = dateFromNow(365)

const qaDir = await mkdtemp(join(tmpdir(), 'infrabinder-vendors-qa-'))
const downloadDir = join(qaDir, 'downloads')
await mkdir(downloadDir, { recursive: true })

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

try {
  await openSeededInfraBinder(page, baseUrl)

  await clickButton(page, 'Vendors & Renewals')
  await expectVisibleText(page, 'Zebra Technologies')

  await clickButton(page, 'Vendor')
  await page.getByLabel('Name', { exact: true }).fill('Zebra Technologies')
  await clickButton(page, 'Save')
  await expectVisibleText(page, 'Vendor name already exists in this workspace.')
  await clickButton(page, 'Cancel')
  await clickButton(page, 'Discard changes')

  await clickButton(page, 'Vendor')
  await page.getByLabel('Name', { exact: true }).fill('QA Vendor Support')
  await page.getByLabel('Vendor type').selectOption('support_partner')
  await page.getByLabel('Website').fill('https://qa-vendor.example')
  await page.getByLabel('Support URL').fill('https://qa-vendor.example/support')
  await page.getByLabel('Support email').fill('support@qa-vendor.example')
  await page.getByLabel('Support phone').fill('+32 14 00 00 99')
  await page.getByLabel('Support contact name').fill('QA Vendor Desk')
  await page.getByLabel('Support contact role').fill('Escalation desk')
  await page.getByLabel('Support hours').fill('Business hours')
  await page.getByLabel('Account reference').fill('QA-VENDOR-REF')
  await page.getByLabel('Credential location reference').fill('Secure repository reference: ACME / QA Vendor')
  await page.getByLabel('Cost estimate').fill('1250')
  await page.getByLabel('Currency').fill('EUR')
  await page.getByLabel('Billing cycle').fill('annual')
  await page.getByLabel('Cost center').fill('QA Operations')
  await page.getByLabel('Budget owner').fill('QA Budget Owner')
  await page.getByLabel('Escalation path').fill('Call QA Vendor Desk before opening a portal case.')
  await page.getByLabel('Notes').fill('QA vendor created by browser automation.')
  await saveFormAndWaitClosed(page)
  await expectVisibleText(page, 'QA Vendor Support')
  // Cost and account fields sit behind the card's detail disclosure.
  await page.locator('[data-vendor-card="QA Vendor Support"] summary').click()
  await expectVisibleText(page, 'QA Operations')

  await clickButton(page, 'License')
  await page.getByLabel('Name', { exact: true }).fill('QA Support Portal Subscription')
  await page.locator('form select').nth(0).selectOption({ label: 'QA Vendor Support' })
  await page.locator('form select').nth(1).selectOption('subscription')
  await page.getByLabel('Product name', { exact: true }).fill('QA Support Portal')
  await page.getByLabel('Seat count').fill('5')
  await page.getByLabel('Renewal date').fill(licenseRenewalDate)
  await page.getByLabel('Expiry date').fill(licenseRenewalDate)
  await page.getByLabel('Portal URL').fill('https://qa-vendor.example/portal')
  await page.getByLabel('License location reference').fill('CSP portal reference only.')
  await page.getByLabel('Cost estimate').fill('49.95')
  await page.getByLabel('Currency').fill('EUR')
  await page.getByLabel('Billing cycle').fill('monthly')
  await page.getByLabel('Cost center').fill('QA IT')
  await page.getByLabel('Budget owner').fill('QA Service Owner')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Contract')
  await page.getByLabel('Name', { exact: true }).fill('QA Vendor Support Agreement')
  await page.locator('form select').nth(0).selectOption({ label: 'QA Vendor Support' })
  await page.locator('form select').nth(1).selectOption('support')
  await page.getByLabel('Support level', { exact: true }).fill('Business-hours support')
  await page.getByLabel('Escalation contact name').fill('QA Contract Desk')
  await page.getByLabel('Escalation contact email').fill('contracts@qa-vendor.example')
  await page.getByLabel('Escalation contact phone').fill('+32 14 00 02 00')
  await page.getByLabel('Escalation window').fill('Priority outages')
  await page.getByLabel('Start date').fill(contractStartDate)
  await page.getByLabel('End date').fill(contractEndDate)
  await page.getByLabel('Renewal date').fill(contractRenewalDate)
  await page.getByLabel('Cost estimate').fill('2500')
  await page.getByLabel('Currency').fill('EUR')
  await page.getByLabel('Billing cycle').fill('annual')
  await page.getByLabel('Cost center').fill('QA Contracts')
  await page.getByLabel('Budget owner').fill('QA Contract Owner')
  await page.getByLabel('SLA notes').fill('QA SLA note for browser validation.')
  await page.getByLabel('Contact notes').fill('Use QA vendor support reference.')
  await page.getByLabel('Escalation instructions').fill('Escalate priority outages to QA Contract Desk.')
  await saveFormAndWaitClosed(page)

  await clickButton(page, 'Renewals')
  await expectVisibleText(page, 'Renewal calendar')
  await expectVisibleText(page, 'QA Support Portal Subscription')
  await expectVisibleText(page, 'QA Vendor Support Agreement')
  await clickButton(page, 'Next 60')
  await expectVisibleText(page, 'QA Support Portal Subscription')
  await expectVisibleText(page, 'QA Vendor Support Agreement')
  const renewalMarkdownDownload = await downloadFromButton(page, 'Export Markdown', downloadDir)
  if (!renewalMarkdownDownload.filename.endsWith('.md')) throw new Error(`Unexpected renewal Markdown filename: ${renewalMarkdownDownload.filename}`)
  const renewalCsvDownload = await downloadFromButton(page, 'Export CSV', downloadDir)
  if (!renewalCsvDownload.filename.endsWith('.csv')) throw new Error(`Unexpected renewal CSV filename: ${renewalCsvDownload.filename}`)
  const renewalCsv = await readFile(renewalCsvDownload.path, 'utf8')
  if (!renewalCsv.includes('Type,Name,Vendor,State,Date,Days Until,Source')) throw new Error('Renewal CSV is missing expected header')

  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA Vendor')
  await expectVisibleText(page, 'Vendor')
  await expectVisibleText(page, 'QA Vendor Support')

  await clickButton(page, 'Document Generator')
  await page.getByLabel('Document type').selectOption('renewal report')
  await page.locator('article').filter({ hasText: 'Renewal Report' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'QA Support Portal Subscription' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'Attachment status' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'Missing document for renewal window' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByLabel('Document type').selectOption('support contact report')
  await page.locator('article').filter({ hasText: 'Support Contact Report' }).first().waitFor({ state: 'visible', timeout: 10_000 })
  await page.locator('article').filter({ hasText: 'QA Vendor Desk' }).first().waitFor({ state: 'visible', timeout: 10_000 })

  await clickButton(page, 'Pack Builder')
  await expectVisibleText(page, '11_vendors.md')
  await expectVisibleText(page, '14_renewals.md')
  const zipDownload = await downloadFromButton(page, 'Generate ZIP', downloadDir)
  const zip = unzipSync(new Uint8Array(await readFile(zipDownload.path)))
  const names = Object.keys(zip)
  for (const expected of ['11_vendors.md', '12_licenses.md', '13_contracts.md', '14_renewals.md']) {
    const match = names.find((name) => name.endsWith(`/${expected}`))
    if (!match) throw new Error(`ZIP is missing ${expected}`)
    if (expected === '14_renewals.md' && !strFromU8(zip[match]).includes('QA Support Portal Subscription')) {
      throw new Error('Renewals markdown is missing QA license')
    }
    if (expected === '11_vendors.md' && !strFromU8(zip[match]).includes('Support contact: QA Vendor Desk')) {
      throw new Error('Vendors markdown is missing QA support contact')
    }
    if (expected === '13_contracts.md' && !strFromU8(zip[match]).includes('Escalation contact: QA Contract Desk')) {
      throw new Error('Contracts markdown is missing QA escalation contact')
    }
    if (expected === '13_contracts.md' && !strFromU8(zip[match]).includes('Document status: Missing document for renewal window')) {
      throw new Error('Contracts markdown is missing contract document status')
    }
    if (expected === '14_renewals.md' && !strFromU8(zip[match]).includes('Attachment status')) {
      throw new Error('Renewals markdown is missing attachment status')
    }
  }

  await clickButton(page, 'Import / Export')
  const jsonDownload = await downloadFromButton(page, 'Download workspace JSON', downloadDir)
  const json = JSON.parse(await readFile(jsonDownload.path, 'utf8'))
  if (!json.data.vendors.some((vendor) => vendor.name === 'QA Vendor Support')) throw new Error('Workspace JSON is missing QA vendor')
  if (!json.data.licenses.some((license) => license.name === 'QA Support Portal Subscription')) throw new Error('Workspace JSON is missing QA license')
  if (!json.data.contracts.some((contract) => contract.name === 'QA Vendor Support Agreement')) throw new Error('Workspace JSON is missing QA contract')
  if (!json.data.vendors.some((vendor) => vendor.name === 'QA Vendor Support' && vendor.costEstimate === 1250 && vendor.currency === 'EUR')) throw new Error('Workspace JSON is missing QA vendor cost metadata')
  if (!json.data.licenses.some((license) => license.name === 'QA Support Portal Subscription' && license.costEstimate === 49.95 && license.billingCycle === 'monthly')) throw new Error('Workspace JSON is missing QA license cost metadata')
  if (!json.data.contracts.some((contract) => contract.name === 'QA Vendor Support Agreement' && contract.costEstimate === 2500 && contract.budgetOwner === 'QA Contract Owner')) throw new Error('Workspace JSON is missing QA contract cost metadata')
  if (!json.data.vendors.some((vendor) => vendor.name === 'QA Vendor Support' && vendor.supportContactName === 'QA Vendor Desk' && vendor.supportHours === 'Business hours')) throw new Error('Workspace JSON is missing QA vendor support contact metadata')
  if (!json.data.contracts.some((contract) => contract.name === 'QA Vendor Support Agreement' && contract.escalationContactName === 'QA Contract Desk' && contract.escalationContactEmail === 'contracts@qa-vendor.example')) throw new Error('Workspace JSON is missing QA contract escalation metadata')

  await clickButton(page, 'Vendors & Renewals')
  await clickButton(page, 'Licenses')
  const qaLicenseCard = page.locator('article').filter({ hasText: 'QA Support Portal Subscription' }).first()
  await qaLicenseCard.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Seat count').fill('6')
  await saveFormAndWaitClosed(page)
  await qaLicenseCard.getByRole('button', { name: 'Archive' }).click()
  await page.getByRole('button', { name: 'Archive license' }).click()
  await page.locator('article').filter({ hasText: 'QA Support Portal Subscription' }).waitFor({ state: 'hidden', timeout: 10_000 })

  await clickButton(page, 'Contracts')
  const qaContractCard = page.locator('article').filter({ hasText: 'QA Vendor Support Agreement' }).first()
  await qaContractCard.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Support level', { exact: true }).fill('Priority business-hours support')
  await saveFormAndWaitClosed(page)
  await qaContractCard.getByRole('button', { name: 'Archive' }).click()
  await page.getByRole('button', { name: 'Archive contract' }).click()
  await page.locator('article').filter({ hasText: 'QA Vendor Support Agreement' }).waitFor({ state: 'hidden', timeout: 10_000 })

  await clickButton(page, 'Vendors')
  const qaVendorCard = page.locator('article').filter({ hasText: 'QA Vendor Support' }).first()
  await qaVendorCard.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Support phone').fill('+32 14 00 01 00')
  await saveFormAndWaitClosed(page)
  await qaVendorCard.getByRole('button', { name: 'Archive' }).click()
  await page.getByRole('button', { name: 'Archive vendor' }).click()
  await page.locator('article').filter({ hasText: 'QA Vendor Support' }).waitFor({ state: 'hidden', timeout: 10_000 })

  await switchWorkspace(page, 'ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('QA Vendor')
  await expectVisibleText(page, 'No Nova Accountancy results')
  if ((await page.getByText('QA Vendor Support', { exact: false }).count()) > 0) throw new Error('Nova workspace shows ACME QA vendor data')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await switchWorkspace(page, 'ws-acme')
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
    zipFile: zipDownload.filename,
    workspaceJson: jsonDownload.filename,
    createEditArchiveVendor: 'passed',
    createEditArchiveLicense: 'passed',
    createEditArchiveContract: 'passed',
    renewalCalendar: 'passed',
    renewalReport: 'passed',
    costMetadata: 'passed',
    supportContactMetadata: 'passed',
    contractDocumentWorkflow: 'passed',
    packFiles: ['11_vendors.md', '12_licenses.md', '13_contracts.md', '14_renewals.md'],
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

async function saveFormAndWaitClosed(page) {
  const form = page.locator('form').first()
  await form.waitFor({ state: 'visible', timeout: 10_000 })
  await clickButton(page, 'Save')
  await form.waitFor({ state: 'hidden', timeout: 10_000 })
}

function dateFromNow(dayOffset) {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + dayOffset)
  return date.toISOString().slice(0, 10)
}

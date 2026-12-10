import { clickButton, expectAnyVisibleText, expectVisibleText, hasHorizontalOverflow, isReachable, resolveBrowserExecutable } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, assertNoConsoleErrors, openPrimaryWorkspace, openMobileNavigationItem } from './browserQaScenarios.mjs'

const baseUrl = process.env.QA_BASE_URL ?? 'http://localhost:5174/'
const executablePath = resolveBrowserExecutable()
if (!(await isReachable(baseUrl))) throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath, grantClipboard: true })

const importPayload = {
  app: 'InfraBinder',
  scope: 'global-templates',
  templates: [{
    id: 'tpl-custom-docs-qa-pack',
    templateType: 'documentation_pack',
    name: 'QA imported pack template',
    description: 'Safe custom pack template for browser QA.',
    category: 'Document Pack',
    version: '1.0',
    tags: ['qa', 'pack'],
    content: {
      documentationPack: {
        includeAssets: true,
        includeServices: true,
        includeKnownIssues: true,
        includeAttachmentsMetadata: true,
        includeNetwork: false,
        includeVendorsLicensesContracts: false,
        includeMissingInfo: true,
        includeReviewLifecycle: true,
      },
    },
    createdAt: '2026-06-26T17:00:00.000Z',
    updatedAt: '2026-06-26T17:00:00.000Z',
    isBuiltIn: false,
    noCustomerData: true,
  }],
}

try {
  await openSeededInfraBinder(page, baseUrl)

  await openPrimaryWorkspace(page, null)
  await clickButton(page, 'Document Generator')
  await page.locator('select').filter({ hasText: 'LP-MAG-02' }).selectOption('ast-acme-lpmag02')
  await page.getByTestId('save-generated-document').click()
  await expectVisibleText(page, 'Saved to Documentation Center')
  await page.getByTestId('save-generated-document').click()
  await expectVisibleText(page, 'Saved to Documentation Center')

  await clickButton(page, 'Documentation Center')
  await expectVisibleText(page, 'Generated documents')
  await expectVisibleText(page, 'Asset fiche - ast-acme-lpmag02')
  const savedAssetDoc = page.locator('article').filter({ hasText: 'Asset fiche - ast-acme-lpmag02' }).first()
  await savedAssetDoc.getByText('Version history', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await savedAssetDoc.getByText('v2', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await savedAssetDoc.getByText('Current', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await savedAssetDoc.getByRole('button', { name: 'Copy Markdown', exact: true }).click()
  await expectVisibleText(page, 'Saved document copied')
  const docDownload = page.waitForEvent('download', { timeout: 10_000 })
  await savedAssetDoc.getByTestId('download-saved-document').click()
  await docDownload
  await savedAssetDoc.getByTestId('regenerate-saved-document').click()
  await page.getByTestId('regeneration-preview').waitFor({ state: 'visible', timeout: 10_000 })
  await expectVisibleText(page, 'Regeneration preview')
  await expectVisibleText(page, 'Change summary')
  await page.getByTestId('save-regenerated-document').click()
  await expectVisibleText(page, 'Regenerated document saved as a new version')
  await savedAssetDoc.getByText('v3', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await savedAssetDoc.getByTestId('mark-document-reviewed').click()
  await savedAssetDoc.getByText('reviewed', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await savedAssetDoc.getByTestId('mark-document-approved').click()
  await savedAssetDoc.getByText('approved', { exact: true }).waitFor({ state: 'visible', timeout: 10_000 })
  await page.getByTestId('document-filter-approved').click()
  await expectVisibleText(page, 'Asset fiche - ast-acme-lpmag02')

  await clickButton(page, 'Pack Builder')
  await page.getByTestId('pack-template-select').selectOption('tpl-pack-handover')
  await expectVisibleText(page, 'Active template')
  const zipDownload = page.waitForEvent('download')
  await page.getByTestId('generate-zip-pack').click()
  await zipDownload
  await expectVisibleText(page, 'ZIP downloaded')
  const staticSiteDownload = page.waitForEvent('download')
  await page.getByTestId('generate-static-site').click()
  await staticSiteDownload
  await expectVisibleText(page, 'Static site ZIP downloaded')

  await clickButton(page, 'Documentation Center')
  await expectVisibleText(page, 'Generated packs')
  await expectVisibleText(page, 'Full workspace documentation pack')
  await expectVisibleText(page, 'Template applied')

  await clickButton(page, 'Template Library')
  await page.getByRole('button', { name: 'Duplicate' }).first().click()
  await expectVisibleText(page, 'copy')
  await page.getByTestId('create-template-open').click()
  await page.locator('select').filter({ hasText: 'Markdown Documents' }).selectOption('markdown_document')
  await page.getByTestId('template-name-input').fill('QA asset Markdown template')
  await page.getByTestId('template-body-input').fill('# {{asset.name}}\nWorkspace: {{workspace.name}}\nIP: {{asset.ipAddress}}')
  await page.getByTestId('save-template').click()
  await expectAnyVisibleText(page, ['Template saved locally', 'QA asset Markdown template'])
  await clickButton(page, 'Document Generator')
  await page.getByTestId('markdown-template-select').selectOption({ label: 'QA asset Markdown template' })
  await page.locator('article').filter({ hasText: 'Live Markdown preview' }).getByText('IP: 192.168.40.22', { exact: false }).waitFor({ state: 'visible', timeout: 10_000 })
  await clickButton(page, 'Settings')
  await clickButton(page, 'Templates & tags')
  const templateDownload = page.waitForEvent('download')
  await clickButton(page, 'Export custom templates JSON')
  const exportedTemplates = await templateDownload
  if (!exportedTemplates.suggestedFilename().includes('templates')) {
    throw new Error(`Unexpected custom templates export filename: ${exportedTemplates.suggestedFilename()}`)
  }

  await clickButton(page, 'Template Library')
  await page.getByTestId('import-templates-open').click()
  await page.getByTestId('template-import-text').fill(JSON.stringify(importPayload))
  await page.getByTestId('submit-template-import').click()
  await page.getByTestId('app-confirm-apply').click()
  await page.getByTestId('app-confirm-apply').waitFor({ state: 'detached', timeout: 10_000 })
  await clickButton(page, 'Document Packs')
  await page.getByPlaceholder('Search templates...').fill('QA imported pack template')
  await expectVisibleText(page, 'QA imported pack template')

  await page.locator('header select').selectOption('ws-nova')
  await clickButton(page, 'Search')
  await page.getByPlaceholder('Search active workspace...').fill('Asset fiche - ast-acme-lpmag02')
  await expectVisibleText(page, 'No Nova Accountancy results')

  const desktopOverflow = await hasHorizontalOverflow(page)
  await openMobileNavigationItem(page, 'Documentation Center', 'Documentation Center')
  const mobileOverflow = await hasHorizontalOverflow(page)

  assertNoConsoleErrors(consoleMessages)
  if (desktopOverflow) throw new Error('Desktop viewport has horizontal overflow')
  if (mobileOverflow) throw new Error('Mobile viewport has horizontal overflow')

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    savedDocument: 'passed',
    documentVersionHistory: 'passed',
    documentRegeneration: 'passed',
    documentLifecycle: 'passed',
    customMarkdownTemplate: 'passed',
    staticSiteExport: 'passed',
    savedDocumentCopyDownload: 'passed',
    packTemplate: 'passed',
    packHistory: 'passed',
    templateImportExport: 'passed',
    novaIsolation: 'passed',
    desktopOverflow,
    mobileOverflow,
  }, null, 2))
} finally {
  await browser.close()
}

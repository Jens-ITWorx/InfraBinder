import { describe, expect, it } from 'vitest'
import {
  buildCsvTemplatePack,
  buildWorkspaceCsvExportPack,
  csvEscape,
} from './csvIntegrationPacks'
import type { LocalFirstData } from '../types/dataContracts'
import {
  initialAssets,
  initialCaptureNotes,
  initialContracts,
  initialDocuments,
  initialKnownIssues,
  initialLicenses,
  initialLocations,
  initialNetworkObjects,
  initialProcedures,
  initialSavedViews,
  initialServices,
  initialSites,
  initialTags,
  initialTemplates,
  initialUsers,
  initialVendors,
  initialWorkspaces,
} from '../data/mockData'

const data: LocalFirstData = {
  workspaces: initialWorkspaces,
  sites: initialSites,
  locations: initialLocations,
  users: initialUsers,
  assets: initialAssets,
  services: initialServices,
  procedures: initialProcedures,
  procedureRuns: [],
  commandSnippets: [],
  knownIssues: initialKnownIssues,
  vendors: initialVendors,
  licenses: initialLicenses,
  contracts: initialContracts,
  networkObjects: initialNetworkObjects,
  ipAddressRecords: [],
  racks: [],
  rackUnits: [],
  captureNotes: initialCaptureNotes,
  attachments: [],
  documents: initialDocuments,
  documentVersions: [],
  templates: initialTemplates,
  packExports: [],
  auditEvents: [],
  tags: initialTags,
  savedViews: initialSavedViews,
}

describe('CSV integration packs', () => {
  it('escapes CSV cells safely', () => {
    expect(csvEscape('Patch, check "label"')).toBe('"Patch, check ""label"""')
    expect(csvEscape('=HYPERLINK("https://attacker.invalid")')).toBe('"\'=HYPERLINK(""https://attacker.invalid"")"')
    expect(csvEscape('  +cmd')).toBe('"\'  +cmd"')
    expect(csvEscape(-42)).toBe('"-42"')
  })

  it('builds no-customer-data CSV templates', () => {
    const pack = buildCsvTemplatePack()

    expect(pack.files.map((file) => file.name)).toEqual(expect.arrayContaining([
      'assets_template.csv',
      'users_template.csv',
      'sites_template.csv',
      'locations_template.csv',
      'services_template.csv',
      'vendors_template.csv',
      'network_objects_template.csv',
      'README.md',
    ]))
    expect(JSON.stringify(pack)).not.toMatch(/ACME|Nova|LP-MAG-02|workspaceId/i)
  })

  it('exports current workspace data only', () => {
    const pack = buildWorkspaceCsvExportPack(data, 'ws-acme')
    const assets = pack.files.find((file) => file.name === 'assets.csv')?.content ?? ''

    expect(pack.workspaceName).toBe('ACME Logistics')
    expect(assets).toContain('LP-MAG-02')
    expect(JSON.stringify(pack)).not.toContain('Nova Accountancy')
    expect(pack.files.find((file) => file.name === 'README.md')?.content).toContain('Included: current workspace data only')
  })
})

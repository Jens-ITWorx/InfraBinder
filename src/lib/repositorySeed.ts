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
  initialRacks,
  initialRackUnits,
  initialServices,
  initialSites,
  initialSavedViews,
  initialTags,
  initialTemplates,
  initialUsers,
  initialVendors,
  initialWorkspaces,
} from '../data/mockData'
import type { LocalFirstData } from '../types/dataContracts'
import { normalizeInfraData } from './repositoryNormalization'

const baseSeed: LocalFirstData = {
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
  racks: initialRacks,
  rackUnits: initialRackUnits,
  captureNotes: initialCaptureNotes,
  attachments: [],
  documents: initialDocuments,
  documentVersions: [],
  packExports: [],
  tags: initialTags,
  savedViews: initialSavedViews,
  templates: initialTemplates,
  auditEvents: [],
}

export function createSeedData(overrides: Partial<LocalFirstData> = {}, now = '2026-06-25T00:00:00.000Z'): LocalFirstData {
  return normalizeInfraData({ ...baseSeed, ...overrides }, now)
}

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
import {
  demoExpansionAssets,
  demoExpansionCaptureNotes,
  demoExpansionContracts,
  demoExpansionDocuments,
  demoExpansionKnownIssues,
  demoExpansionLicenses,
  demoExpansionNetworkObjects,
  demoExpansionProcedures,
  demoExpansionSavedViews,
  demoExpansionServices,
  demoExpansionUsers,
  demoExpansionVendors,
} from '../data/demoExpansionData'
import type { LocalFirstData } from '../types/dataContracts'
import { normalizeInfraData } from './repositoryNormalization'
import { purgeWorkspaceData } from './workspaceInjection'
import { HOMELAB_WORKSPACE_ID } from './restrictedWorkspaceId'


function mergeById<T extends { id: string }>(base: T[], overlay: T[]): T[] {
  const overlayIds = new Set(overlay.map((item) => item.id))
  return [...base.filter((item) => !overlayIds.has(item.id)), ...overlay]
}

/**
 * Demo-only seed. Intentionally excludes the Homelab workspace so that the
 * real Homelab dataset is never shipped inside the client bundle. Homelab data
 * is served by the backend and injected at runtime only for entitled accounts.
 *
 * Keep this module free of any `../data/homelab*` imports.
 */
const demoBaseSeed: LocalFirstData = {
  workspaces: initialWorkspaces,
  sites: initialSites,
  locations: initialLocations,
  users: mergeById(initialUsers, demoExpansionUsers),
  assets: mergeById(initialAssets, demoExpansionAssets),
  services: mergeById(initialServices, demoExpansionServices),
  procedures: mergeById(initialProcedures, demoExpansionProcedures),
  procedureRuns: [],
  commandSnippets: [],
  knownIssues: mergeById(initialKnownIssues, demoExpansionKnownIssues),
  vendors: mergeById(initialVendors, demoExpansionVendors),
  licenses: mergeById(initialLicenses, demoExpansionLicenses),
  contracts: mergeById(initialContracts, demoExpansionContracts),
  networkObjects: mergeById(initialNetworkObjects, demoExpansionNetworkObjects),
  ipAddressRecords: [],
  racks: initialRacks,
  rackUnits: initialRackUnits,
  captureNotes: mergeById(initialCaptureNotes, demoExpansionCaptureNotes),
  attachments: [],
  documents: mergeById(initialDocuments, demoExpansionDocuments),
  documentVersions: [],
  packExports: [],
  tags: initialTags,
  savedViews: mergeById(initialSavedViews, demoExpansionSavedViews),
  templates: initialTemplates,
  auditEvents: [],
}

export function createDemoSeedData(
  overrides: Partial<LocalFirstData> = {},
  now = '2026-06-25T00:00:00.000Z',
): LocalFirstData {
  // Strip any placeholder Homelab records from the mock data so the private
  // Homelab workspace never appears client-side; it is served by the backend.
  const merged = purgeWorkspaceData({ ...demoBaseSeed, ...overrides } as LocalFirstData, HOMELAB_WORKSPACE_ID)
  return normalizeInfraData(merged, now)
}

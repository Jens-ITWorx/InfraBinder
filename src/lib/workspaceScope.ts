import type { LocalFirstData } from './repository'
import type { ScopedWorkspaceData } from '../types/appContracts'
import { byWorkspace } from './workspaceSelectors'

export function buildScopedWorkspaceData(state: LocalFirstData, workspaceId: string): ScopedWorkspaceData {
  return {
    sites: byWorkspace(state.sites, workspaceId),
    locations: byWorkspace(state.locations, workspaceId),
    users: byWorkspace(state.users, workspaceId),
    assets: byWorkspace(state.assets, workspaceId),
    services: byWorkspace(state.services, workspaceId),
    procedures: byWorkspace(state.procedures, workspaceId),
    procedureRuns: byWorkspace(state.procedureRuns, workspaceId),
    commandSnippets: byWorkspace(state.commandSnippets, workspaceId),
    knownIssues: byWorkspace(state.knownIssues, workspaceId),
    vendors: byWorkspace(state.vendors, workspaceId),
    licenses: byWorkspace(state.licenses, workspaceId),
    contracts: byWorkspace(state.contracts, workspaceId),
    networkObjects: byWorkspace(state.networkObjects, workspaceId),
    ipAddressRecords: byWorkspace(state.ipAddressRecords, workspaceId),
    racks: byWorkspace(state.racks, workspaceId),
    rackUnits: byWorkspace(state.rackUnits, workspaceId),
    captureNotes: byWorkspace(state.captureNotes, workspaceId),
    attachments: byWorkspace(state.attachments, workspaceId),
    documents: byWorkspace(state.documents, workspaceId),
    documentVersions: byWorkspace(state.documentVersions, workspaceId),
    packExports: byWorkspace(state.packExports, workspaceId),
    tags: byWorkspace(state.tags, workspaceId),
    savedViews: byWorkspace(state.savedViews, workspaceId),
  }
}

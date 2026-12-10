import type { LocalFirstData } from '../../types/dataContracts'

export function deleteWorkspaceScopedData(state: LocalFirstData, workspaceId: string): LocalFirstData {
  return {
    ...state,
    workspaces: state.workspaces.filter((item) => item.id !== workspaceId),
    sites: state.sites.filter((item) => item.workspaceId !== workspaceId),
    locations: state.locations.filter((item) => item.workspaceId !== workspaceId),
    users: state.users.filter((item) => item.workspaceId !== workspaceId),
    assets: state.assets.filter((item) => item.workspaceId !== workspaceId),
    services: state.services.filter((item) => item.workspaceId !== workspaceId),
    procedures: state.procedures.filter((item) => item.workspaceId !== workspaceId),
    knownIssues: state.knownIssues.filter((item) => item.workspaceId !== workspaceId),
    vendors: state.vendors.filter((item) => item.workspaceId !== workspaceId),
    licenses: state.licenses.filter((item) => item.workspaceId !== workspaceId),
    contracts: state.contracts.filter((item) => item.workspaceId !== workspaceId),
    networkObjects: state.networkObjects.filter((item) => item.workspaceId !== workspaceId),
    ipAddressRecords: state.ipAddressRecords.filter((item) => item.workspaceId !== workspaceId),
    racks: state.racks.filter((item) => item.workspaceId !== workspaceId),
    rackUnits: state.rackUnits.filter((item) => item.workspaceId !== workspaceId),
    captureNotes: state.captureNotes.filter((item) => item.workspaceId !== workspaceId),
    attachments: state.attachments.filter((item) => item.workspaceId !== workspaceId),
    documents: state.documents.filter((item) => item.workspaceId !== workspaceId),
    documentVersions: state.documentVersions.filter((item) => item.workspaceId !== workspaceId),
    packExports: state.packExports.filter((item) => item.workspaceId !== workspaceId),
    tags: state.tags.filter((item) => item.workspaceId !== workspaceId),
    savedViews: state.savedViews.filter((item) => item.workspaceId !== workspaceId),
    auditEvents: state.auditEvents.filter((item) => item.workspaceId !== workspaceId),
  }
}

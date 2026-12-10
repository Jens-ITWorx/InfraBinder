import type {
  Asset,
  Contract,
  IpAddressRecord,
  KnownIssue,
  License,
  Location,
  NetworkObject,
  Procedure,
  Rack,
  RackUnit,
  Service,
  Site,
  User,
  Vendor,
  Workspace,
} from '../../types'
import { archiveEntity, deleteEntity, type EditorArchiveActionOptions } from './editorArchiveHelpers'
import { deleteWorkspaceScopedData } from './workspaceArchiveActions'

export function buildEditorArchiveActions({
  state,
  activeWorkspaceId,
  persistState,
  persistWithAudit,
  requestEntityConfirm,
  setActiveWorkspaceId,
  setView,
}: EditorArchiveActionOptions) {
  const archiveOptions = { state, persistWithAudit, requestEntityConfirm }
  const deleteOptions = { state, persistState, requestEntityConfirm }

  const archiveWorkspace = (workspace: Workspace) => {
    requestEntityConfirm('archive', 'Workspace', workspace.name, () => {
      const archivedAt = new Date().toISOString()
      const nextWorkspaces = state.workspaces.map((item) => item.id === workspace.id ? { ...item, archivedAt, updatedAt: archivedAt } : item)
      persistWithAudit({ ...state, workspaces: nextWorkspaces }, {
        workspaceId: workspace.id,
        entityType: 'Workspace',
        entityId: workspace.id,
        action: 'archive',
        summary: `Workspace ${workspace.name} archived`,
      }, 'Workspace archived locally')
      if (activeWorkspaceId === workspace.id) {
        const nextActive = nextWorkspaces.find((item) => !item.archivedAt)?.id ?? 'ws-acme'
        setActiveWorkspaceId(nextActive)
        setView('workspaces')
      }
    }, 'Archive cancelled')
  }

  const deleteWorkspace = (workspace: Workspace) => {
    requestEntityConfirm('delete', 'Workspace', workspace.name, () => {
      const workspaceId = workspace.id
      const next = deleteWorkspaceScopedData(state, workspaceId)
      persistState(next, 'Workspace deleted locally')
      if (activeWorkspaceId === workspaceId) {
        setActiveWorkspaceId(next.workspaces[0]?.id ?? 'ws-acme')
        setView('workspaces')
      }
    }, 'Delete cancelled')
  }

  return {
    archiveWorkspace,
    deleteWorkspace,
    archiveSite: (site: Site) => archiveEntity(archiveOptions, 'sites', 'Site', 'Site', site.name, site, 'Site archived locally'),
    deleteSite: (site: Site) => deleteEntity(deleteOptions, 'sites', 'Site', site.name, site, 'Site deleted locally'),
    archiveLocation: (location: Location) => archiveEntity(archiveOptions, 'locations', 'Location', 'Location', location.name, location, 'Location archived locally'),
    deleteLocation: (location: Location) => deleteEntity(deleteOptions, 'locations', 'Location', location.name, location, 'Location deleted locally'),
    archiveAsset: (asset: Asset) => archiveEntity(archiveOptions, 'assets', 'Asset', 'Asset', asset.name, asset, 'Asset archived locally'),
    deleteAsset: (asset: Asset) => deleteEntity(deleteOptions, 'assets', 'Asset', asset.name, asset, 'Asset deleted locally'),
    archiveUser: (user: User) => archiveEntity(archiveOptions, 'users', 'User', 'User', user.displayName, user, 'User archived locally'),
    deleteUser: (user: User) => deleteEntity(deleteOptions, 'users', 'User', user.displayName, user, 'User deleted locally'),
    archiveService: (service: Service) => archiveEntity(archiveOptions, 'services', 'Service', 'Service', service.name, service, 'Service archived locally'),
    deleteService: (service: Service) => deleteEntity(deleteOptions, 'services', 'Service', service.name, service, 'Service deleted locally'),
    archiveProcedure: (procedure: Procedure) => archiveEntity(archiveOptions, 'procedures', 'Procedure', 'Procedure', procedure.title, procedure, 'Procedure archived locally'),
    deleteProcedure: (procedure: Procedure) => deleteEntity(deleteOptions, 'procedures', 'Procedure', procedure.title, procedure, 'Procedure deleted locally'),
    archiveKnownIssue: (issue: KnownIssue) => archiveEntity(archiveOptions, 'knownIssues', 'Known issue', 'KnownIssue', issue.title, issue, 'Known issue archived locally'),
    deleteKnownIssue: (issue: KnownIssue) => deleteEntity(deleteOptions, 'knownIssues', 'Known issue', issue.title, issue, 'Known issue deleted locally'),
    archiveVendor: (vendor: Vendor) => archiveEntity(archiveOptions, 'vendors', 'Vendor', 'Vendor', vendor.name, vendor, 'Vendor archived locally'),
    deleteVendor: (vendor: Vendor) => deleteEntity(deleteOptions, 'vendors', 'Vendor', vendor.name, vendor, 'Vendor deleted locally'),
    archiveLicense: (license: License) => archiveEntity(archiveOptions, 'licenses', 'License', 'License', license.name, license, 'License archived locally'),
    deleteLicense: (license: License) => deleteEntity(deleteOptions, 'licenses', 'License', license.name, license, 'License deleted locally'),
    archiveContract: (contract: Contract) => archiveEntity(archiveOptions, 'contracts', 'Contract', 'Contract', contract.name, contract, 'Contract archived locally'),
    deleteContract: (contract: Contract) => deleteEntity(deleteOptions, 'contracts', 'Contract', contract.name, contract, 'Contract deleted locally'),
    archiveNetworkObject: (networkObject: NetworkObject) => archiveEntity(archiveOptions, 'networkObjects', 'Network object', 'NetworkObject', networkObject.name, networkObject, 'Network object archived locally'),
    deleteNetworkObject: (networkObject: NetworkObject) => deleteEntity(deleteOptions, 'networkObjects', 'Network object', networkObject.name, networkObject, 'Network object deleted locally'),
    archiveIpAddressRecord: (record: IpAddressRecord) => archiveEntity(archiveOptions, 'ipAddressRecords', 'Network object', 'IpAddressRecord', record.ipAddress, record, 'IP address record archived locally'),
    deleteIpAddressRecord: (record: IpAddressRecord) => deleteEntity(deleteOptions, 'ipAddressRecords', 'Network object', record.ipAddress, record, 'IP address record deleted locally'),
    archiveRack: (rack: Rack) => archiveEntity(archiveOptions, 'racks', 'Rack', 'Rack', rack.name, rack, 'Rack archived locally'),
    deleteRack: (rack: Rack) => deleteEntity(deleteOptions, 'racks', 'Rack', rack.name, rack, 'Rack deleted locally'),
    archiveRackUnit: (unit: RackUnit) => archiveEntity(archiveOptions, 'rackUnits', 'Rack unit', 'RackUnit', unit.label || `U${unit.unit}`, unit, 'Rack unit archived locally'),
    deleteRackUnit: (unit: RackUnit) => deleteEntity(deleteOptions, 'rackUnits', 'Rack unit', unit.label || `U${unit.unit}`, unit, 'Rack unit deleted locally'),
  }
}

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
import { deleteWorkspaceRecords } from '../../lib/recordDeletion'
import { forgetSyncBases } from '../../lib/syncBase'
import { archiveEntity, deleteEntity, type EditorArchiveActionOptions } from './editorArchiveHelpers'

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
        const nextActive = nextWorkspaces.find((item) => !item.archivedAt)?.id
        if (nextActive) setActiveWorkspaceId(nextActive)
        setView('workspaces')
      }
    }, 'Archive cancelled')
  }

  const deleteWorkspace = (workspace: Workspace) => {
    requestEntityConfirm('delete', 'Workspace', workspace.name, () => {
      const workspaceId = workspace.id
      const next = deleteWorkspaceRecords(state, workspaceId)
      void persistState(next, 'Workspace deleted locally')
      void forgetSyncBases([workspaceId]).catch(() => undefined) // An import or pull that brings it back checks again.
      if (activeWorkspaceId === workspaceId) {
        const nextActive = next.workspaces.find((item) => !item.archivedAt) ?? next.workspaces[0]
        if (nextActive) setActiveWorkspaceId(nextActive.id)
        setView('workspaces')
      }
    }, 'Delete cancelled')
  }

  return {
    archiveWorkspace,
    deleteWorkspace,
    archiveSite: (site: Site) => archiveEntity(archiveOptions, 'sites', 'Site', 'Site', site.name, site, 'Site archived locally'),
    deleteSite: (site: Site) => deleteEntity(archiveOptions, 'sites', 'Site', 'Site', site.name, site, 'Site deleted locally'),
    archiveLocation: (location: Location) => archiveEntity(archiveOptions, 'locations', 'Location', 'Location', location.name, location, 'Location archived locally'),
    deleteLocation: (location: Location) => deleteEntity(archiveOptions, 'locations', 'Location', 'Location', location.name, location, 'Location deleted locally'),
    archiveAsset: (asset: Asset) => archiveEntity(archiveOptions, 'assets', 'Asset', 'Asset', asset.name, asset, 'Asset archived locally'),
    deleteAsset: (asset: Asset) => deleteEntity(archiveOptions, 'assets', 'Asset', 'Asset', asset.name, asset, 'Asset deleted locally'),
    archiveUser: (user: User) => archiveEntity(archiveOptions, 'users', 'User', 'User', user.displayName, user, 'User archived locally'),
    deleteUser: (user: User) => deleteEntity(archiveOptions, 'users', 'User', 'User', user.displayName, user, 'User deleted locally'),
    archiveService: (service: Service) => archiveEntity(archiveOptions, 'services', 'Service', 'Service', service.name, service, 'Service archived locally'),
    deleteService: (service: Service) => deleteEntity(archiveOptions, 'services', 'Service', 'Service', service.name, service, 'Service deleted locally'),
    archiveProcedure: (procedure: Procedure) => archiveEntity(archiveOptions, 'procedures', 'Procedure', 'Procedure', procedure.title, procedure, 'Procedure archived locally'),
    deleteProcedure: (procedure: Procedure) => deleteEntity(archiveOptions, 'procedures', 'Procedure', 'Procedure', procedure.title, procedure, 'Procedure deleted locally'),
    archiveKnownIssue: (issue: KnownIssue) => archiveEntity(archiveOptions, 'knownIssues', 'Known issue', 'KnownIssue', issue.title, issue, 'Known issue archived locally'),
    deleteKnownIssue: (issue: KnownIssue) => deleteEntity(archiveOptions, 'knownIssues', 'Known issue', 'KnownIssue', issue.title, issue, 'Known issue deleted locally'),
    archiveVendor: (vendor: Vendor) => archiveEntity(archiveOptions, 'vendors', 'Vendor', 'Vendor', vendor.name, vendor, 'Vendor archived locally'),
    deleteVendor: (vendor: Vendor) => deleteEntity(archiveOptions, 'vendors', 'Vendor', 'Vendor', vendor.name, vendor, 'Vendor deleted locally'),
    archiveLicense: (license: License) => archiveEntity(archiveOptions, 'licenses', 'License', 'License', license.name, license, 'License archived locally'),
    deleteLicense: (license: License) => deleteEntity(archiveOptions, 'licenses', 'License', 'License', license.name, license, 'License deleted locally'),
    archiveContract: (contract: Contract) => archiveEntity(archiveOptions, 'contracts', 'Contract', 'Contract', contract.name, contract, 'Contract archived locally'),
    deleteContract: (contract: Contract) => deleteEntity(archiveOptions, 'contracts', 'Contract', 'Contract', contract.name, contract, 'Contract deleted locally'),
    archiveNetworkObject: (networkObject: NetworkObject) => archiveEntity(archiveOptions, 'networkObjects', 'Network object', 'NetworkObject', networkObject.name, networkObject, 'Network object archived locally'),
    deleteNetworkObject: (networkObject: NetworkObject) => deleteEntity(archiveOptions, 'networkObjects', 'Network object', 'NetworkObject', networkObject.name, networkObject, 'Network object deleted locally'),
    archiveIpAddressRecord: (record: IpAddressRecord) => archiveEntity(archiveOptions, 'ipAddressRecords', 'Network object', 'IpAddressRecord', record.ipAddress, record, 'IP address record archived locally'),
    deleteIpAddressRecord: (record: IpAddressRecord) => deleteEntity(archiveOptions, 'ipAddressRecords', 'Network object', 'IpAddressRecord', record.ipAddress, record, 'IP address record deleted locally'),
    archiveRack: (rack: Rack) => archiveEntity(archiveOptions, 'racks', 'Rack', 'Rack', rack.name, rack, 'Rack archived locally'),
    deleteRack: (rack: Rack) => deleteEntity(archiveOptions, 'racks', 'Rack', 'Rack', rack.name, rack, 'Rack deleted locally'),
    archiveRackUnit: (unit: RackUnit) => archiveEntity(archiveOptions, 'rackUnits', 'Rack unit', 'RackUnit', unit.label || `U${unit.unit}`, unit, 'Rack unit archived locally'),
    deleteRackUnit: (unit: RackUnit) => deleteEntity(archiveOptions, 'rackUnits', 'Rack unit', 'RackUnit', unit.label || `U${unit.unit}`, unit, 'Rack unit deleted locally'),
  }
}

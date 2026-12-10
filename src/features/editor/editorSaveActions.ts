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
import { persistConvertedCaptureSave, persistEditorSave, type EditorSaveActionOptions } from './editorSaveHelpers'

export function buildEditorSaveActions({
  state,
  captureConversion,
  persistWithAudit,
  persistWithAudits,
  setActiveWorkspaceId,
  setCaptureConversion,
  setEditor,
}: EditorSaveActionOptions) {
  const saveOptions = { persistWithAudit, setEditor }
  const captureSaveOptions = { state, captureConversion, persistWithAudits, setCaptureConversion, setEditor }

  const saveWorkspaceForm = (workspace: Workspace) => {
    persistEditorSave(saveOptions, { data: state, collection: 'workspaces', item: workspace, entityType: 'Workspace', entityLabel: 'Workspace', entityName: workspace.name, workspaceId: workspace.id })
    setActiveWorkspaceId(workspace.id)
  }
  const saveSiteForm = (site: Site) => persistEditorSave(saveOptions, { data: state, collection: 'sites', item: site, entityType: 'Site', entityLabel: 'Site', entityName: site.name, workspaceId: site.workspaceId })
  const saveLocationForm = (location: Location) => persistEditorSave(saveOptions, { data: state, collection: 'locations', item: location, entityType: 'Location', entityLabel: 'Location', entityName: location.name, workspaceId: location.workspaceId })
  const saveAssetForm = (asset: Asset) => persistEditorSave(saveOptions, { data: state, collection: 'assets', item: asset, entityType: 'Asset', entityLabel: 'Asset', entityName: asset.name, workspaceId: asset.workspaceId })
  const saveUserForm = (user: User) => persistEditorSave(saveOptions, { data: state, collection: 'users', item: user, entityType: 'User', entityLabel: 'User', entityName: user.displayName, workspaceId: user.workspaceId })
  const saveServiceForm = (service: Service) => persistEditorSave(saveOptions, { data: state, collection: 'services', item: service, entityType: 'Service', entityLabel: 'Service', entityName: service.name, workspaceId: service.workspaceId })

  const saveProcedureForm = (procedure: Procedure) => {
    persistConvertedCaptureSave(captureSaveOptions, { data: state, collection: 'procedures', item: procedure, entityType: 'Procedure', entityLabel: 'Procedure', entityName: procedure.title, workspaceId: procedure.workspaceId }, 'procedure', `procedure ${procedure.title}`)
  }

  const saveKnownIssueForm = (issue: KnownIssue) => {
    persistConvertedCaptureSave(captureSaveOptions, { data: state, collection: 'knownIssues', item: issue, entityType: 'KnownIssue', entityLabel: 'Known issue', entityName: issue.title, workspaceId: issue.workspaceId }, 'knownIssue', `known issue ${issue.title}`)
  }

  const saveVendorForm = (vendor: Vendor) => persistEditorSave(saveOptions, { data: state, collection: 'vendors', item: vendor, entityType: 'Vendor', entityLabel: 'Vendor', entityName: vendor.name, workspaceId: vendor.workspaceId })
  const saveLicenseForm = (license: License) => persistEditorSave(saveOptions, { data: state, collection: 'licenses', item: license, entityType: 'License', entityLabel: 'License', entityName: license.name, workspaceId: license.workspaceId })
  const saveContractForm = (contract: Contract) => persistEditorSave(saveOptions, { data: state, collection: 'contracts', item: contract, entityType: 'Contract', entityLabel: 'Contract', entityName: contract.name, workspaceId: contract.workspaceId })
  const saveNetworkObjectForm = (networkObject: NetworkObject) => persistEditorSave(saveOptions, { data: state, collection: 'networkObjects', item: networkObject, entityType: 'NetworkObject', entityLabel: 'Network object', entityName: networkObject.name, workspaceId: networkObject.workspaceId })
  const saveIpAddressRecordForm = (record: IpAddressRecord) => persistEditorSave(saveOptions, { data: state, collection: 'ipAddressRecords', item: record, entityType: 'IpAddressRecord', entityLabel: 'IP address record', entityName: record.ipAddress, workspaceId: record.workspaceId })
  const saveRackForm = (rack: Rack) => persistEditorSave(saveOptions, { data: state, collection: 'racks', item: rack, entityType: 'Rack', entityLabel: 'Rack', entityName: rack.name, workspaceId: rack.workspaceId })
  const saveRackUnitForm = (unit: RackUnit) => persistEditorSave(saveOptions, { data: state, collection: 'rackUnits', item: unit, entityType: 'RackUnit', entityLabel: 'Rack unit', entityName: unit.label || `U${unit.unit}`, workspaceId: unit.workspaceId })

  return {
    saveWorkspaceForm,
    saveSiteForm,
    saveLocationForm,
    saveAssetForm,
    saveUserForm,
    saveServiceForm,
    saveProcedureForm,
    saveKnownIssueForm,
    saveVendorForm,
    saveLicenseForm,
    saveContractForm,
    saveNetworkObjectForm,
    saveIpAddressRecordForm,
    saveRackForm,
    saveRackUnitForm,
  }
}

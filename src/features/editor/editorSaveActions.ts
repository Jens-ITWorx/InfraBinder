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
import { syncPortLinks } from '../../lib/networkPorts'
import { movePlacedAssets } from '../../lib/placement'
import type { EntityCollection, LocalFirstData } from '../../types/dataContracts'
import { withNewerChanges } from './editorMutations'
import { persistConvertedCaptureSave, persistEditorSave, type EditorSaveActionOptions } from './editorSaveHelpers'

export function buildEditorSaveActions({
  state,
  editor,
  captureConversion,
  persistWithAudit,
  persistWithAudits,
  setActiveWorkspaceId,
  setCaptureConversion,
  setEditor,
  setTransientStatus,
}: EditorSaveActionOptions) {
  const saveOptions = { persistWithAudit, setEditor }
  const captureSaveOptions = { state, captureConversion, persistWithAudits, setCaptureConversion, setEditor }

  const current = <T extends { id: string }>(collection: EntityCollection, form: T) => withNewerChanges(state, collection, form, editor?.item)

  /** Another tab can delete the workspace while an editor is open; the text then stays in the editor. */
  const isReachable = (workspaceId: string) => {
    if (state.workspaces.some((workspace) => workspace.id === workspaceId)) return true
    setTransientStatus('Not saved: this workspace is no longer in this browser. Copy what you need before you close the editor.', 8000)
    return false
  }

  const save = <T extends { id: string; workspaceId: string }>(collection: EntityCollection, entityType: string, entityLabel: string, nameOf: (item: T) => string, prepare: (item: T) => LocalFirstData = () => state) => (form: T) => {
    if (!isReachable(form.workspaceId)) return
    const item = current(collection, form)
    persistEditorSave(saveOptions, { data: prepare(item), collection, item, entityType, entityLabel, entityName: nameOf(item), workspaceId: item.workspaceId })
  }

  const saveWorkspaceForm = (form: Workspace) => {
    if (editor?.mode === 'edit' && !isReachable(form.id)) return
    const workspace = current('workspaces', form)
    persistEditorSave(saveOptions, { data: state, collection: 'workspaces', item: workspace, entityType: 'Workspace', entityLabel: 'Workspace', entityName: workspace.name, workspaceId: workspace.id })
    setActiveWorkspaceId(workspace.id)
  }

  const saveProcedureForm = (form: Procedure) => {
    if (!isReachable(form.workspaceId)) return
    const procedure = current('procedures', form)
    persistConvertedCaptureSave(captureSaveOptions, { data: state, collection: 'procedures', item: procedure, entityType: 'Procedure', entityLabel: 'Procedure', entityName: procedure.title, workspaceId: procedure.workspaceId }, 'procedure', `procedure ${procedure.title}`)
  }

  const saveKnownIssueForm = (form: KnownIssue) => {
    if (!isReachable(form.workspaceId)) return
    const issue = current('knownIssues', form)
    persistConvertedCaptureSave(captureSaveOptions, { data: state, collection: 'knownIssues', item: issue, entityType: 'KnownIssue', entityLabel: 'Known issue', entityName: issue.title, workspaceId: issue.workspaceId }, 'knownIssue', `known issue ${issue.title}`)
  }

  return {
    saveWorkspaceForm,
    saveProcedureForm,
    saveKnownIssueForm,
    saveSiteForm: save<Site>('sites', 'Site', 'Site', (site) => site.name, (site) => movePlacedAssets(state, 'siteId', site)),
    saveLocationForm: save<Location>('locations', 'Location', 'Location', (location) => location.name, (location) => movePlacedAssets(state, 'locationId', location)),
    saveAssetForm: save<Asset>('assets', 'Asset', 'Asset', (asset) => asset.name),
    saveUserForm: save<User>('users', 'User', 'User', (user) => user.displayName),
    saveServiceForm: save<Service>('services', 'Service', 'Service', (service) => service.name),
    saveVendorForm: save<Vendor>('vendors', 'Vendor', 'Vendor', (vendor) => vendor.name),
    saveLicenseForm: save<License>('licenses', 'License', 'License', (license) => license.name),
    saveContractForm: save<Contract>('contracts', 'Contract', 'Contract', (contract) => contract.name),
    saveNetworkObjectForm: save<NetworkObject>('networkObjects', 'NetworkObject', 'Network object', (item) => item.name, (item) => ({ ...state, networkObjects: syncPortLinks(state.networkObjects, item) })),
    saveIpAddressRecordForm: save<IpAddressRecord>('ipAddressRecords', 'IpAddressRecord', 'IP address record', (record) => record.ipAddress),
    saveRackForm: save<Rack>('racks', 'Rack', 'Rack', (rack) => rack.name),
    saveRackUnitForm: save<RackUnit>('rackUnits', 'RackUnit', 'Rack unit', (unit) => unit.label || `U${unit.unit}`),
  }
}

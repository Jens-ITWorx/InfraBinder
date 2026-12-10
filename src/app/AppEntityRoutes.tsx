import { AssetsView } from '../features/assets/AssetsView'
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
  Service,
  Site,
  User,
  Vendor,
} from '../types'
import type { AppViewRouterProps } from './appViewRouterTypes'
import {
  KnownIssuesView,
  NetworkView,
  ProceduresView,
  ServicesView,
  SitesView,
  UsersView,
  VendorsRenewalsView,
} from './lazyViews'

export function renderEntityView(props: AppViewRouterProps) {
  const {
    view,
    data,
    activeWorkspace,
    scoped,
    attachmentHandlers,
    lifecycleHandlers,
    editorActions,
    workspaceActions,
    procedureRunActions,
    commandSnippetActions,
    objectFocus,
  } = props

  switch (view) {
    case 'assets':
      return <AssetsView workspace={activeWorkspace} data={data} assets={scoped.assets} tags={scoped.tags} focusObjectId={objectFocus?.objectType === 'Asset' ? objectFocus.objectId : undefined} onCreate={editorActions.createAsset} onEdit={editorActions.editAsset} onArchive={editorActions.archiveAsset} onDelete={editorActions.deleteAsset} onBulkArchive={workspaceActions.bulkArchiveAssets} onBulkMarkReviewed={workspaceActions.bulkMarkAssetsReviewed} onBulkAddTag={workspaceActions.bulkAddAssetTag} onBulkRemoveTag={workspaceActions.bulkRemoveAssetTag} lifecycle={lifecycleHandlers<Asset>('assets', 'Asset')} attachmentHandlers={attachmentHandlers} />
    case 'users':
      return <UsersView workspace={activeWorkspace} data={data} users={scoped.users} focusObjectId={objectFocus?.objectType === 'User' ? objectFocus.objectId : undefined} onCreate={editorActions.createUser} onEdit={editorActions.editUser} onArchive={editorActions.archiveUser} onDelete={editorActions.deleteUser} lifecycle={lifecycleHandlers<User>('users', 'User')} attachmentHandlers={attachmentHandlers} />
    case 'sites':
      return <SitesView workspace={activeWorkspace} data={data} sites={scoped.sites} locations={scoped.locations} focusObjectId={objectFocus?.objectType === 'Site' || objectFocus?.objectType === 'Location' ? objectFocus.objectId : undefined} onCreateSite={editorActions.createSite} onEditSite={editorActions.editSite} onArchiveSite={editorActions.archiveSite} onDeleteSite={editorActions.deleteSite} onCreateLocation={editorActions.createLocation} onEditLocation={editorActions.editLocation} onArchiveLocation={editorActions.archiveLocation} onDeleteLocation={editorActions.deleteLocation} siteLifecycle={lifecycleHandlers<Site>('sites', 'Site')} locationLifecycle={lifecycleHandlers<Location>('locations', 'Location')} attachmentHandlers={attachmentHandlers} />
    case 'network':
      return <NetworkView workspace={activeWorkspace} data={data} networkObjects={scoped.networkObjects} ipAddressRecords={scoped.ipAddressRecords} racks={scoped.racks} rackUnits={scoped.rackUnits} objectFocus={objectFocus?.objectType === 'Network' || objectFocus?.objectType === 'Rack' ? objectFocus : undefined} onCreate={editorActions.createNetworkObject} onEdit={editorActions.editNetworkObject} onArchive={editorActions.archiveNetworkObject} onDelete={editorActions.deleteNetworkObject} onCreateIpRecord={editorActions.createIpAddressRecord} onEditIpRecord={editorActions.editIpAddressRecord} onArchiveIpRecord={editorActions.archiveIpAddressRecord} onDeleteIpRecord={editorActions.deleteIpAddressRecord} onCreateRack={editorActions.createRack} onEditRack={editorActions.editRack} onArchiveRack={editorActions.archiveRack} onDeleteRack={editorActions.deleteRack} onCreateRackUnit={editorActions.createRackUnit} onEditRackUnit={editorActions.editRackUnit} onArchiveRackUnit={editorActions.archiveRackUnit} onImportCsv={editorActions.importNetworkCsv} lifecycle={lifecycleHandlers<NetworkObject>('networkObjects', 'NetworkObject')} ipRecordLifecycle={lifecycleHandlers<IpAddressRecord>('ipAddressRecords', 'IpAddressRecord')} rackLifecycle={lifecycleHandlers<Rack>('racks', 'Rack')} attachmentHandlers={attachmentHandlers} />
    case 'services':
      return <ServicesView workspace={activeWorkspace} data={data} services={scoped.services} focusObjectId={objectFocus?.objectType === 'Service' ? objectFocus.objectId : undefined} onCreate={editorActions.createService} onEdit={editorActions.editService} onArchive={editorActions.archiveService} onDelete={editorActions.deleteService} lifecycle={lifecycleHandlers<Service>('services', 'Service')} attachmentHandlers={attachmentHandlers} />
    case 'procedures':
      return <ProceduresView workspace={activeWorkspace} data={data} procedures={scoped.procedures} runs={scoped.procedureRuns} commandSnippets={scoped.commandSnippets} focusObjectId={objectFocus?.objectType === 'Procedure' ? objectFocus.objectId : undefined} onCreate={editorActions.createProcedure} onEdit={editorActions.editProcedure} onArchive={editorActions.archiveProcedure} onDelete={editorActions.deleteProcedure} lifecycle={lifecycleHandlers<Procedure>('procedures', 'Procedure')} attachmentHandlers={attachmentHandlers} procedureRunHandlers={procedureRunActions} commandSnippetHandlers={commandSnippetActions} />
    case 'known-issues':
      return <KnownIssuesView workspace={activeWorkspace} data={data} issues={scoped.knownIssues} focusObjectId={objectFocus?.objectType === 'Known Issue' ? objectFocus.objectId : undefined} onCreate={editorActions.createKnownIssue} onEdit={editorActions.editKnownIssue} onArchive={editorActions.archiveKnownIssue} onDelete={editorActions.deleteKnownIssue} lifecycle={lifecycleHandlers<KnownIssue>('knownIssues', 'KnownIssue')} attachmentHandlers={attachmentHandlers} />
    case 'vendors-renewals':
      return <VendorsRenewalsView workspace={activeWorkspace} data={data} scoped={scoped} objectFocus={objectFocus?.objectType === 'Vendor' || objectFocus?.objectType === 'License' || objectFocus?.objectType === 'Contract' ? objectFocus : undefined} onCreateVendor={editorActions.createVendor} onEditVendor={editorActions.editVendor} onArchiveVendor={editorActions.archiveVendor} onDeleteVendor={editorActions.deleteVendor} onCreateLicense={editorActions.createLicense} onEditLicense={editorActions.editLicense} onArchiveLicense={editorActions.archiveLicense} onDeleteLicense={editorActions.deleteLicense} onCreateContract={editorActions.createContract} onEditContract={editorActions.editContract} onArchiveContract={editorActions.archiveContract} onDeleteContract={editorActions.deleteContract} vendorLifecycle={lifecycleHandlers<Vendor>('vendors', 'Vendor')} licenseLifecycle={lifecycleHandlers<License>('licenses', 'License')} contractLifecycle={lifecycleHandlers<Contract>('contracts', 'Contract')} attachmentHandlers={attachmentHandlers} />
    default:
      return null
  }
}

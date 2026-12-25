import { AssetForm } from './AssetEditorForm'
import { ContractForm, LicenseForm, VendorForm } from './CommercialEntityForms'
import { IpAddressRecordForm, NetworkObjectForm, RackForm, RackUnitForm } from './InfrastructureEntityForms'
import { KnownIssueForm, ProcedureForm } from './KnowledgeEditorForms'
import { ServiceForm, UserForm } from './SupportContextForms'
import { LocationForm, SiteForm, WorkspaceForm } from './WorkspaceLocationForms'
import type { EntityEditorModalProps } from './editorModalTypes'

export function EntityEditorModal({
  editor,
  workspace,
  data,
  scoped,
  onClose,
  onSaveWorkspace,
  onSaveSite,
  onSaveLocation,
  onSaveAsset,
  onSaveUser,
  onSaveService,
  onSaveProcedure,
  onSaveKnownIssue,
  onSaveVendor,
  onSaveLicense,
  onSaveContract,
  onSaveNetworkObject,
  onSaveIpAddressRecord,
  onSaveRack,
  onSaveRackUnit,
}: EntityEditorModalProps) {
  const context = { workspace, data, scoped, onClose }

  switch (editor.type) {
    case 'workspace':
      return <WorkspaceForm mode={editor.mode} item={editor.item} onClose={onClose} onSave={onSaveWorkspace} />
    case 'site':
      return <SiteForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveSite} />
    case 'location':
      return <LocationForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveLocation} />
    case 'asset':
      return <AssetForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveAsset} />
    case 'user':
      return <UserForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveUser} />
    case 'service':
      return <ServiceForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveService} />
    case 'procedure':
      return <ProcedureForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveProcedure} />
    case 'knownIssue':
      return <KnownIssueForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveKnownIssue} />
    case 'vendor':
      return <VendorForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveVendor} />
    case 'license':
      return <LicenseForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveLicense} />
    case 'contract':
      return <ContractForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveContract} />
    case 'networkObject':
      return <NetworkObjectForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveNetworkObject} />
    case 'ipAddressRecord':
      return <IpAddressRecordForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveIpAddressRecord} />
    case 'rack':
      return <RackForm mode={editor.mode} item={editor.item} {...context} onSave={onSaveRack} />
    case 'rackUnit':
      return <RackUnitForm mode={editor.mode} item={editor.item} rackId={editor.rackId} {...context} onSave={onSaveRackUnit} />
  }
}

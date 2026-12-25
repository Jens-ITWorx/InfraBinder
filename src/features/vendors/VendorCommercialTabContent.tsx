import type { Contract, License, Vendor, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { ObjectFocus } from '../../lib/objectFocus'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { EmptyState } from '../../components/panels/EmptyState'
import { ContractCard, LicenseCard, VendorCard } from './VendorCommercialCards'
import type { VendorRenewalTab } from './VendorRenewalChrome'

export function VendorCommercialTabContent({
  tab,
  onCreate,
  workspace,
  data,
  scoped,
  objectFocus,
  onEditVendor,
  onArchiveVendor,
  onDeleteVendor,
  onEditLicense,
  onArchiveLicense,
  onDeleteLicense,
  onEditContract,
  onArchiveContract,
  onDeleteContract,
  vendorLifecycle,
  licenseLifecycle,
  contractLifecycle,
  attachmentHandlers,
}: {
  tab: Exclude<VendorRenewalTab, 'renewals'>
  onCreate: Record<Exclude<VendorRenewalTab, 'renewals'>, () => void>
  workspace: Workspace
  data: LocalFirstData
  scoped: ScopedWorkspaceData
  objectFocus?: ObjectFocus
  onEditVendor: (vendor: Vendor) => void
  onArchiveVendor: (vendor: Vendor) => void
  onDeleteVendor: (vendor: Vendor) => void
  onEditLicense: (license: License) => void
  onArchiveLicense: (license: License) => void
  onDeleteLicense: (license: License) => void
  onEditContract: (contract: Contract) => void
  onArchiveContract: (contract: Contract) => void
  onDeleteContract: (contract: Contract) => void
  vendorLifecycle: LifecycleHandlers<Vendor>
  licenseLifecycle: LifecycleHandlers<License>
  contractLifecycle: LifecycleHandlers<Contract>
  attachmentHandlers: AttachmentHandlers
}) {
  if (tab === 'vendors') {
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        {scoped.vendors.map((vendor) => <VendorCard key={vendor.id} vendor={vendor} focused={objectFocus?.objectId === vendor.id} data={data} workspace={workspace} onEdit={onEditVendor} onArchive={onArchiveVendor} onDelete={onDeleteVendor} lifecycle={vendorLifecycle} attachmentHandlers={attachmentHandlers} />)}
        {!scoped.vendors.length && <EmptyState text="No vendors documented yet. Add vendor support metadata so escalations do not start from zero." action={<button type="button" className="ib-primary-button" onClick={onCreate.vendors}>Add vendor</button>} />}
      </div>
    )
  }

  if (tab === 'licenses') {
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        {scoped.licenses.map((license) => <LicenseCard key={license.id} license={license} focused={objectFocus?.objectId === license.id} data={data} workspace={workspace} onEdit={onEditLicense} onArchive={onArchiveLicense} onDelete={onDeleteLicense} lifecycle={licenseLifecycle} attachmentHandlers={attachmentHandlers} />)}
        {!scoped.licenses.length && <EmptyState text="No licenses documented yet. Add subscription metadata, renewal dates and scope without storing license keys." action={<button type="button" className="ib-primary-button" onClick={onCreate.licenses}>Add license</button>} />}
      </div>
    )
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {scoped.contracts.map((contract) => <ContractCard key={contract.id} contract={contract} focused={objectFocus?.objectId === contract.id} data={data} workspace={workspace} onEdit={onEditContract} onArchive={onArchiveContract} onDelete={onDeleteContract} lifecycle={contractLifecycle} attachmentHandlers={attachmentHandlers} />)}
      {!scoped.contracts.length && <EmptyState text="No contracts documented yet. Add support, warranty or subscription contracts with dates and linked services." action={<button type="button" className="ib-primary-button" onClick={onCreate.contracts}>Add contract</button>} />}
    </div>
  )
}

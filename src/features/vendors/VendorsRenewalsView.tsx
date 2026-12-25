import { useEffect, useState } from 'react'
import type { Contract, License, Vendor, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import {
  buildRenewalCalendarCsv,
  buildRenewalCalendarMarkdown,
  buildRenewalCalendarSummary,
  filterRenewalCalendar,
  type RenewalCalendarWindow,
} from '../../lib/vendors'
import { vendorTabForFocus, type ObjectFocus } from '../../lib/objectFocus'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { PageHeader } from '../../components/panels/PageHeader'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { RenewalCalendarPanel } from './RenewalCalendarPanel'
import {
  VendorCommercialTabContent,
  VendorCreateActions,
  VendorRenewalStats,
  VendorRenewalTabs,
  type VendorRenewalTab,
} from './VendorsRenewalsSections'

export function VendorsRenewalsView({
  workspace,
  data,
  scoped,
  onCreateVendor,
  onEditVendor,
  onArchiveVendor,
  onDeleteVendor,
  onCreateLicense,
  onEditLicense,
  onArchiveLicense,
  onDeleteLicense,
  onCreateContract,
  onEditContract,
  onArchiveContract,
  onDeleteContract,
  vendorLifecycle,
  licenseLifecycle,
  contractLifecycle,
  attachmentHandlers,
  objectFocus,
}: {
  workspace: Workspace
  data: LocalFirstData
  scoped: ScopedWorkspaceData
  onCreateVendor: () => void
  onEditVendor: (vendor: Vendor) => void
  onArchiveVendor: (vendor: Vendor) => void
  onDeleteVendor: (vendor: Vendor) => void
  onCreateLicense: () => void
  onEditLicense: (license: License) => void
  onArchiveLicense: (license: License) => void
  onDeleteLicense: (license: License) => void
  onCreateContract: () => void
  onEditContract: (contract: Contract) => void
  onArchiveContract: (contract: Contract) => void
  onDeleteContract: (contract: Contract) => void
  vendorLifecycle: LifecycleHandlers<Vendor>
  licenseLifecycle: LifecycleHandlers<License>
  contractLifecycle: LifecycleHandlers<Contract>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}) {
  const [tab, setTab] = useState<VendorRenewalTab>('vendors')
  const [renewalWindow, setRenewalWindow] = useState<RenewalCalendarWindow>('all')
  useEffect(() => {
    const focusTab = vendorTabForFocus(objectFocus)
    if (focusTab) setTab(focusTab)
  }, [objectFocus])
  const renewals = filterRenewalCalendar(data, workspace.id, { window: renewalWindow })
  const renewalSummary = buildRenewalCalendarSummary(data, workspace.id)
  const exportRenewalMarkdown = () => {
    downloadTextFile(`${safeFilename(workspace.name)}-renewal-calendar.md`, buildRenewalCalendarMarkdown(data, workspace.id, workspace.name), 'text/markdown;charset=utf-8')
  }
  const exportRenewalCsv = () => {
    downloadTextFile(`${safeFilename(workspace.name)}-renewal-calendar.csv`, buildRenewalCalendarCsv(data, workspace.id), 'text/csv;charset=utf-8')
  }
  return (
    <section>
      <PageHeader
        title="Vendors & Renewals"
        description={`Commercial support metadata, licenses and contracts inside ${workspace.name}. No license keys or credentials are stored.`}
        action={<VendorCreateActions onCreateVendor={onCreateVendor} onCreateLicense={onCreateLicense} onCreateContract={onCreateContract} />}
      />
      <VendorRenewalStats scoped={scoped} renewalAttention={renewalSummary.actionRequired} renewalUrgent={renewalSummary.urgent} />
      <VendorRenewalTabs tab={tab} onTabChange={setTab} counts={{ vendors: scoped.vendors.length, licenses: scoped.licenses.length, contracts: scoped.contracts.length, renewals: renewalSummary.total }} />
      {tab !== 'renewals' && <VendorCommercialTabContent tab={tab} onCreate={{ vendors: onCreateVendor, licenses: onCreateLicense, contracts: onCreateContract }} workspace={workspace} data={data} scoped={scoped} objectFocus={objectFocus} onEditVendor={onEditVendor} onArchiveVendor={onArchiveVendor} onDeleteVendor={onDeleteVendor} onEditLicense={onEditLicense} onArchiveLicense={onArchiveLicense} onDeleteLicense={onDeleteLicense} onEditContract={onEditContract} onArchiveContract={onArchiveContract} onDeleteContract={onDeleteContract} vendorLifecycle={vendorLifecycle} licenseLifecycle={licenseLifecycle} contractLifecycle={contractLifecycle} attachmentHandlers={attachmentHandlers} />}
      {tab === 'renewals' && (
        <RenewalCalendarPanel
          workspaceName={workspace.name}
          renewalWindow={renewalWindow}
          renewals={renewals}
          renewalSummary={renewalSummary}
          onRenewalWindowChange={setRenewalWindow}
          onExportMarkdown={exportRenewalMarkdown}
          onExportCsv={exportRenewalCsv}
        />
      )}
    </section>
  )
}

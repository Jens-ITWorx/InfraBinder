import { AlertTriangle, BriefcaseBusiness, Clipboard, FileText, Plus } from 'lucide-react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import { ActionButton, StatCard } from '../../components/panels/FeatureCard'
import { CircularMetric } from '../../components/panels/CircularMetric'

export type VendorRenewalTab = 'vendors' | 'licenses' | 'contracts' | 'renewals'

export function VendorCreateActions({
  onCreateVendor,
  onCreateLicense,
  onCreateContract,
}: {
  onCreateVendor: () => void
  onCreateLicense: () => void
  onCreateContract: () => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton className="flex-1 gap-2 sm:flex-none" onClick={onCreateVendor}><Plus size={15} /> Vendor</ActionButton>
      <ActionButton className="flex-1 gap-2 sm:flex-none" onClick={onCreateLicense}><Plus size={15} /> License</ActionButton>
      <ActionButton variant="primary" className="flex-1 gap-2 sm:flex-none" onClick={onCreateContract}><Plus size={15} /> Contract</ActionButton>
    </div>
  )
}

export function VendorRenewalStats({
  scoped,
  renewalAttention,
}: {
  scoped: ScopedWorkspaceData
  renewalAttention: number
}) {
  const totalCommercialRecords = scoped.licenses.length + scoped.contracts.length
  const renewalReadiness = totalCommercialRecords ? ((totalCommercialRecords - Math.min(renewalAttention, totalCommercialRecords)) / totalCommercialRecords) * 100 : 100
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
      <div className="ib-card flex items-center justify-center p-3"><CircularMetric value={renewalReadiness} label="Renewal ready" detail={`${renewalAttention} require attention`} tone={renewalAttention ? 'amber' : 'emerald'} size="sm" /></div>
      <StatCard label="Vendors" value={scoped.vendors.length} icon={BriefcaseBusiness} />
      <StatCard label="Licenses" value={scoped.licenses.length} icon={FileText} />
      <StatCard label="Contracts" value={scoped.contracts.length} icon={Clipboard} />
      <StatCard label="Renewal attention" value={renewalAttention} icon={AlertTriangle} tone={renewalAttention ? 'amber' : 'green'} />
    </div>
  )
}

export function VendorRenewalTabs({
  tab,
  onTabChange,
}: {
  tab: VendorRenewalTab
  onTabChange: (tab: VendorRenewalTab) => void
}) {
  return (
    <div className="ib-segmented-tabs -mx-1 mb-5 snap-x sm:mx-0">
      {[
        ['vendors', 'Vendors'],
        ['licenses', 'Licenses'],
        ['contracts', 'Contracts'],
        ['renewals', 'Renewals'],
      ].map(([id, label]) => (
        <button key={id} className={`shrink-0 snap-start whitespace-nowrap rounded-md px-3 py-2 text-[12px] font-semibold ${tab === id ? 'bg-[#4f46e5] text-white' : 'text-[#696878] hover:bg-[#f4f2fd]'}`} onClick={() => onTabChange(id as VendorRenewalTab)}>
          {label}
        </button>
      ))}
    </div>
  )
}

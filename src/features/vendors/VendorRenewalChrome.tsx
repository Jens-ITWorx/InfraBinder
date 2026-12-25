import { Plus } from 'lucide-react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import { ActionButton } from '../../components/panels/FeatureCard'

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
  renewalUrgent,
}: {
  scoped: ScopedWorkspaceData
  /** Expired, due within 90 days or without a date: the planning window. */
  renewalAttention: number
  /** Expired or due within 30 days: the number the attention model and navigation show. */
  renewalUrgent: number
}) {
  const totalCommercialRecords = scoped.licenses.length + scoped.contracts.length
  const renewalReadiness = totalCommercialRecords ? ((totalCommercialRecords - Math.min(renewalAttention, totalCommercialRecords)) / totalCommercialRecords) * 100 : 100
  // Record counts live on the tabs below; this strip only carries the renewal signal.
  return (
    <dl className="ib-signal-strip mb-5" data-testid="vendor-renewal-signal">
      <div title="Share of licenses and contracts outside the 90-day renewal window">
        <dt>Renewal ready</dt>
        <dd>{totalCommercialRecords ? `${Math.round(renewalReadiness)}%` : '—'}</dd>
      </div>
      <div data-tone={renewalUrgent ? 'warning' : undefined} title="Expired or due within 30 days; the same count as the navigation and the overview">
        <dt>Urgent · 30 days</dt>
        <dd>{renewalUrgent}</dd>
      </div>
      <div title="Expired, due within 90 days or without a renewal date">
        <dt>90-day window</dt>
        <dd>{renewalAttention}</dd>
      </div>
    </dl>
  )
}

export function VendorRenewalTabs({
  tab,
  onTabChange,
  counts,
}: {
  tab: VendorRenewalTab
  onTabChange: (tab: VendorRenewalTab) => void
  counts?: Partial<Record<VendorRenewalTab, number>>
}) {
  return (
    <div className="ib-segmented-tabs -mx-1 mb-5 snap-x sm:mx-0">
      {[
        ['vendors', 'Vendors'],
        ['licenses', 'Licenses'],
        ['contracts', 'Contracts'],
        ['renewals', 'Renewals'],
      ].map(([id, label]) => (
        <button key={id} type="button" className="ib-tab shrink-0 snap-start whitespace-nowrap px-3 py-2 text-[13px]" aria-pressed={tab === id} onClick={() => onTabChange(id as VendorRenewalTab)} aria-label={label}>
          {label}
          {counts?.[id as VendorRenewalTab] !== undefined ? <span aria-hidden="true" className="ml-2 font-mono text-[11px] font-normal opacity-70">{counts[id as VendorRenewalTab]}</span> : null}
        </button>
      ))}
    </div>
  )
}

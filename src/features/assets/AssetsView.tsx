import { Box, HardDrive, Laptop, Layers, Network, Printer, Server, SlidersHorizontal } from 'lucide-react'
import { DomainMark } from '../../components/domain/DomainMark'
import { useEffect, useMemo, useState } from 'react'
import type { Asset, Tag, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { ObjectFocus } from '../../lib/objectFocus'
import { getLocationName, getSiteName } from '../../lib/workspaceSelectors'
import { EmptyState } from '../../components/panels/EmptyState'
import {
  ObjectRow,
  SplitObjectView,
  type ObjectListGroup,
} from '../../components/objectDetail/ObjectDetailPrimitives'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { AssetBulkActions } from './AssetBulkActions'
import { AssetDetail } from './AssetDetail'
import { useObjectFocus } from '../shared/useObjectFocus'

export function AssetsView({
  workspace,
  data,
  assets,
  tags,
  onCreate,
  onEdit,
  onArchive,
  onDelete,
  onBulkArchive,
  onBulkMarkReviewed,
  onBulkAddTag,
  onBulkRemoveTag,
  lifecycle,
  attachmentHandlers,
  objectFocus,
}: {
  workspace: Workspace
  data: LocalFirstData
  assets: Asset[]
  tags: Tag[]
  onCreate: () => void
  onEdit: (asset: Asset) => void
  onArchive: (asset: Asset) => void
  onDelete: (asset: Asset) => void
  onBulkArchive: (ids: string[]) => void
  onBulkMarkReviewed: (ids: string[]) => void
  onBulkAddTag: (ids: string[], tagId: string) => void
  onBulkRemoveTag: (ids: string[], tagId: string) => void
  lifecycle: LifecycleHandlers<Asset>
  attachmentHandlers: AttachmentHandlers
  objectFocus?: ObjectFocus
}) {
  const [selectedId, setSelectedId] = useState(assets[0]?.id ?? '')
  const [bulkIds, setBulkIds] = useState<string[]>([])
  const [bulkTagId, setBulkTagId] = useState(tags[0]?.id ?? '')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [siteFilter, setSiteFilter] = useState('all')
  const typeOptions = useMemo(() => uniqueSorted(assets.map((asset) => asset.assetType)), [assets])
  const siteOptions = useMemo(() => uniqueSorted(assets.map((asset) => asset.siteId).filter(Boolean).map((siteId) => getSiteName(data, siteId))), [assets, data])
  const filteredAssets = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return assets.filter((asset) => {
      const siteName = getSiteName(data, asset.siteId)
      const locationName = getLocationName(data, asset.locationId)
      const matchesQuery = !normalizedQuery || [
        asset.name,
        asset.assetType,
        asset.brand,
        asset.model,
        asset.serialNumber,
        asset.assetTag,
        asset.status,
        asset.ipAddress,
        asset.macAddress,
        asset.notes,
        siteName,
        locationName,
      ].some((value) => value.toLowerCase().includes(normalizedQuery))
      return matchesQuery
        && (categoryFilter === 'all' || assetCategory(asset.assetType) === categoryFilter)
        && (typeFilter === 'all' || asset.assetType === typeFilter)
        && (statusFilter === 'all' || asset.status === statusFilter)
        && (siteFilter === 'all' || siteName === siteFilter)
    })
  }, [assets, categoryFilter, data, query, siteFilter, statusFilter, typeFilter])
  const filtersActive = query.trim() || categoryFilter !== 'all' || typeFilter !== 'all' || statusFilter !== 'all' || siteFilter !== 'all'
  const groups = useMemo(() => assetListGroups(filteredAssets), [filteredAssets])
  const selected = filteredAssets.find((asset) => asset.id === selectedId) ?? filteredAssets[0] ?? (filtersActive ? undefined : assets[0])
  useEffect(() => {
    if (filteredAssets.length && !filteredAssets.some((asset) => asset.id === selectedId)) setSelectedId(filteredAssets[0].id)
  }, [filteredAssets, selectedId])
  // A bulk change never touches assets that the filter hides.
  const visibleBulkIds = useMemo(() => filteredAssets.filter((asset) => bulkIds.includes(asset.id)).map((asset) => asset.id), [filteredAssets, bulkIds])
  const toggleBulk = (id: string) => setBulkIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])
  const clearFilters = () => {
    setQuery('')
    setCategoryFilter('all')
    setTypeFilter('all')
    setStatusFilter('all')
    setSiteFilter('all')
  }
  // After the effect above, which would otherwise put the selection back on the first visible asset.
  useObjectFocus(objectFocus, assets, (id) => {
    setSelectedId(id)
    clearFilters()
  })
  return (
    <section className="ib-assets-view">
      <SplitObjectView
        title="Assets"
        description={`Assets, devices and infrastructure objects inside ${workspace.name}.`}
        list={filteredAssets}
        listGroups={groups}
        listSummary={`${filteredAssets.length} of ${assets.length} assets`}
        wideList
        pageTools={(
          <AssetBulkActions
            workspace={workspace}
            assets={filteredAssets}
            tags={tags}
            selectedIds={visibleBulkIds}
            bulkTagId={bulkTagId}
            open={bulkOpen}
            onSelectedIdsChange={setBulkIds}
            onBulkTagIdChange={setBulkTagId}
            onOpenChange={setBulkOpen}
            onBulkArchive={onBulkArchive}
            onBulkMarkReviewed={onBulkMarkReviewed}
            onBulkAddTag={onBulkAddTag}
            onBulkRemoveTag={onBulkRemoveTag}
          />
        )}
        listColumnHeader={(
          <div className="grid grid-cols-[minmax(140px,1.4fr)_minmax(110px,0.8fr)_minmax(110px,0.8fr)_96px] gap-2 py-2 pl-[3.75rem] pr-2">
            {['Asset', 'Location', 'IP address', 'Status'].map((label) => <span key={label} className="ib-metadata text-xs font-semibold uppercase tracking-[0.06em] text-slate-600">{label}</span>)}
          </div>
        )}
        emptyListText={filtersActive ? 'No assets match the active filters.' : 'No assets documented yet.'}
        listControls={(
          <div className="space-y-3">
            <label className="block">
              <span className="sr-only">Find asset</span>
              <input
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name, tag, IP, serial, site..."
                aria-label="Filter assets"
              />
            </label>
            <details className="group rounded-md border border-slate-200 bg-slate-50">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-xs font-semibold text-slate-700">
                <span className="flex items-center gap-2"><SlidersHorizontal size={14} /> Refine results</span>
                <span className="font-normal text-slate-500">{[categoryFilter, typeFilter, statusFilter, siteFilter].filter((value) => value !== 'all').length || 'Optional'}</span>
              </summary>
              <div className="grid gap-2 border-t border-slate-200 p-3 sm:grid-cols-2 xl:grid-cols-4">
                <FilterSelect label="Category" value={categoryFilter} onChange={setCategoryFilter} options={assetCategoryDefinitions.map((definition) => definition.id)} allLabel="All categories" format={formatCategory} />
                <FilterSelect label="Type" value={typeFilter} onChange={setTypeFilter} options={typeOptions} allLabel="All types" />
                <FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={['in_use', 'stock', 'maintenance', 'decommissioned']} allLabel="All statuses" format={formatStatus} />
                <FilterSelect label="Site" value={siteFilter} onChange={setSiteFilter} options={siteOptions} allLabel="All sites" />
              </div>
            </details>
            {filtersActive && <button className="text-left text-xs font-medium text-indigo-700 hover:text-indigo-900" onClick={clearFilters}>Clear search and filters</button>}
          </div>
        )}
        selectedId={selected?.id}
        getId={(asset) => asset.id}
        renderRow={(asset) => (
          <div className="ib-asset-row group flex items-start" data-selected={asset.id === selected?.id} data-picking={bulkOpen || bulkIds.includes(asset.id)}>
            {/* The mark makes way for the checkbox on hover, focus or while selecting. */}
            <span className="ib-asset-pick">
              <DomainMark domain="asset" icon={assetCategoryIcons[assetCategory(asset.assetType)]} />
              <input
                className="h-4 w-4 rounded border-slate-300"
                type="checkbox"
                checked={bulkIds.includes(asset.id)}
                onClick={(event) => event.stopPropagation()}
                onChange={() => toggleBulk(asset.id)}
                aria-label={`Select ${asset.name}`}
              />
            </span>
            <div className="min-w-0 flex-1 xl:hidden">
              <ObjectRow title={asset.name} meta={`${asset.assetType} - ${getSiteName(data, asset.siteId)} / ${getLocationName(data, asset.locationId)}${asset.ipAddress ? ` - ${asset.ipAddress}` : ''}`} badge={formatStatus(asset.status)} quality={asset.qualityScore} selected={asset.id === selected?.id} />
            </div>
            <div className="hidden min-w-0 flex-1 grid-cols-[minmax(140px,1.4fr)_minmax(110px,0.8fr)_minmax(110px,0.8fr)_96px] gap-2 py-3 pr-2 xl:grid">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-slate-900">{asset.name}</div>
                <div className="mt-1 truncate text-xs text-slate-500" title={asset.assetTag || 'No asset tag'}>{asset.assetType}</div>
              </div>
              <div className="min-w-0 text-xs leading-5 text-slate-700">
                <div className="truncate">{getSiteName(data, asset.siteId)}</div>
                <div className="truncate text-slate-500">{getLocationName(data, asset.locationId)}</div>
              </div>
              <div className="ib-metadata truncate pt-0.5 text-xs text-slate-700">{asset.ipAddress || '—'}</div>
              <div className="pt-0.5 text-xs text-slate-600"><span className="ib-state" data-state={asset.status === 'in_use' ? 'ok' : asset.status === 'maintenance' ? 'watch' : undefined}>{statusLabel(asset.status)}</span></div>
            </div>
          </div>
        )}
        onSelect={setSelectedId}
        onAdd={onCreate}
        detail={selected ? <AssetDetail asset={selected} data={data} onEdit={onEdit} onArchive={onArchive} onDelete={onDelete} lifecycle={lifecycle} attachmentHandlers={attachmentHandlers} /> : <EmptyState
          text={filtersActive ? 'No asset matches the active filters. Clear filters or broaden the search to select an asset.' : 'No assets documented yet. Add infrastructure devices here so generated handovers have concrete support context.'}
          action={filtersActive
            ? <button type="button" className="ib-secondary-button" onClick={clearFilters}>Clear filters</button>
            : <button type="button" className="ib-primary-button" onClick={onCreate}>Add asset</button>}
        />}
      />
    </section>
  )
}

function FilterSelect({
  label,
  value,
  options,
  allLabel,
  format = (option) => option,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  allLabel: string
  format?: (option: string) => string
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className="ib-metadata text-xs font-medium uppercase tracking-[0.06em] text-slate-600">{label}</span>
      <select
        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="all">{allLabel}</option>
        {options.map((option) => <option key={option} value={option}>{format(option)}</option>)}
      </select>
    </label>
  )
}

function assetListGroups(assets: Asset[]): ObjectListGroup<Asset>[] {
  return assetCategoryDefinitions.map((definition) => ({
    ...definition,
    items: assets.filter((asset) => assetCategory(asset.assetType) === definition.id),
  }))
}

const assetCategoryIcons: Record<string, typeof Server> = { core: Server, storage: HardDrive, network: Network, endpoints: Laptop, print: Printer, software: Layers, other: Box }

const assetCategoryDefinitions = [
  { id: 'core', title: 'Core infrastructure', description: 'Servers, storage, virtualization hosts and platform systems.' },
  { id: 'storage', title: 'Storage & virtualization', description: 'Storage pools, VM records and platform capacity objects.' },
  { id: 'network', title: 'Network & edge', description: 'Switches, firewalls, access points and connectivity hardware.' },
  { id: 'endpoints', title: 'End-user devices', description: 'Laptops, workstations, docks, monitors and user-facing equipment.' },
  { id: 'print', title: 'Print & peripherals', description: 'Printers, label printers and operational peripherals.' },
  { id: 'software', title: 'Service anchors', description: 'Application anchors kept only when they clarify relations, runbooks or handovers.' },
  { id: 'other', title: 'Other assets', description: 'Documented assets that do not fit the standard categories yet.' },
]

function assetCategory(assetType: string) {
  const value = assetType.toLowerCase()
  if (/switch|firewall|router|access point|wifi|ssid|network|patch|gateway/.test(value)) return 'network'
  if (/storage|nas|san|pool|array|vm|virtual machine/.test(value)) return 'storage'
  if (/server|unraid|hypervisor|host|ups/.test(value)) return 'core'
  if (/virtual|container|docker|appliance|service/.test(value)) return 'software'
  if (/laptop|desktop|workstation|dock|monitor|phone|tablet|client/.test(value)) return 'endpoints'
  if (/printer|label|scanner|peripheral/.test(value)) return 'print'
  return 'other'
}

function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

function statusLabel(status: string) {
  const label = formatStatus(status)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function formatCategory(category: string) {
  return assetCategoryDefinitions.find((definition) => definition.id === category)?.title ?? category
}

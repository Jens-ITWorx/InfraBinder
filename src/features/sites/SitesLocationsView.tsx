import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Building2, MapPin, Plus, Search, X } from 'lucide-react'
import type { Location, Site, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { getSiteName } from '../../lib/workspaceSelectors'
import { EmptyState } from '../../components/panels/EmptyState'
import { CollectionInsights } from '../../components/panels/CollectionInsights'
import { PageHeader } from '../../components/panels/PageHeader'
import { QualityBar } from '../../components/panels/QualityBar'
import type { AttachmentHandlers, LifecycleHandlers } from '../../types/viewContracts'
import { LocationDetail, SiteDetail } from './SiteLocationDetails'

export function SitesView({
  workspace,
  data,
  sites,
  locations,
  onCreateSite,
  onEditSite,
  onArchiveSite,
  onDeleteSite,
  onCreateLocation,
  onEditLocation,
  onArchiveLocation,
  onDeleteLocation,
  siteLifecycle,
  locationLifecycle,
  attachmentHandlers,
  focusObjectId,
}: {
  workspace: Workspace
  data: LocalFirstData
  sites: Site[]
  locations: Location[]
  onCreateSite: () => void
  onEditSite: (site: Site) => void
  onArchiveSite: (site: Site) => void
  onDeleteSite: (site: Site) => void
  onCreateLocation: () => void
  onEditLocation: (location: Location) => void
  onArchiveLocation: (location: Location) => void
  onDeleteLocation: (location: Location) => void
  siteLifecycle: LifecycleHandlers<Site>
  locationLifecycle: LifecycleHandlers<Location>
  attachmentHandlers: AttachmentHandlers
  focusObjectId?: string
}) {
  const list = useMemo(() => [
    ...sites.map((site) => ({ id: site.id, type: 'site' as const, title: site.name, meta: `${site.type} - ${site.address || 'No address'}`, quality: site.qualityScore ?? 0, item: site })),
    ...locations.map((location) => ({ id: location.id, type: 'location' as const, title: location.name, meta: `${location.type || 'Location'} - ${getSiteName(data, location.siteId)}`, quality: location.qualityScore ?? 0, item: location })),
  ], [data, sites, locations])
  const [selectedId, setSelectedId] = useState(list[0]?.id ?? '')
  const [filter, setFilter] = useState<'all' | 'site' | 'location'>('all')
  const [query, setQuery] = useState('')
  const selected = list.find((item) => item.id === selectedId) ?? list[0]
  const normalizedQuery = query.trim().toLowerCase()
  const visibleSites = sites.filter((site) =>
    !normalizedQuery || `${site.name} ${site.type} ${site.address}`.toLowerCase().includes(normalizedQuery),
  )
  const visibleLocations = locations.filter((location) =>
    !normalizedQuery || `${location.name} ${location.type} ${getSiteName(data, location.siteId)}`.toLowerCase().includes(normalizedQuery),
  )
  const hasVisibleResults = filter === 'site' ? visibleSites.length > 0 : filter === 'location' ? visibleLocations.length > 0 : visibleSites.length > 0 || visibleLocations.length > 0
  const averageQuality = list.length ? list.reduce((sum, item) => sum + item.quality, 0) / list.length : 0
  useEffect(() => {
    if (focusObjectId && list.some((item) => item.id === focusObjectId)) setSelectedId(focusObjectId)
  }, [focusObjectId, list])
  return (
    <section>
      <PageHeader
        title="Sites & Locations"
        description={`Manage sites as parent places and locations as the rooms, zones and racks inside them for ${workspace.name}.`}
        action={(
          <div className="flex flex-wrap gap-2">
            <button className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white" onClick={onCreateSite}><Plus size={15} /> Add site</button>
            <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={onCreateLocation}><Plus size={15} /> Add location</button>
          </div>
        )}
      />
      <CollectionInsights
        score={averageQuality}
        scoreLabel="Coverage"
        detail="Average location documentation"
        totalLabel="Places"
        totalValue={list.length}
        secondaryLabel="Physical sites"
        secondaryValue={sites.length}
        segments={[
          { label: 'Sites', value: sites.length, tone: 'indigo' },
          { label: 'Locations', value: locations.length, tone: 'sky' },
        ]}
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(320px,0.8fr)_1.2fr]">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="space-y-3 border-b border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">Place directory</div>
                <div className="mt-0.5 text-xs text-slate-500">Sites contain locations</div>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs text-slate-600">{sites.length + locations.length} total</span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="input h-9 min-h-9 pl-9 pr-9 text-xs" placeholder="Search sites, locations or addresses..." aria-label="Search sites and locations" />
              {query && <button type="button" onClick={() => setQuery('')} className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Clear search"><X size={14} /></button>}
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-white p-1" aria-label="Place category filter">
              {([
                ['all', 'All', sites.length + locations.length],
                ['site', 'Sites', sites.length],
                ['location', 'Locations', locations.length],
              ] as const).map(([value, label, count]) => (
                <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-md px-2 py-1.5 text-xs font-medium ${filter === value ? 'bg-indigo-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`} aria-pressed={filter === value}>
                  {label} <span className={filter === value ? 'text-indigo-100' : 'text-slate-400'}>{count}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="max-h-[680px] overflow-auto">
            {(filter === 'all' || filter === 'site') && visibleSites.length > 0 && (
              <PlaceGroup label="Sites" count={visibleSites.length} icon={<Building2 size={14} />} tone="indigo">
                {visibleSites.map((site) => <PlaceRow key={site.id} title={site.name} meta={`${site.type} · ${site.address || 'No address documented'}`} type="Site" quality={site.qualityScore ?? 0} selected={selected?.id === site.id} onClick={() => setSelectedId(site.id)} />)}
              </PlaceGroup>
            )}
            {(filter === 'all' || filter === 'location') && visibleLocations.length > 0 && (
              <PlaceGroup label="Locations" count={visibleLocations.length} icon={<MapPin size={14} />} tone="sky">
                {sites.map((site) => {
                  const siteLocations = visibleLocations.filter((location) => location.siteId === site.id)
                  if (!siteLocations.length) return null
                  return <div key={site.id}>
                    <div className="border-y border-slate-100 bg-slate-50/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-slate-500">Inside {site.name}</div>
                    {siteLocations.map((location) => <PlaceRow key={location.id} title={location.name} meta={`${location.type || 'Location'} · ${site.name}`} type="Location" quality={location.qualityScore ?? 0} selected={selected?.id === location.id} onClick={() => setSelectedId(location.id)} nested />)}
                  </div>
                })}
                {visibleLocations.filter((location) => !sites.some((site) => site.id === location.siteId)).map((location) => <PlaceRow key={location.id} title={location.name} meta={`${location.type || 'Location'} · Unlinked site`} type="Location" quality={location.qualityScore ?? 0} selected={selected?.id === location.id} onClick={() => setSelectedId(location.id)} nested />)}
              </PlaceGroup>
            )}
            {!hasVisibleResults && <div className="p-6 text-center text-sm text-slate-500">No {filter === 'all' ? 'places' : `${filter}s`} match “{query}”.</div>}
          </div>
        </div>
        {selected
          ? selected.type === 'site'
            ? <SiteDetail site={selected.item as Site} data={data} onEdit={onEditSite} onArchive={onArchiveSite} onDelete={onDeleteSite} lifecycle={siteLifecycle} attachmentHandlers={attachmentHandlers} />
            : <LocationDetail location={selected.item as Location} data={data} onEdit={onEditLocation} onArchive={onArchiveLocation} onDelete={onDeleteLocation} lifecycle={locationLifecycle} attachmentHandlers={attachmentHandlers} />
          : <EmptyState text="No sites or locations documented yet. Add a site first, then map rooms, racks or operational zones for field support." />}
      </div>
    </section>
  )
}

function PlaceGroup({ label, count, icon, tone, children }: { label: string; count: number; icon: ReactNode; tone: 'indigo' | 'sky'; children: ReactNode }) {
  return <section>
    <div className={`sticky top-0 z-10 flex items-center gap-2 border-b px-4 py-2 text-xs font-semibold ${tone === 'indigo' ? 'border-indigo-100 bg-indigo-50 text-indigo-900' : 'border-sky-100 bg-sky-50 text-sky-900'}`}>
      {icon}<span>{label}</span><span className="ml-auto font-mono text-xs opacity-75">{count}</span>
    </div>
    <div className="divide-y divide-slate-100">{children}</div>
  </section>
}

function PlaceRow({ title, meta, type, quality, selected, nested = false, onClick }: { title: string; meta: string; type: 'Site' | 'Location'; quality: number; selected: boolean; nested?: boolean; onClick: () => void }) {
  const isSite = type === 'Site'
  return <button type="button" className={`group block w-full border-l-[3px] text-left transition ${nested ? 'pl-3' : ''} ${selected ? isSite ? 'border-indigo-600 bg-indigo-50/80' : 'border-sky-500 bg-sky-50/70' : 'border-transparent hover:bg-slate-50'}`} onClick={onClick}>
    <div className="flex gap-3 p-3.5">
      <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isSite ? 'bg-indigo-100 text-indigo-700' : 'bg-sky-100 text-sky-700'}`}>{isSite ? <Building2 size={16} /> : <MapPin size={16} />}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-900">{title}</span><span className={`rounded-full border px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wide ${isSite ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-sky-200 bg-sky-50 text-sky-700'}`}>{type}</span></span>
        <span className="mt-1 block truncate text-xs text-slate-500">{meta}</span>
        <span className="mt-2.5 block"><QualityBar score={quality} /></span>
      </span>
    </div>
  </button>
}

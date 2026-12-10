import type { Asset, Tag, Workspace } from '../../types'

export function AssetBulkActions({
  workspace,
  assets,
  tags,
  selectedIds,
  bulkTagId,
  open,
  onSelectedIdsChange,
  onBulkTagIdChange,
  onOpenChange,
  onBulkArchive,
  onBulkMarkReviewed,
  onBulkAddTag,
  onBulkRemoveTag,
}: {
  workspace: Workspace
  assets: Asset[]
  tags: Tag[]
  selectedIds: string[]
  bulkTagId: string
  open: boolean
  onSelectedIdsChange: (ids: string[]) => void
  onBulkTagIdChange: (tagId: string) => void
  onOpenChange: (open: boolean) => void
  onBulkArchive: (ids: string[]) => void
  onBulkMarkReviewed: (ids: string[]) => void
  onBulkAddTag: (ids: string[], tagId: string) => void
  onBulkRemoveTag: (ids: string[], tagId: string) => void
}) {
  const clearSelection = () => {
    onSelectedIdsChange([])
    onOpenChange(false)
  }
  return (
    <div className={open ? 'w-full rounded-xl border border-indigo-100 bg-white p-3 shadow-[var(--ib-shadow-card)] md:min-w-[34rem]' : 'flex justify-end'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {open && <div>
          <div className="text-sm font-medium text-slate-700">{open ? `${selectedIds.length} selected` : 'Asset selection'}</div>
          <div className="text-xs text-slate-500">{open ? `Bulk changes stay scoped to ${workspace.name}.` : 'Keep the list focused; enable selection only when you need bulk changes.'}</div>
        </div>}
        <div className="flex flex-wrap gap-2">
          {open && <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50" onClick={() => onSelectedIdsChange(assets.map((asset) => asset.id))}>Select all</button>}
          {open && <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50" onClick={clearSelection}>Clear</button>}
          <button className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm hover:border-slate-300 hover:bg-slate-50" onClick={() => open ? clearSelection() : onOpenChange(true)} aria-expanded={open}>
            {open ? 'Done selecting' : 'Select multiple'}
          </button>
        </div>
      </div>
      {open && selectedIds.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium" value={bulkTagId} onChange={(event) => onBulkTagIdChange(event.target.value)} aria-label="Bulk tag">
            {tags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
          </select>
          <button className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-40" disabled={!selectedIds.length || !bulkTagId} onClick={() => { onBulkAddTag(selectedIds, bulkTagId); onSelectedIdsChange([]) }}>Bulk add tag</button>
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 disabled:opacity-40" disabled={!selectedIds.length || !bulkTagId} onClick={() => { onBulkRemoveTag(selectedIds, bulkTagId); onSelectedIdsChange([]) }}>Bulk remove tag</button>
          <button className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-40" disabled={!selectedIds.length} onClick={() => { onBulkMarkReviewed(selectedIds); onSelectedIdsChange([]) }}>Bulk mark reviewed</button>
          <button className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-40" disabled={!selectedIds.length} onClick={() => { onBulkArchive(selectedIds); onSelectedIdsChange([]) }}>Bulk archive</button>
        </div>
      )}
    </div>
  )
}

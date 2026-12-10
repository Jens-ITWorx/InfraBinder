import type { Tag, Workspace } from '../../types'

export function CaptureBulkActionsPanel({
  workspace,
  selectedIds,
  visibleIds,
  visibleSelectedCount,
  allVisibleSelected,
  open,
  bulkTagId,
  bulkObjectId,
  workspaceTags,
  bulkObjectOptions,
  onSelectedIdsChange,
  onOpenChange,
  onBulkTagIdChange,
  onBulkObjectIdChange,
  onBulkDismiss,
  onBulkAddTag,
  onBulkAssignObject,
  onBulkReviewReminder,
  onBulkProcessAsNotes,
}: {
  workspace: Workspace
  selectedIds: string[]
  visibleIds: string[]
  visibleSelectedCount: number
  allVisibleSelected: boolean
  open: boolean
  bulkTagId: string
  bulkObjectId: string
  workspaceTags: Tag[]
  bulkObjectOptions: Array<{ id: string; label: string }>
  onSelectedIdsChange: (ids: string[]) => void
  onOpenChange: (open: boolean) => void
  onBulkTagIdChange: (tagId: string) => void
  onBulkObjectIdChange: (objectId: string) => void
  onBulkDismiss: (ids: string[]) => void
  onBulkAddTag: (ids: string[], tagId: string) => void
  onBulkAssignObject: (ids: string[], objectId: string) => void
  onBulkReviewReminder: (ids: string[]) => void
  onBulkProcessAsNotes: (ids: string[]) => void
}) {
  const runBulk = (runner: (ids: string[]) => void) => {
    runner(selectedIds)
    onSelectedIdsChange([])
  }
  return (
    <div className="mb-4 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300"
            checked={allVisibleSelected}
            onChange={(event) => onSelectedIdsChange(event.target.checked ? [...new Set([...selectedIds, ...visibleIds])] : selectedIds.filter((id) => !visibleIds.includes(id)))}
            aria-label="Select visible captures"
          />
          {selectedIds.length ? `${selectedIds.length} selected` : 'Select captures for bulk work'}
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-lg border border-indigo-200 px-3 py-2 text-sm font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-40" disabled={!selectedIds.length} onClick={() => onOpenChange(!open)} aria-expanded={open}>{open ? 'Hide bulk actions' : 'Show bulk actions'}</button>
          <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-40" disabled={!selectedIds.length} onClick={() => { onSelectedIdsChange([]); onOpenChange(false) }}>Clear</button>
        </div>
      </div>
      {open && selectedIds.length > 0 && (
        <div className="mt-3 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 lg:grid-cols-2">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:col-span-2">
            <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100" onClick={() => runBulk(onBulkReviewReminder)}>Mark review reminder</button>
            <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100" onClick={() => runBulk(onBulkProcessAsNotes)}>Process as notes</button>
            <button type="button" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50" onClick={() => runBulk(onBulkDismiss)}>Dismiss selected</button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className="input min-w-0 flex-1" value={bulkTagId} onChange={(event) => onBulkTagIdChange(event.target.value)} aria-label="Bulk tag">
              <option value="">Choose tag...</option>
              {workspaceTags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
            </select>
            <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-40" disabled={!selectedIds.length || !bulkTagId} onClick={() => { onBulkAddTag(selectedIds, bulkTagId); onSelectedIdsChange([]) }}>Add tag</button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className="input min-w-0 flex-1" value={bulkObjectId} onChange={(event) => onBulkObjectIdChange(event.target.value)} aria-label="Bulk link target">
              <option value="">Choose service/location...</option>
              {bulkObjectOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-40" disabled={!selectedIds.length || !bulkObjectId} onClick={() => { onBulkAssignObject(selectedIds, bulkObjectId); onSelectedIdsChange([]) }}>Link selected</button>
          </div>
        </div>
      )}
      {visibleSelectedCount > 0 && <p className="mt-2 text-xs leading-5 text-slate-500">{visibleSelectedCount} selected in the current filter. Bulk actions remain scoped to {workspace.name} only.</p>}
    </div>
  )
}

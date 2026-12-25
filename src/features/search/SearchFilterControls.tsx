import type { Tag } from '../../types'
import type { AdvancedSearchArchivedFilter } from '../../lib/product'
import { SelectInput } from '../../components/forms/FormControls'
import type { SearchObjectTypeFilter } from './searchControlTypes'

const objectTypeOptions = ['All', 'Asset', 'User', 'Service', 'Procedure', 'Command Snippet', 'Known Issue', 'Site', 'Location', 'Network', 'Rack', 'Vendor', 'License', 'Contract', 'Attachment', 'Capture Note', 'Document'].map((item) => [item, item] as [string, string])

export function SearchFilterControls({
  filtersOpen,
  typeFilter,
  archivedFilter,
  needsReviewOnly,
  missingInfoOnly,
  tagFilter,
  attachmentPresent,
  openCapturesOnly,
  savedViewName,
  tags,
  onTypeFilterChange,
  onArchivedFilterChange,
  onNeedsReviewOnlyChange,
  onMissingInfoOnlyChange,
  onTagFilterChange,
  onAttachmentPresentChange,
  onOpenCapturesOnlyChange,
  onSavedViewNameChange,
  onSaveCurrentView,
}: {
  filtersOpen: boolean
  typeFilter: SearchObjectTypeFilter
  archivedFilter: AdvancedSearchArchivedFilter
  needsReviewOnly: boolean
  missingInfoOnly: boolean
  tagFilter: string
  attachmentPresent: boolean
  openCapturesOnly: boolean
  savedViewName: string
  tags: Tag[]
  onTypeFilterChange: (value: SearchObjectTypeFilter) => void
  onArchivedFilterChange: (value: AdvancedSearchArchivedFilter) => void
  onNeedsReviewOnlyChange: (value: boolean) => void
  onMissingInfoOnlyChange: (value: boolean) => void
  onTagFilterChange: (value: string) => void
  onAttachmentPresentChange: (value: boolean) => void
  onOpenCapturesOnlyChange: (value: boolean) => void
  onSavedViewNameChange: (value: string) => void
  onSaveCurrentView: () => void
}) {
  return (
    <>
      <div className={`mt-4 gap-3 ${filtersOpen ? 'grid' : 'hidden'} md:grid md:grid-cols-5`}>
        <SelectInput label="Object type" value={typeFilter} onChange={(value) => onTypeFilterChange(value as SearchObjectTypeFilter)} options={objectTypeOptions} />
        <SelectInput label="Archived" value={archivedFilter} onChange={(value) => onArchivedFilterChange(value as AdvancedSearchArchivedFilter)} options={[['active', 'Active only'], ['with', 'Active and archived'], ['only', 'Archived only']]} />
        <SelectInput label="Tag" value={tagFilter} onChange={onTagFilterChange} options={[['', 'Any tag'], ...tags.map((tag) => [tag.id, tag.name] as [string, string])]} />
        <SearchCheckbox label="Needs review" checked={needsReviewOnly} onChange={onNeedsReviewOnlyChange} className="md:mt-[22px]" />
        <SearchCheckbox label="Missing info" checked={missingInfoOnly} onChange={onMissingInfoOnlyChange} className="md:mt-[22px]" />
      </div>
      <div className={`mt-3 gap-3 ${filtersOpen ? 'grid' : 'hidden'} md:grid md:grid-cols-[1fr_1fr_auto]`}>
        <SearchCheckbox label="Has attachment" checked={attachmentPresent} onChange={onAttachmentPresentChange} />
        <SearchCheckbox label="Open captures" checked={openCapturesOnly} onChange={onOpenCapturesOnlyChange} />
        <div className="flex min-w-0 gap-2">
          <input className="input h-10 min-w-0" value={savedViewName} onChange={(event) => onSavedViewNameChange(event.target.value)} placeholder="Saved view name" aria-label="Saved view name" />
          <button className="ib-primary-button shrink-0 text-xs disabled:opacity-40" disabled={!savedViewName.trim()} onClick={onSaveCurrentView}>Save view</button>
        </div>
      </div>
    </>
  )
}

function SearchCheckbox({
  label,
  checked,
  onChange,
  className = '',
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  className?: string
}) {
  return (
    <label className={`${className} flex min-h-10 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] font-medium text-slate-700`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  )
}

import type { CaptureNote, CaptureStatus } from '../../types'
import { captureTriageColumns } from '../../lib/capture'
import { FormField } from '../../components/forms/FormControls'

export function CaptureFiltersPanel({
  statusFilter,
  typeFilter,
  onStatusFilterChange,
  onTypeFilterChange,
}: {
  statusFilter: CaptureStatus | 'active' | 'all'
  typeFilter: CaptureNote['captureType'] | 'all'
  onStatusFilterChange: (status: CaptureStatus | 'active' | 'all') => void
  onTypeFilterChange: (type: CaptureNote['captureType'] | 'all') => void
}) {
  return (
    <div className="mb-4 grid gap-3 md:grid-cols-2">
      <FormField label="Status filter">
        <select className="input" value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value as CaptureStatus | 'active' | 'all')}>
          <option value="active">active workflow</option>
          <option value="all">all</option>
          {captureTriageColumns.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </FormField>
      <FormField label="Type filter">
        <select className="input" value={typeFilter} onChange={(event) => onTypeFilterChange(event.target.value as CaptureNote['captureType'] | 'all')}>
          {['all', 'raw_note', 'asset_info', 'known_issue_candidate', 'procedure_idea', 'service_note', 'location_note', 'review_reminder'].map((item) => <option key={item} value={item}>{item.replaceAll('_', ' ')}</option>)}
        </select>
      </FormField>
    </div>
  )
}

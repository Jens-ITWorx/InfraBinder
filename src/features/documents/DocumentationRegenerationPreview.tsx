import type { Workspace } from '../../types'
import type { DocumentRegenerationPreview } from '../../lib/documents'
import { formatDateTime } from '../../lib/browserFiles'
import { Badge } from '../../components/panels/StatusBadge'
import { MetaPill } from './DocumentPrimitives'

export function RegenerationPreviewPanel({
  workspace,
  preview,
  onSave,
  onCancel,
}: {
  workspace: Workspace
  preview: DocumentRegenerationPreview
  onSave: () => void
  onCancel: () => void
}) {
  return (
    <div data-testid="regeneration-preview" className="mb-5 rounded-lg border border-indigo-200 bg-indigo-50 p-4 shadow-sm">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Regeneration preview</div>
          <h2 className="mt-1 font-semibold text-slate-950">{preview.document.title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">
            Built from current {workspace.name} data. Review the summary before saving this as the next document version.
          </p>
        </div>
        <Badge tone="blue">Scope: {workspace.name} only</Badge>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <MetaPill label="Old length" value={`${preview.summary.oldLength} chars`} />
        <MetaPill label="New length" value={`${preview.summary.newLength} chars`} />
        <MetaPill label="Source updated" value={preview.summary.sourceUpdatedAt ? formatDateTime(preview.summary.sourceUpdatedAt) : 'Unknown'} />
        <MetaPill label="Headings changed" value={`${preview.summary.changedHeadings.length}`} />
      </div>
      <div className="mt-4 rounded-lg border border-indigo-100 bg-white p-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Change summary</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {preview.summary.changedHeadings.map((heading) => <Badge key={heading}>{heading}</Badge>)}
          {!preview.summary.changedHeadings.length && <span className="text-sm text-slate-500">No heading-level changes detected. Content may still include refreshed metadata or field values.</span>}
        </div>
      </div>
      <pre className="mt-4 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-800">{preview.content}</pre>
      <div className="mt-4 flex flex-wrap gap-2">
        <button data-testid="save-regenerated-document" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-600" onClick={onSave}>Save as new version</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}

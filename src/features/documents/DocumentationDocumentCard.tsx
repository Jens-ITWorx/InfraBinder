import type { Document, DocumentVersion, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { documentVersionsForDocument, type DocumentLifecycleSummary } from '../../lib/documents'
import { formatDateTime } from '../../lib/browserFiles'
import { Badge } from '../../components/panels/StatusBadge'
import { DocumentVersionHistory } from './DocumentPrimitives'

export function DocumentRecordCard({
  workspace,
  data,
  document,
  lifecycle,
  onCopyDocument,
  onDownloadDocument,
  onPrintDocument,
  onPreviewRegeneration,
  onMarkReviewed,
  onMarkApproved,
  onRevertDraft,
  onArchiveDocument,
  onCopyVersion,
  onDownloadVersion,
  selected,
  onSelect,
}: {
  workspace: Workspace
  data: LocalFirstData
  document: Document
  lifecycle: DocumentLifecycleSummary
  onCopyDocument: (document: Document) => void
  onDownloadDocument: (document: Document) => void
  onPrintDocument: (document: Document) => void
  onPreviewRegeneration: (document: Document) => void
  onMarkReviewed: (document: Document) => void
  onMarkApproved: (document: Document) => void
  onRevertDraft: (document: Document) => void
  onArchiveDocument: (document: Document) => void
  onCopyVersion: (version: DocumentVersion) => void
  onDownloadVersion: (document: Document, version: DocumentVersion) => void
  selected: boolean
  onSelect: () => void
}) {
  const isStale = lifecycle.stale.some((item) => item.id === document.id)
  return (
    <article className={`rounded-md border bg-[#f8f6fc] p-3 transition sm:p-4 ${selected ? 'border-[#4f46e5] shadow-[inset_3px_0_0_#4f46e5]' : 'border-[#dedce8] hover:border-[#c7c4d8]'}`}>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <button type="button" className="text-left font-semibold text-slate-950 hover:text-[#3525cd]" onClick={onSelect} aria-pressed={selected}>{document.title}</button>
          <p className="mt-1 text-sm text-slate-600">{document.documentType} - {document.scopeType} - generated {formatDateTime(document.generatedAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={isStale ? 'amber' : 'green'}>{isStale ? 'stale source data' : (document.status ?? 'generated')}</Badge>
          <Badge tone="green">Scope: {workspace.name} only</Badge>
        </div>
      </div>
      <DocumentVersionHistory
        document={document}
        versions={documentVersionsForDocument(data, document.id)}
        onCopyVersion={onCopyVersion}
        onDownloadVersion={onDownloadVersion}
      />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => onCopyDocument(document)}>Copy Markdown</button>
        <button data-testid="download-saved-document" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => onDownloadDocument(document)}>Download .md</button>
        <button data-testid="print-saved-document" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => onPrintDocument(document)}>Print / PDF</button>
        <button data-testid="regenerate-saved-document" className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-50" onClick={() => onPreviewRegeneration(document)}>Regenerate</button>
        <button data-testid="mark-document-reviewed" className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50" onClick={() => onMarkReviewed(document)}>Mark reviewed</button>
        <button data-testid="mark-document-approved" className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-50" onClick={() => onMarkApproved(document)}>Approve</button>
        <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50" onClick={() => onRevertDraft(document)}>Draft</button>
        <button className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50" onClick={() => onArchiveDocument(document)}>Archive</button>
      </div>
    </article>
  )
}

import type { Document, DocumentVersion, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { DocumentLifecycleSummary } from '../../lib/documents'
import { EmptyState } from '../../components/panels/EmptyState'
import { DocumentRecordCard } from './DocumentationDocumentCard'
import { DocumentationPanelHeader, DocumentStatusFilterTabs } from './DocumentationCenterPanelSections'

export function GeneratedDocumentsPanel({
  workspace,
  data,
  documents,
  lifecycle,
  documentStatusFilter,
  onDocumentStatusFilterChange,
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
  selectedDocumentId,
  onSelectDocument,
}: {
  workspace: Workspace
  data: LocalFirstData
  documents: Document[]
  lifecycle: DocumentLifecycleSummary
  documentStatusFilter: string
  onDocumentStatusFilterChange: (filter: string) => void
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
  selectedDocumentId?: string
  onSelectDocument: (documentId: string) => void
}) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <DocumentationPanelHeader title="Generated documents" description="Saved Markdown previews with scope and generated-at metadata." badge={`${documents.length} saved`} />
      <DocumentStatusFilterTabs activeFilter={documentStatusFilter} onFilterChange={onDocumentStatusFilterChange} />
      <div className="space-y-3">
        {documents.map((document) => (
          <DocumentRecordCard
            key={document.id}
            workspace={workspace}
            data={data}
            document={document}
            lifecycle={lifecycle}
            onCopyDocument={onCopyDocument}
            onDownloadDocument={onDownloadDocument}
            onPrintDocument={onPrintDocument}
            onPreviewRegeneration={onPreviewRegeneration}
            onMarkReviewed={onMarkReviewed}
            onMarkApproved={onMarkApproved}
            onRevertDraft={onRevertDraft}
            onArchiveDocument={onArchiveDocument}
            onCopyVersion={onCopyVersion}
            onDownloadVersion={onDownloadVersion}
            selected={document.id === selectedDocumentId}
            onSelect={() => onSelectDocument(document.id)}
          />
        ))}
        {!documents.length && <EmptyState text="No generated documents saved yet. Use Document Generator and choose Save to keep a Markdown preview here." />}
      </div>
    </section>
  )
}

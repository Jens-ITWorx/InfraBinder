import { useEffect, useState } from 'react'
import type { Document, PackExport, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { documentsForWorkspace } from '../../lib/documents'
import type { ObjectFocus } from '../../lib/objectFocus'
import { PageHeader } from '../../components/panels/PageHeader'
import { EmptyState } from '../../components/panels/EmptyState'
import {
  DocumentationSummaryCards,
  GeneratedDocumentsPanel,
  GeneratedPacksPanel,
} from './DocumentationCenterPanels'
import { RegenerationPreviewPanel } from './DocumentationRegenerationPreview'
import { DocumentPreview } from './DocumentPrimitives'
import { useDocumentationCenterWorkflow } from './useDocumentationCenterWorkflow'
import { useObjectFocus } from '../shared/useObjectFocus'

type DocumentationCenterViewProps = {
  workspace: Workspace
  data: LocalFirstData
  onArchiveDocument: (document: Document) => void
  onArchivePack: (packExport: PackExport) => void
  /** Returns why it failed, or nothing when the new version was saved. */
  onRegenerateDocument: (document: Document) => string | undefined
  onMarkReviewed: (document: Document) => void
  onMarkApproved: (document: Document) => void
  onRevertDraft: (document: Document) => void
  objectFocus?: ObjectFocus
}

export function DocumentationCenterView({
  workspace,
  data,
  onArchiveDocument,
  onArchivePack,
  onRegenerateDocument,
  onMarkReviewed,
  onMarkApproved,
  onRevertDraft,
  objectFocus,
}: DocumentationCenterViewProps) {
  const documentation = useDocumentationCenterWorkflow({ workspace, data, onRegenerateDocument })
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const selectedDocument = documentation.documents.find((document) => document.id === selectedDocumentId) ?? documentation.documents[0]

  useEffect(() => {
    if (documentation.documents.length && !documentation.documents.some((document) => document.id === selectedDocumentId)) {
      setSelectedDocumentId(documentation.documents[0].id)
    }
  }, [documentation.documents, selectedDocumentId])
  useObjectFocus(objectFocus, documentsForWorkspace(data, workspace.id), (id) => {
    setSelectedDocumentId(id)
    documentation.setDocumentStatusFilter('all')
  })

  return (
    <section>
      <PageHeader title="Documentation Center" description={`Saved document previews and generated pack history for ${workspace.name}.`} eyebrow="Workspace library" />
      {documentation.status && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{documentation.status}</div>}
      {documentation.regenerationPreview && (
        <RegenerationPreviewPanel workspace={workspace} preview={documentation.regenerationPreview} onSave={documentation.saveRegeneratedVersion} onCancel={() => documentation.setRegenerationPreview(null)} />
      )}
      <DocumentationSummaryCards workspace={workspace} data={data} lifecycle={documentation.lifecycle} packExports={documentation.packExports} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(25rem,0.72fr)_minmax(0,1.28fr)]">
        <GeneratedDocumentsPanel
          workspace={workspace}
          data={data}
          documents={documentation.documents}
          lifecycle={documentation.lifecycle}
          documentStatusFilter={documentation.documentStatusFilter}
          onDocumentStatusFilterChange={documentation.setDocumentStatusFilter}
          onCopyDocument={documentation.copyDocument}
          onDownloadDocument={documentation.downloadDocument}
          onPrintDocument={documentation.printDocument}
          onPreviewRegeneration={documentation.previewRegeneration}
          onMarkReviewed={onMarkReviewed}
          onMarkApproved={onMarkApproved}
          onRevertDraft={onRevertDraft}
          onArchiveDocument={onArchiveDocument}
          onCopyVersion={documentation.copyVersion}
          onDownloadVersion={documentation.downloadVersion}
          selectedDocumentId={selectedDocument?.id}
          onSelectDocument={setSelectedDocumentId}
        />
        <div className="min-w-0 xl:sticky xl:top-4">
          {selectedDocument ? <DocumentPreview markdown={selectedDocument.content} fallback={{ workspace: workspace.name, scope: selectedDocument.scope || `${workspace.name} only`, documentType: selectedDocument.documentType, generatedAt: selectedDocument.generatedAt }} /> : <EmptyState title="Select a document" text="Choose a saved document to inspect its rendered Markdown preview." />}
        </div>
      </div>
      <div className="mt-4"><GeneratedPacksPanel packExports={documentation.packExports} onArchivePack={onArchivePack} /></div>
    </section>
  )
}

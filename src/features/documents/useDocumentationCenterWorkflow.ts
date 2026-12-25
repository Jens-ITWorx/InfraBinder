import { useState } from 'react'
import type { Document, DocumentVersion, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import {
  buildDocumentRegenerationPreview,
  documentLifecycleSummary,
  documentsForWorkspace,
  packExportsForWorkspace,
  type DocumentRegenerationPreview,
} from '../../lib/documents'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { printSavedDocument } from './documentPrint'
import { useTransientText } from '../../lib/transientText'

export function useDocumentationCenterWorkflow({
  workspace,
  data,
  onRegenerateDocument,
}: {
  workspace: Workspace
  data: LocalFirstData
  onRegenerateDocument: (document: Document) => string | undefined
}) {
  const [status, flashStatus] = useTransientText()
  const [regenerationPreview, setRegenerationPreview] = useState<DocumentRegenerationPreview | null>(null)
  const [documentStatusFilter, setDocumentStatusFilter] = useState('all')
  const lifecycle = documentLifecycleSummary(data, workspace.id)
  const documents = documentsForWorkspace(data, workspace.id).filter((document) => {
    if (documentStatusFilter === 'all') return true
    if (documentStatusFilter === 'stale') return lifecycle.stale.some((item) => item.id === document.id)
    return (document.status ?? 'generated') === documentStatusFilter
  })
  const packExports = packExportsForWorkspace(data, workspace.id)

  const copyMarkdown = (content: string, successMessage: string) => {
    if (!navigator.clipboard?.writeText) {
      flashStatus('Clipboard unavailable; use Download .md', 2200)
      return
    }
    void navigator.clipboard.writeText(content).then(() => {
      flashStatus(successMessage)
    }).catch(() => {
      flashStatus('Clipboard blocked; use Download .md', 2200)
    })
  }
  const copyDocument = (document: Document) => copyMarkdown(document.content, 'Saved document copied')
  const downloadDocument = (document: Document) => {
    downloadTextFile(`${safeFilename(document.title)}.md`, document.content, 'text/markdown;charset=utf-8')
    flashStatus('Saved document downloaded')
  }
  const copyVersion = (version: DocumentVersion) => copyMarkdown(version.content, `Document version v${version.versionNumber} copied`)
  const downloadVersion = (document: Document, version: DocumentVersion) => {
    downloadTextFile(`${safeFilename(document.title)}-v${version.versionNumber}.md`, version.content, 'text/markdown;charset=utf-8')
    flashStatus(`Document version v${version.versionNumber} downloaded`)
  }
  const previewRegeneration = (document: Document) => {
    try {
      setRegenerationPreview(buildDocumentRegenerationPreview(data, document.id))
      flashStatus('Regeneration preview ready')
    } catch (error) {
      flashStatus(error instanceof Error ? error.message : 'Could not build regeneration preview', 5000)
    }
  }
  const saveRegeneratedVersion = () => {
    if (!regenerationPreview) return
    const problem = onRegenerateDocument(regenerationPreview.document)
    setRegenerationPreview(null)
    flashStatus(problem ?? 'Regenerated document saved as a new version', problem ? 5000 : undefined)
  }
  const printDocument = (document: Document) => {
    let printed = false
    try {
      printed = printSavedDocument(document, workspace.name)
    } catch {
      printed = false
    }
    if (printed) flashStatus('Document sent to the print dialog')
    else flashStatus('This browser cannot print from here; use Download .md', 2200)
  }

  return {
    copyDocument,
    copyVersion,
    documentStatusFilter,
    documents,
    downloadDocument,
    downloadVersion,
    lifecycle,
    packExports,
    previewRegeneration,
    printDocument,
    regenerationPreview,
    saveRegeneratedVersion,
    setDocumentStatusFilter,
    setRegenerationPreview,
    status,
  }
}

import type { Document, PackExport } from '../../types'
import type { DocumentationPack, DocumentationPackOptions } from '../../lib/documentationPackTypes'
import {
  archiveSavedDocument,
  archiveSavedPackExport,
  createPackExportRecord,
  createSavedDocument,
  markDocumentApproved,
  markDocumentReviewed,
  regenerateSavedDocument,
  revertDocumentToDraft,
  type SavedDocumentOptions,
} from '../../lib/documents'
import type { LocalFirstData } from '../../types/dataContracts'

type ConfirmConfig = {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  destructive: boolean
  cancelStatus: string
  onConfirm: () => void
}

type DocumentActionOptions = {
  state: LocalFirstData
  persistState: (next: LocalFirstData, status?: string) => void
  requestConfirm: (config: ConfirmConfig) => void
}

export function buildDocumentActions({ state, persistState, requestConfirm }: DocumentActionOptions) {
  const saveGeneratedDocument = (options: SavedDocumentOptions, content: string) => {
    const result = createSavedDocument(state, options, content)
    persistState(result.data, 'Document saved to Documentation Center')
  }

  const regenerateDocumentRecord = (document: Document) => {
    try {
      persistState(regenerateSavedDocument(state, document.id).data, 'Saved document regenerated as a new version')
      return undefined
    } catch (error) {
      return error instanceof Error ? error.message : 'The document could not be regenerated'
    }
  }

  const savePackRecord = (pack: DocumentationPack, options: DocumentationPackOptions, title: string, templateId?: string) => {
    const result = createPackExportRecord(state, pack, options, title, templateId)
    persistState(result.data, 'Pack history saved to Documentation Center')
  }

  const archiveDocumentRecord = (document: Document) => {
    requestConfirm({
      title: 'Archive saved document?',
      message: `${document.title} will be hidden from Documentation Center but remains in local history.`,
      confirmLabel: 'Archive document',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Document archive cancelled',
      onConfirm: () => persistState(archiveSavedDocument(state, document.id).data, 'Saved document archived'),
    })
  }

  const archivePackRecord = (packExport: PackExport) => {
    requestConfirm({
      title: 'Archive pack history?',
      message: `${packExport.title} will be hidden from Documentation Center history. The ZIP file itself is not stored in InfraBinder.`,
      confirmLabel: 'Archive pack record',
      cancelLabel: 'Cancel',
      destructive: false,
      cancelStatus: 'Pack archive cancelled',
      onConfirm: () => persistState(archiveSavedPackExport(state, packExport.id).data, 'Pack history archived'),
    })
  }

  const markDocumentReviewedAction = (document: Document) => {
    const result = markDocumentReviewed(state, document.id)
    persistState(result.data, 'Document marked as reviewed')
  }

  const markDocumentApprovedAction = (document: Document) => {
    const result = markDocumentApproved(state, document.id)
    persistState(result.data, 'Document approved')
  }

  const revertDocumentToDraftAction = (document: Document) => {
    const result = revertDocumentToDraft(state, document.id)
    persistState(result.data, 'Document reverted to draft')
  }

  return {
    saveGeneratedDocument,
    regenerateDocumentRecord,
    savePackRecord,
    archiveDocumentRecord,
    archivePackRecord,
    markDocumentReviewedAction,
    markDocumentApprovedAction,
    revertDocumentToDraftAction,
  }
}

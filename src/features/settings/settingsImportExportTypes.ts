import type { ImportPlan, ImportPreview, ImportReport } from '../../lib/importExport'

export type ImportExportMobileSection = 'export' | 'import' | 'preview'

export type PendingJsonImport = {
  payload: unknown
  preview: ImportPreview
  mode: ImportPlan['mode']
  workspaceId?: string
  report?: ImportReport
  error?: string
}

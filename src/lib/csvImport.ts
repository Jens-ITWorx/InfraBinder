import type { LocalFirstData } from '../types/dataContracts'
import { appendAuditEvent } from './lifecycle'
import { normalizeInfraData } from './repository'
import type { CsvImportPreview, CsvImportPreviewRow, CsvImportProfile, CsvImportReport, CsvImportType, CsvImportOptions } from './csvImportTypes'
import { csvImportProfileLabel, csvImportTypeForProfile, csvImportTypeLabel } from './csvImportDefinitions'
import { addImportedEntity, previewLabel, rowToDraft, validateDraft } from './csvImportDrafts'
import { describeCsvDuplicates } from './csvImportDuplicates'
import { fieldReader, overflowWarnings, rowContainsSecret, safeParseImportRows } from './csvImportParsing'
import { uniqueImportId } from './csvImportReferences'

export type { CsvFieldMapping, CsvImportFieldDefinition, CsvImportOptions, CsvImportPreview, CsvImportPreviewRow, CsvImportProfile, CsvImportReport, CsvImportType } from './csvImportTypes'
export { buildCsvMappingSuggestions, csvImportProfileLabel, csvImportTypeForProfile, csvImportTypeLabel, getCsvImportFieldDefinitions } from './csvImportDefinitions'
export { getImportSourceHeaders } from './csvImportParsing'

export function buildCsvImportPreview(data: LocalFirstData, workspaceId: string, importType: CsvImportType, csv: string, profile: CsvImportProfile = 'generic', options: CsvImportOptions = {}): CsvImportPreview {
  return planCsvImport(data, workspaceId, importType, csv, profile, options).preview
}

export function applyCsvImport(data: LocalFirstData, workspaceId: string, importType: CsvImportType, csv: string, profile: CsvImportProfile = 'generic', options: CsvImportOptions = {}): { data: LocalFirstData; report: CsvImportReport } {
  const { preview, next, failed } = planCsvImport(data, workspaceId, importType, csv, profile, options)
  const report: CsvImportReport = {
    importType: preview.importType,
    profile,
    importedCount: preview.importableRows,
    skippedCount: preview.skippedRows,
    errorCount: failed ? 1 : preview.errorRows,
    warningCount: preview.warningRows,
  }
  if (failed) return { data, report }

  return {
    data: normalizeInfraData({
      ...next,
      auditEvents: appendAuditEvent(next.auditEvents ?? [], {
        workspaceId,
        entityType: 'Workspace',
        entityId: workspaceId,
        action: 'import',
        summary: `CSV import completed for ${csvImportTypeLabel(preview.importType)} (${csvImportProfileLabel(profile)}): ${report.importedCount} imported, ${report.skippedCount} skipped`,
      }),
    }),
    report,
  }
}

/** Preview and import share this walk, so each row is checked against the workspace and the rows before it. */
function planCsvImport(data: LocalFirstData, workspaceId: string, requestedType: CsvImportType, csv: string, profile: CsvImportProfile, options: CsvImportOptions) {
  const importType = csvImportTypeForProfile(profile, requestedType)
  const parsed = safeParseImportRows(csv)
  if (parsed.error !== undefined) return { preview: emptyPreview(importType, profile, workspaceId, [parsed.error]), next: data, failed: true }
  if (!parsed.value.headers.length) return { preview: emptyPreview(importType, profile, workspaceId, ['CSV must include a header row.']), next: data, failed: false }

  const now = new Date().toISOString()
  const takenIds = new Set(data[importType].map((item) => item.id))
  const rowNumberById = new Map<string, number>()
  let next = data
  const rows = parsed.value.rows.map((row, index): CsvImportPreviewRow => {
    const rowNumber = parsed.value.rowNumbers[index]
    const warnings = overflowWarnings(parsed.value.overflow[index])
    const draftErrors: Record<string, string> = {}
    const draft = rowToDraft(next, workspaceId, importType, fieldReader(row, options.mapping), index, profile, warnings, draftErrors)
    const validation = validateDraft(next, workspaceId, importType, draft)
    const { duplicates, notes } = describeCsvDuplicates(next, importType, draft as Parameters<typeof describeCsvDuplicates>[2], rowNumberById)
    const errors = Object.values({ ...validation.errors, ...draftErrors })
    if (rowContainsSecret(row)) errors.push('Remove password, secret, token or API key terms before importing.')
    const status = errors.length ? 'error' : duplicates.length ? 'skipped' : 'importable'
    if (status === 'importable') {
      const id = uniqueImportId(takenIds, draft.id)
      rowNumberById.set(id, rowNumber)
      next = addImportedEntity(next, workspaceId, importType, { ...validation.value, id }, now)
    }
    // The validator's own "already exists" warnings cannot tell this file from the workspace.
    const otherWarnings = Object.values(validation.warnings).filter((warning) => !/already exists/i.test(warning))
    return { rowNumber, label: previewLabel(importType, draft), status, errors, warnings: [...duplicates, ...notes, ...warnings, ...otherWarnings] }
  })

  const preview: CsvImportPreview = {
    importType,
    profile,
    workspaceId,
    totalRows: rows.length,
    importableRows: rows.filter((row) => row.status === 'importable').length,
    skippedRows: rows.filter((row) => row.status === 'skipped').length,
    errorRows: rows.filter((row) => row.status === 'error').length,
    warningRows: rows.filter((row) => row.warnings.length).length,
    rows,
    warnings: [
      'CSV import adds new local records only.',
      'Duplicate rows are skipped by default.',
      'Rows with validation or secret-like text errors are not imported.',
      'Imports are scoped to the active workspace only.',
    ],
  }
  return { preview, next, failed: false }
}

function emptyPreview(importType: CsvImportType, profile: CsvImportProfile, workspaceId: string, warnings: string[]): CsvImportPreview {
  return {
    importType,
    profile,
    workspaceId,
    totalRows: 0,
    importableRows: 0,
    skippedRows: 0,
    errorRows: 0,
    warningRows: 0,
    rows: [],
    warnings,
  }
}

import type { LocalFirstData } from '../types/dataContracts'
import { appendAuditEvent } from './lifecycle'
import { normalizeInfraData } from './repository'
import type { CsvImportPreview, CsvImportPreviewRow, CsvImportProfile, CsvImportReport, CsvImportType, CsvImportOptions } from './csvImportTypes'
import { csvImportProfileLabel, csvImportTypeForProfile, csvImportTypeLabel } from './csvImportDefinitions'
import { addImportedEntity, previewLabel, rowToDraft, validateDraft } from './csvImportDrafts'
import { applyFieldMapping, safeParseImportRows } from './csvImportParsing'

export type { CsvFieldMapping, CsvImportFieldDefinition, CsvImportOptions, CsvImportPreview, CsvImportPreviewRow, CsvImportProfile, CsvImportReport, CsvImportType } from './csvImportTypes'
export { buildCsvMappingSuggestions, csvImportProfileLabel, csvImportTypeForProfile, csvImportTypeLabel, getCsvImportFieldDefinitions } from './csvImportDefinitions'
export { getImportSourceHeaders } from './csvImportParsing'

const forbiddenTextPattern = /\b(password|secret|token|api\s*key|apikey|private\s*key|license\s*key)\b/i

export function buildCsvImportPreview(data: LocalFirstData, workspaceId: string, importType: CsvImportType, csv: string, profile: CsvImportProfile = 'generic', options: CsvImportOptions = {}): CsvImportPreview {
  const effectiveImportType = csvImportTypeForProfile(profile, importType)
  const parsed = safeParseImportRows(csv)
  if ('error' in parsed) return emptyPreview(effectiveImportType, profile, workspaceId, [parsed.error ?? 'Could not parse CSV/JSON input.'])
  const parsedValue = parsed.value
  if (!parsedValue.headers.length) {
    return emptyPreview(effectiveImportType, profile, workspaceId, ['CSV must include a header row.'])
  }
  const rows = parsedValue.rows.map((row, index) => {
    const mappedRow = applyFieldMapping(row, options.mapping)
    const draft = rowToDraft(data, workspaceId, effectiveImportType, mappedRow, index, profile)
    const validation = validateDraft(data, workspaceId, effectiveImportType, draft)
    const errors = Object.values(validation.errors)
    const warnings = Object.values(validation.warnings)
    const secretErrors = Object.values(row).some((value) => forbiddenTextPattern.test(value))
      ? ['Remove password, secret, token or API key terms before importing.']
      : []
    const allErrors = [...errors, ...secretErrors]
    const duplicateWarnings = warnings.filter((warning) => /already exists/i.test(warning))
    const status: CsvImportPreviewRow['status'] = allErrors.length ? 'error' : duplicateWarnings.length ? 'skipped' : 'importable'
    return {
      rowNumber: index + 2,
      label: previewLabel(effectiveImportType, draft),
      status,
      errors: allErrors,
      warnings,
    }
  })

  return {
    importType: effectiveImportType,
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
}

export function applyCsvImport(data: LocalFirstData, workspaceId: string, importType: CsvImportType, csv: string, profile: CsvImportProfile = 'generic', options: CsvImportOptions = {}): { data: LocalFirstData; report: CsvImportReport } {
  const effectiveImportType = csvImportTypeForProfile(profile, importType)
  const preview = buildCsvImportPreview(data, workspaceId, effectiveImportType, csv, profile, options)
  const parsed = safeParseImportRows(csv)
  if ('error' in parsed) {
    return {
      data,
      report: { importType: effectiveImportType, profile, importedCount: 0, skippedCount: 0, errorCount: 1, warningCount: 0 },
    }
  }
  const parsedValue = parsed.value
  const now = new Date().toISOString()
  let next = data
  let importedCount = 0

  parsedValue.rows.forEach((row, index) => {
    const previewRow = preview.rows[index]
    if (previewRow?.status !== 'importable') return
    const mappedRow = applyFieldMapping(row, options.mapping)
    const draft = rowToDraft(next, workspaceId, effectiveImportType, mappedRow, index, profile)
    const validation = validateDraft(next, workspaceId, effectiveImportType, draft)
    if (Object.keys(validation.errors).length) return
    next = addImportedEntity(next, workspaceId, effectiveImportType, validation.value, now)
    importedCount += 1
  })

  const normalized = normalizeInfraData({
    ...next,
    auditEvents: appendAuditEvent(next.auditEvents ?? [], {
      workspaceId,
      entityType: 'Workspace',
      entityId: workspaceId,
      action: 'import',
      summary: `CSV import completed for ${csvImportTypeLabel(effectiveImportType)} (${csvImportProfileLabel(profile)}): ${importedCount} imported, ${preview.skippedRows} skipped`,
    }),
  })

  return {
    data: normalized,
    report: {
      importType: effectiveImportType,
      profile,
      importedCount,
      skippedCount: preview.skippedRows,
      errorCount: preview.errorRows,
      warningCount: preview.warningRows,
    },
  }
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

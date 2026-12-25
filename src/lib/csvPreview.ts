type PreviewRow = { status: string; warnings: string[] }

/** Long files hide their problems below the fold, so rows that need a decision come first. */
export function previewRows<T extends PreviewRow>(rows: T[], limit = 8) {
  const rank = (row: T) => row.status === 'error' ? 0 : row.status === 'skipped' ? 1 : row.warnings.length ? 2 : 3
  const shown = [...rows].sort((left, right) => rank(left) - rank(right)).slice(0, limit)
  return { shown, note: rows.length > shown.length ? `Showing ${shown.length} of ${rows.length} rows, rows that need attention first.` : '' }
}

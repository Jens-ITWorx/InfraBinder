import type { ImportPlan } from '../../lib/importExport'

export function importModeLabel(mode: ImportPlan['mode']) {
  if (mode === 'replace') return 'Replace all local data'
  if (mode === 'merge-new') return 'Merge new records only'
  if (mode === 'merge-overwrite') return 'Merge and overwrite conflicts'
  if (mode === 'single-workspace') return 'Import single workspace'
  if (mode === 'import-as-new-workspace') return 'Import as new workspace'
  if (mode === 'skip-conflicts') return 'Skip conflicts'
  return 'Merge new records only'
}

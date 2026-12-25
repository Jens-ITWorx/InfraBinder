import type { ImportPlan } from '../../lib/importExport'

type ImportMode = ImportPlan['mode']

const modes: Partial<Record<ImportMode, { label: string; description: string }>> = {
  'merge-new': { label: 'Merge new records only', description: 'Adds what is missing here. Records you already have stay as they are.' },
  'merge-overwrite': { label: 'Merge and overwrite conflicts', description: 'Adds what is missing and replaces matching records with the version in the file. Other records stay.' },
  'single-workspace': { label: 'Import single workspace', description: 'Adds what is missing in the chosen workspace only. Records you already have stay as they are.' },
  'replace-workspace': { label: 'Restore single workspace', description: 'Makes the chosen workspace match the file exactly. Records added later are removed from it; other workspaces stay.' },
  'import-as-new-workspace': { label: 'Import as new workspace', description: 'Adds a separate copy next to the workspaces you have. Attached files are not part of a JSON backup.' },
  replace: { label: 'Replace all local data', description: 'Removes everything in this browser and puts the file in its place.' },
}

export const importModes = Object.keys(modes) as ImportMode[]

export function importModeLabel(mode: ImportMode) {
  return modes[mode]?.label ?? 'Merge new records only'
}

export function importModeDescription(mode: ImportMode) {
  return modes[mode]?.description ?? ''
}

export function isWorkspaceMode(mode: ImportMode) {
  return mode === 'single-workspace' || mode === 'replace-workspace' || mode === 'import-as-new-workspace'
}

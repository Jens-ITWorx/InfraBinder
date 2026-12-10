import { describe, expect, it } from 'vitest'
import { isPortableBackupSummary } from './workspaceArchiveExportActions'

describe('workspace export recovery classification', () => {
  it('records only recovery-capable exports as backups', () => {
    expect(isPortableBackupSummary('All-workspaces JSON export generated from Settings')).toBe(true)
    expect(isPortableBackupSummary('Encrypted all-workspaces backup generated from Settings')).toBe(true)
    expect(isPortableBackupSummary('Workspace JSON export generated from Settings: acme.json')).toBe(true)
    expect(isPortableBackupSummary('Data Integrity Report generated from Settings')).toBe(false)
    expect(isPortableBackupSummary('QA Evidence report generated')).toBe(false)
    expect(isPortableBackupSummary('Documentation pack ZIP generated')).toBe(false)
  })
})

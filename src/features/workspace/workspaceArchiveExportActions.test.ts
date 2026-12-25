import { describe, expect, it } from 'vitest'
import { isFullBackup } from '../../lib/dataSafety'

describe('workspace export recovery classification', () => {
  it('records only backups of the whole store', () => {
    expect(isFullBackup('All-workspaces JSON export generated from Settings', 3)).toBe(true)
    expect(isFullBackup('Encrypted all-workspaces backup generated from Settings', 3)).toBe(true)
    expect(isFullBackup('Workspace JSON export generated from Settings: acme.json', 1)).toBe(true)
    expect(isFullBackup('Workspace JSON export generated from Settings: acme.json', 3)).toBe(false)
    expect(isFullBackup('Data Integrity Report generated from Settings', 1)).toBe(false)
    expect(isFullBackup('QA Evidence report generated', 1)).toBe(false)
    expect(isFullBackup('Documentation pack ZIP generated', 1)).toBe(false)
  })
})

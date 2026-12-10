import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { exportAllData } from './importExport'
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupPayload,
} from './encryptedBackups'

describe('encrypted backups', () => {
  it('encrypts and decrypts an InfraBinder backup payload', async () => {
    const payload = exportAllData(createSeedData())
    const encrypted = await encryptBackupPayload(payload, 'correct horse battery staple')
    const decrypted = await decryptBackupPayload(encrypted, 'correct horse battery staple')

    expect(encrypted.meta.app).toBe('InfraBinder')
    expect(encrypted.meta.encrypted).toBe(true)
    expect(decrypted.meta.scope).toBe('all-workspaces')
    expect(decrypted.data.workspaces.map((workspace) => workspace.name)).toContain('ACME Logistics')
  })

  it('does not expose workspace object names in the encrypted payload', async () => {
    const payload = exportAllData(createSeedData())
    const encrypted = await encryptBackupPayload(payload, 'safe passphrase')

    expect(JSON.stringify(encrypted)).not.toContain('ACME Logistics')
    expect(JSON.stringify(encrypted)).not.toContain('LP-MAG-02')
  })

  it('rejects a wrong passphrase', async () => {
    const encrypted = await encryptBackupPayload(exportAllData(createSeedData()), 'right passphrase')

    await expect(decryptBackupPayload(encrypted, 'wrong passphrase')).rejects.toThrow('Could not decrypt backup')
  })

  it('rejects corrupted encrypted payloads', async () => {
    const encrypted = await encryptBackupPayload(exportAllData(createSeedData()), 'right passphrase')

    await expect(decryptBackupPayload({ ...encrypted, ciphertext: 'not-valid-base64' }, 'right passphrase')).rejects.toThrow('Could not decrypt backup')
  })

  it('detects encrypted backup envelopes', async () => {
    const encrypted = await encryptBackupPayload(exportAllData(createSeedData()), 'safe passphrase')

    expect(isEncryptedBackupPayload(encrypted)).toBe(true)
    expect(isEncryptedBackupPayload(exportAllData(createSeedData()))).toBe(false)
  })
})

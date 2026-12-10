import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let stateDir: string

beforeEach(() => {
  stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-store-'))
  process.env.STATE_DIR = stateDir
  vi.resetModules()
})

afterEach(async () => {
  const store = await import('./store.ts')
  store.closeStoreForTests()
  rmSync(stateDir, { recursive: true, force: true })
  delete process.env.STATE_DIR
})

describe('transactional SQLite store', () => {
  it('persists profiles and effective preferences', async () => {
    const store = await import('./store.ts')
    const initial = store.getProfile('operator@example.com', 'Operator', 'Administrator')
    expect(initial.preferences).toEqual({ compactView: false })
    const updated = store.updateProfile(initial.email, { preferences: { compactView: true } })
    expect(updated.preferences.compactView).toBe(true)
    expect(store.storageHealth()).toMatchObject({ ready: true, driver: 'sqlite', schemaVersion: 5 })
  }, 30_000)

  it('stores only a secret hash and rejects revoked keys', async () => {
    const store = await import('./store.ts')
    const secret = 'ib_live_test-secret-that-is-never-stored-verbatim'
    const key = store.createApiKey({
      email: 'operator@example.com', label: 'Automation', secret, canAccessHomelab: true,
      tokenHint: 'ib_live_••••atim', scopes: ['homelab:read'], workspaceIds: ['ws-homelab'], expiresAt: null,
    })
    expect(store.authenticateApiKey(secret)).toMatchObject({ email: 'operator@example.com', scopes: ['homelab:read'] })
    expect(store.revokeApiKey('operator@example.com', key.id)).toBe(true)
    expect(store.authenticateApiKey(secret)).toBeNull()
  })

  it('requires an entitled rotation to grant Homelab reads to a legacy key', async () => {
    const store = await import('./store.ts')
    const input = { email: 'operator@example.com', secret: 'legacy-secret', tokenHint: 'old' }
    const old = store.createApiKey({ ...input, label: 'Legacy', scopes: ['profile:read', 'homelab:read'], workspaceIds: ['ws-homelab'], expiresAt: null })
    expect(store.authenticateApiKey(input.secret)?.scopes).toEqual(['profile:read'])
    const rotation = { email: input.email, id: old.id, secret: 'replacement', tokenHint: 'new' }
    expect(store.rotateApiKey(rotation)).toBeNull()
    expect(store.rotateApiKey({ ...rotation, canAccessHomelab: true })).toBeTruthy()
    expect(store.authenticateApiKey(rotation.secret)?.scopes).toContain('homelab:read')
  })

  it('rejects expired keys and duplicate labels', async () => {
    const store = await import('./store.ts')
    const input = { email: 'operator@example.com', label: 'Automation', tokenHint: 'hint', scopes: ['profile:read'] as const, workspaceIds: [] }
    store.createApiKey({ ...input, scopes: [...input.scopes], secret: 'first-secret', expiresAt: '2020-01-01T00:00:00.000Z' })
    expect(store.authenticateApiKey('first-secret')).toBeNull()
    expect(() => store.createApiKey({ ...input, scopes: [...input.scopes], secret: 'second-secret', expiresAt: null })).toThrow(/UNIQUE constraint/)
  })

  it('rotates a key atomically and immediately rejects the previous secret', async () => {
    const store = await import('./store.ts')
    const oldKey = store.createApiKey({ email: 'operator@example.com', label: 'Rotating key', secret: 'old-secret', tokenHint: 'old', scopes: ['profile:read'], workspaceIds: [], expiresAt: null })
    const replacement = store.rotateApiKey({ email: 'operator@example.com', id: oldKey.id, secret: 'new-secret', tokenHint: 'new' })
    expect(replacement?.id).not.toBe(oldKey.id)
    expect(store.authenticateApiKey('old-secret')).toBeNull()
    expect(store.authenticateApiKey('new-secret')).toMatchObject({ email: 'operator@example.com' })
  })

  it('invalidates all existing sessions by incrementing the account version', async () => {
    const store = await import('./store.ts')
    store.getProfile('operator@example.com', 'Operator', '')
    expect(store.getSessionVersion('operator@example.com')).toBe(1)
    store.incrementSessionVersion('operator@example.com')
    expect(store.getSessionVersion('operator@example.com')).toBe(2)
  })

  it('backs up, verifies and restores a clean database', async () => {
    const store = await import('./store.ts')
    store.getProfile('operator@example.com', 'Original Name', '')
    const backupPath = join(stateDir, 'backups', 'verified.sqlite')
    await store.backupStore(backupPath)
    store.updateProfile('operator@example.com', { name: 'Changed Name' })
    expect(store.getProfile('operator@example.com', '', '').name).toBe('Changed Name')
    store.closeStoreForTests()
    writeFileSync(join(stateDir, 'infrabinder.sqlite-wal'), 'stale post-backup WAL')
    writeFileSync(join(stateDir, 'infrabinder.sqlite-shm'), 'stale shared memory')
    store.restoreStoreFromBackup(backupPath)
    expect(existsSync(join(stateDir, 'infrabinder.sqlite-wal'))).toBe(false)
    expect(existsSync(join(stateDir, 'infrabinder.sqlite-shm'))).toBe(false)
    expect(store.getProfile('operator@example.com', '', '').name).toBe('Original Name')
  })

  it('tracks active sessions and rejects unknown or revoked sessions', async () => {
    const store = await import('./store.ts')
    store.registerSession('session-one', 'operator@example.com', new Date(Date.now() + 60_000).toISOString())
    expect(store.validateAndTouchSession('session-one', 60)).toBe(true)
    expect(store.validateAndTouchSession('missing-session', 60)).toBe(false)
    store.revokeSession('session-one', 'operator@example.com', new Date(Date.now() + 60_000).toISOString())
    expect(store.validateAndTouchSession('session-one', 60)).toBe(false)
  })

  it('caps active sessions per profile', async () => {
    const store = await import('./store.ts')
    const expiresAt = new Date(Date.now() + 60_000).toISOString()
    for (let index = 0; index < 25; index += 1) {
      store.registerSession(`bounded-session-${String(index).padStart(2, '0')}`, 'bounded@example.com', expiresAt)
    }
    expect(store.validateAndTouchSession('bounded-session-00', 60)).toBe(false)
    expect(store.validateAndTouchSession('bounded-session-24', 60)).toBe(true)
  })

  it('isolates synchronized workspaces and rejects stale writes', async () => {
    const store = await import('./store.ts')
    const created = store.saveSyncedWorkspace({ email: 'owner@example.com', workspaceId: 'ws-secure', name: 'Secure workspace', encryptedPayload: 'cipher-v1', checksum: 'a'.repeat(64), baseVersion: 0 })
    expect(created.status).toBe('created')
    expect(created.workspace).toMatchObject({ version: 1, role: 'owner' })
    expect(store.getSyncedWorkspace('outsider@example.com', 'ws-secure')).toBeNull()
    expect(store.saveSyncedWorkspace({ email: 'owner@example.com', workspaceId: 'ws-secure', name: 'Secure workspace', encryptedPayload: 'stale', checksum: 'b'.repeat(64), baseVersion: 0 })).toMatchObject({ status: 'conflict', currentVersion: 1 })
    const updated = store.saveSyncedWorkspace({ email: 'owner@example.com', workspaceId: 'ws-secure', name: 'Secure workspace', encryptedPayload: 'cipher-v2', checksum: 'c'.repeat(64), baseVersion: 1 })
    expect(updated).toMatchObject({ status: 'updated', workspace: { version: 2 } })
    expect(store.listWorkspaceSyncEvents('owner@example.com', 'ws-secure')).toHaveLength(2)

    const organizationId = created.workspace!.organizationId
    expect(store.setOrganizationMemberRole({ actorEmail: 'owner@example.com', organizationId, memberEmail: 'auditor@example.com', role: 'viewer' })).toBe('updated')
    expect(store.listOrganizationMembers('auditor@example.com', organizationId)).toEqual(expect.arrayContaining([expect.objectContaining({ email: 'auditor@example.com', role: 'viewer' })]))
    expect(store.getSyncedWorkspace('auditor@example.com', 'ws-secure')).toMatchObject({ role: 'viewer', version: 2 })
    expect(store.saveSyncedWorkspace({ email: 'auditor@example.com', workspaceId: 'ws-secure', name: 'Secure workspace', encryptedPayload: 'forbidden', checksum: 'd'.repeat(64), baseVersion: 2 })).toMatchObject({ status: 'forbidden' })
    expect(store.setOrganizationMemberRole({ actorEmail: 'auditor@example.com', organizationId, memberEmail: 'other@example.com', role: 'editor' })).toBe('forbidden')
    expect(store.setOrganizationMemberRole({ actorEmail: 'owner@example.com', organizationId, memberEmail: 'owner@example.com', role: 'administrator' })).toBe('last_owner_required')
    expect(store.setOrganizationMemberRole({ actorEmail: 'owner@example.com', organizationId, memberEmail: 'second-owner@example.com', role: 'owner' })).toBe('updated')
    expect(store.setOrganizationMemberRole({ actorEmail: 'owner@example.com', organizationId, memberEmail: 'owner@example.com', role: 'administrator' })).toBe('updated')
    expect(store.setOrganizationMemberRole({ actorEmail: 'owner@example.com', organizationId, memberEmail: 'second-owner@example.com', role: 'viewer' })).toBe('forbidden')
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSeedData } from './repositorySeed'
import { pullEncryptedWorkspace, pushEncryptedWorkspace } from './workspaceSync'

afterEach(() => vi.unstubAllGlobals())

describe('encrypted workspace synchronization', () => {
  it('uploads ciphertext only and restores a checksum-verified workspace', async () => {
    const data = createSeedData()
    const workspace = data.workspaces[0]
    let storedBody: Record<string, unknown> = {}

    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        storedBody = JSON.parse(String(init.body))
        return response({ workspace: remoteWorkspace(workspace.id, workspace.name, storedBody) }, 201)
      }
      return response({ workspace: remoteWorkspace(workspace.id, workspace.name, storedBody) })
    }))

    await pushEncryptedWorkspace({ workspace, data, passphrase: 'correct horse battery staple', organizationId: 'org-1', baseVersion: 0 })
    expect(String(storedBody.encryptedPayload)).not.toContain(workspace.name)
    expect(storedBody.checksum).toMatch(/^[a-f0-9]{64}$/)

    const restored = await pullEncryptedWorkspace(workspace.id, 'org-1', 'correct horse battery staple')
    expect(restored.payload.meta.workspaceId).toBe(workspace.id)
    expect(restored.payload.meta.scope).toBe('workspace')
  })

  it('refuses a server payload whose checksum does not match', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ workspace: { ...remoteWorkspace('ws-1', 'Test', { encryptedPayload: '{}' }), checksum: '0'.repeat(64) } })))
    await expect(pullEncryptedWorkspace('ws-1', 'org-1', 'correct horse battery staple')).rejects.toThrow('integrity check failed')
  })

  it('addresses the copy of the chosen organization', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url)
      return response({ workspace: { ...remoteWorkspace('ws-1', 'Test', {}), checksum: '0'.repeat(64) } })
    }))
    await pullEncryptedWorkspace('ws-1', 'org-2', 'correct horse battery staple').catch(() => undefined)
    expect(urls).toEqual([expect.stringContaining('/sync/workspaces/ws-1?organizationId=org-2')])
  })
})

function remoteWorkspace(id: string, name: string, body: Record<string, unknown>) {
  return {
    id,
    organizationId: 'org-1',
    name,
    version: 1,
    encryptedPayload: String(body.encryptedPayload ?? '{}'),
    checksum: String(body.checksum ?? '0'.repeat(64)),
    updatedAt: '2026-07-29T12:00:00.000Z',
    updatedBy: 'owner@example.com',
    role: 'owner',
  }
}

function response(body: unknown, status = 200) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) } as Response)
}

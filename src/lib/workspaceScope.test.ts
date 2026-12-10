import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import { buildScopedWorkspaceData } from './workspaceScope'

describe('workspace scope helper', () => {
  it('filters all active workspace collections by workspace id', () => {
    const data = createSeedData()
    const acme = buildScopedWorkspaceData(data, 'ws-acme')
    const nova = buildScopedWorkspaceData(data, 'ws-nova')

    expect(acme.assets.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(acme.users.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(acme.networkObjects.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(acme.tags.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(nova.assets.every((item) => item.workspaceId === 'ws-nova')).toBe(true)
    expect(nova.assets.some((item) => item.id === 'ast-acme-lpmag02')).toBe(false)
  })
})

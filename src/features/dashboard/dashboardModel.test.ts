import { describe, expect, it } from 'vitest'
import { createSeedData } from '../../lib/repositorySeed'
import { defaultAppSettings } from '../../lib/settings'
import { buildScopedWorkspaceData } from '../../lib/workspaceScope'
import { buildWorkspaceDashboardModel } from './dashboardModel'

describe('dashboard model', () => {
  it('builds workspace-scoped dashboard data without leaking other workspaces', () => {
    const data = createSeedData()
    const workspace = data.workspaces.find((item) => item.id === 'ws-acme')!
    const scoped = buildScopedWorkspaceData(data, workspace.id)

    const dashboard = buildWorkspaceDashboardModel({
      workspace,
      data,
      scoped,
      settings: defaultAppSettings,
    })

    expect(scoped.assets.every((asset) => asset.workspaceId === workspace.id)).toBe(true)
    expect(scoped.assets.some((asset) => asset.id === 'ast-nova-bookkeeping01')).toBe(false)
    expect(dashboard.cockpit.needsAttention).toBeGreaterThanOrEqual(0)
    expect(dashboard.openCaptures.every((note) => note.workspaceId === workspace.id)).toBe(true)
    expect(dashboard.qualityRows.map(([label]) => label)).toEqual([
      'Users',
      'Assets',
      'Services',
      'Procedures',
      'Network',
      'Known Issues',
    ])
  })
})

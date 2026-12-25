import { expect, it } from 'vitest'
import { exportWorkspaceData } from './importExport'
import { deleteWorkspaceRecords } from './recordDeletion'
import { createSeedData } from './repositorySeed'
import { applyRemoteWorkspace } from './workspaceSyncMerge'

it('brings a workspace back that was deleted in this browser after the last synchronization', () => {
  const data = createSeedData()
  const remote = exportWorkspaceData(data, 'ws-acme')
  const result = applyRemoteWorkspace(deleteWorkspaceRecords(data, 'ws-acme'), remote, remote.data)

  expect(result.data.workspaces.some((item) => item.id === 'ws-acme')).toBe(true)
  expect(result.data.assets.filter((item) => item.workspaceId === 'ws-acme')).toHaveLength(remote.data.assets.length)
  expect(result.summary.added).toBeGreaterThan(remote.data.assets.length)
})

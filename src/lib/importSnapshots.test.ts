import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  createPreImportSnapshot,
  deleteImportSnapshot,
  restoreImportSnapshotData,
  summarizeImportSnapshot,
} from './importSnapshots'

describe('import rollback snapshots', () => {
  it('creates a pre-import snapshot with metadata and payload', () => {
    const data = createSeedData()
    const snapshots = createPreImportSnapshot([], data, 'merge', '2026-06-27T08:00:00.000Z')

    expect(snapshots).toHaveLength(1)
    expect(snapshots[0].snapshotType).toBe('pre_import_snapshot')
    expect(snapshots[0].importMode).toBe('merge')
    expect(snapshots[0].payload.workspaces.length).toBe(data.workspaces.length)
  })

  it('keeps only the three newest snapshots', () => {
    const data = createSeedData()
    const first = createPreImportSnapshot([], data, 'merge', '2026-06-24T08:00:00.000Z')
    const second = createPreImportSnapshot(first, data, 'replace', '2026-06-25T08:00:00.000Z')
    const third = createPreImportSnapshot(second, data, 'single-workspace', '2026-06-26T08:00:00.000Z')
    const fourth = createPreImportSnapshot(third, data, 'merge', '2026-06-27T08:00:00.000Z')

    expect(fourth).toHaveLength(3)
    expect(fourth.map((snapshot) => snapshot.createdAt)).toEqual([
      '2026-06-27T08:00:00.000Z',
      '2026-06-26T08:00:00.000Z',
      '2026-06-25T08:00:00.000Z',
    ])
  })

  it('records newer import merge modes for rollback context', () => {
    const data = createSeedData()
    const snapshots = createPreImportSnapshot([], data, 'merge-overwrite', '2026-06-27T08:00:00.000Z')

    expect(snapshots[0].importMode).toBe('merge-overwrite')
    expect(summarizeImportSnapshot(snapshots[0])).toContain('merge-overwrite')
  })

  it('restores snapshot payload by id', () => {
    const data = createSeedData()
    const snapshots = createPreImportSnapshot([], data, 'replace', '2026-06-27T08:00:00.000Z')
    const restored = restoreImportSnapshotData(snapshots, snapshots[0].id)

    expect(restored.workspaces.map((workspace) => workspace.name)).toContain('ACME Logistics')
  })

  it('deletes a snapshot by id', () => {
    const snapshots = createPreImportSnapshot([], createSeedData(), 'replace', '2026-06-27T08:00:00.000Z')

    expect(deleteImportSnapshot(snapshots, snapshots[0].id)).toEqual([])
  })
})

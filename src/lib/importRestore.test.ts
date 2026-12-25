import { describe, expect, it } from 'vitest'
import type { LocalFirstData } from '../types/dataContracts'
import { createDemoSeedData } from './demoSeed'
import { applyImportPlan, buildImportPreview, exportAllData, exportWorkspaceData, type BackupPayload } from './importExport'
import { applyRemoteWorkspace } from './workspaceSyncMerge'
import { decryptBackupPayload, encryptBackupPayload } from './encryptedBackups'

const local = createDemoSeedData()
const [first, second] = local.workspaces
const reread = (payload: unknown) => JSON.parse(JSON.stringify(payload)) as BackupPayload
const own = <T extends { workspaceId: string }>(items: T[], workspaceId: string) => items.filter((item) => item.workspaceId === workspaceId)
const counts = (data: LocalFirstData) => Object.fromEntries(Object.entries(data).filter(([name]) => name !== 'auditEvents').map(([name, items]) => [name, items.length]))

describe('restoring a backup', () => {
  it('overwriting with your own full backup keeps every workspace and record', () => {
    const result = applyImportPlan(local, reread(exportAllData(local)), { mode: 'merge-overwrite' })
    expect(counts(result.data)).toEqual(counts(local))
  })

  it('leaves records of other customers alone when names, tags or VLANs are equal', () => {
    const vendor = local.vendors[0]
    const other = local.workspaces.find((item) => item.id !== vendor.workspaceId)!
    const incoming = exportWorkspaceData({ ...local, vendors: [{ ...vendor, id: 'vendor-same-name', workspaceId: other.id }] }, other.id)
    expect(buildImportPreview(incoming, local).conflicts.filter((item) => item.type.startsWith('duplicate-'))).toEqual([])
    const result = applyImportPlan(local, incoming, { mode: 'merge-overwrite' })
    expect(result.data.vendors.map((item) => item.id)).toEqual(expect.arrayContaining([vendor.id, 'vendor-same-name']))
  })

  it('never replaces a record of another workspace that happens to have the same id', () => {
    const asset = local.assets.find((item) => item.workspaceId === first.id)!
    const backup = exportWorkspaceData(local, second.id)
    backup.data.assets = [{ ...asset, workspaceId: second.id, name: 'Foreign record' }]
    const result = applyImportPlan(local, backup, { mode: 'merge-overwrite' })
    expect(result.data.assets.find((item) => item.id === asset.id)).toMatchObject({ workspaceId: first.id, name: asset.name })
    expect(result.report.skippedCount).toBe(1)
  })

  it('updates the matching record in place, so links to it keep working', () => {
    const service = local.services.find((item) => item.workspaceId === first.id && item.assetIds.length)!
    const asset = local.assets.find((item) => item.id === service.assetIds[0])!
    const backup = exportWorkspaceData(local, first.id)
    backup.data.assets = [{ ...asset, id: 'ast-from-elsewhere', name: 'Renamed on another laptop' }]
    backup.data.services = [{ ...service, assetIds: ['ast-from-elsewhere'] }]
    const result = applyImportPlan(local, backup, { mode: 'merge-overwrite' })
    expect(result.data.assets.find((item) => item.id === asset.id)?.name).toBe('Renamed on another laptop')
    expect(result.data.assets.some((item) => item.id === 'ast-from-elsewhere')).toBe(false)
    expect(result.data.services.find((item) => item.id === service.id)?.assetIds).toEqual([asset.id])
  })

  it('imports a workspace next to a different one with the same name', () => {
    const backup = exportWorkspaceData({ ...local, workspaces: [{ ...first, id: 'ws-second-browser' }], sites: [{ ...local.sites[0], id: 'site-second-browser', workspaceId: 'ws-second-browser' }] }, 'ws-second-browser')
    const result = applyImportPlan(local, backup, { mode: 'merge-new' })
    expect(result.data.workspaces.map((item) => item.id)).toEqual(expect.arrayContaining([first.id, 'ws-second-browser']))
    expect(result.data.sites.some((item) => item.id === 'site-second-browser')).toBe(true)
    expect(result.report.warnings.join(' ')).toContain('name already exists')
  })

  it('brings the change history of an imported workspace along', () => {
    const event = { id: 'audit-from-backup', workspaceId: second.id, entityType: 'Asset', entityId: 'x', action: 'update' as const, timestamp: '2026-01-01T00:00:00.000Z', actor: 'local user', summary: 'Earlier change' }
    const emptied = { ...local, workspaces: local.workspaces.filter((item) => item.id !== second.id) }
    const result = applyImportPlan(emptied, exportWorkspaceData({ ...local, auditEvents: [event] }, second.id), { mode: 'merge-new' })
    expect(result.data.auditEvents.map((item) => item.id)).toContain('audit-from-backup')
  })

  it('puts one workspace back exactly as in the backup and leaves the others', () => {
    const changed = {
      ...local,
      workspaces: local.workspaces.map((item) => ({ ...item, name: `${item.name} (edited)` })),
      assets: [...local.assets, { ...local.assets.find((item) => item.workspaceId === first.id)!, id: 'ast-added-later', assetTag: 'LATER' }],
    }
    const result = applyImportPlan(changed, reread(exportAllData(local)), { mode: 'replace-workspace', workspaceId: first.id })
    expect(result.data.workspaces.find((item) => item.id === first.id)?.name).toBe(first.name)
    expect(result.data.workspaces.find((item) => item.id === second.id)?.name).toBe(`${second.name} (edited)`)
    expect(result.data.assets.some((item) => item.id === 'ast-added-later')).toBe(false)
  })
})

describe('importing as a new workspace', () => {
  it('keeps every link inside the copy', () => {
    const result = applyImportPlan(local, reread(exportWorkspaceData(local, first.id)), { mode: 'import-as-new-workspace', workspaceId: first.id })
    const copy = result.data.workspaces.find((item) => item.id !== first.id && item.name.startsWith(first.name))!
    const links = (data: LocalFirstData, workspaceId: string) => Object.entries(data)
      .filter(([name]) => name !== 'auditEvents' && name !== 'templates')
      .flatMap(([name, items]) => own(items as { workspaceId: string }[], workspaceId).flatMap((item) => Object.entries(item)
        .filter(([key, value]) => key.endsWith('Ids') && Array.isArray(value))
        .map(([key, value]) => `${name}.${key}:${(value as unknown as string[]).length}`)))
      .sort()
    expect(links(result.data, copy.id)).toEqual(links(local, first.id))
    const oldIds = new Set(Object.values(local).flatMap((items) => own(items as { id: string; workspaceId: string }[], first.id).map((item) => item.id)))
    const referenced = JSON.stringify(Object.entries(result.data).filter(([name]) => name !== 'auditEvents').map(([, items]) => own(items as { workspaceId: string }[], copy.id)))
    expect([...oldIds].filter((id) => referenced.includes(`"${id}"`))).toEqual([])
  })

  it('does not add a second set of shared templates', () => {
    const result = applyImportPlan(local, reread(exportAllData(local)), { mode: 'import-as-new-workspace', workspaceId: first.id })
    expect(result.data.templates).toHaveLength(local.templates.length)
  })
})

describe('checking the file', () => {
  const backup = () => reread(exportWorkspaceData(local, first.id))

  it('does not fill a partial backup with demo records', () => {
    const payload = backup()
    payload.data = { workspaces: payload.data.workspaces } as LocalFirstData
    const result = applyImportPlan(local, payload, { mode: 'replace' })
    expect(result.data.workspaces).toHaveLength(1)
    expect(result.data.assets).toEqual([])
    expect(result.data.users).toEqual([])
  })

  it('refuses a backup of a newer version and a damaged one', () => {
    const payload = backup()
    expect(() => buildImportPreview({ ...payload, meta: { ...payload.meta, version: 99 } }, local)).toThrow(/newer version/i)
    expect(() => buildImportPreview({ ...payload, data: { ...payload.data, assets: 'broken' } }, local)).toThrow(/assets/i)
    expect(() => buildImportPreview({ ...payload, data: { ...payload.data, workspaces: [] } }, local)).toThrow(/workspace/i)
  })

  it('accepts text that only mentions passwords', () => {
    const payload = backup()
    payload.data.workspaces[0].name = 'Password vault migration'
    payload.data.assets[0].notes = 'The user can request a password reset.'
    expect(buildImportPreview(payload, local).warnings.join(' ')).not.toMatch(/looks like a password/i)
  })

  it('warns about a real secret value without refusing the backup', () => {
    const payload = backup()
    payload.data.assets[0].notes = 'pw: Welkom123!'
    const preview = buildImportPreview(payload, local)
    expect(preview.secretLocations).toEqual([`assets: ${payload.data.assets[0].name} (notes)`])
    expect(JSON.stringify(preview.warnings)).not.toContain('Welkom123!')
  })

  it('drops embedded file contents', () => {
    const payload = backup()
    payload.data.attachments = [{ id: 'att-embedded', workspaceId: first.id, linkedObjectType: 'workspace', linkedObjectId: first.id, fileName: 'a.txt', fileType: 'text/plain', fileSize: 1, description: '', category: 'other', storageRef: '', blobDataUrl: 'data:,x', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }]
    expect(applyImportPlan(local, payload, { mode: 'merge-overwrite' }).data.attachments.find((item) => item.id === 'att-embedded')?.blobDataUrl).toBeUndefined()
  })
})

describe('applying a synchronized workspace', () => {
  const service = local.services.find((item) => item.workspaceId === first.id)!
  const rename = (data: LocalFirstData, name: string): LocalFirstData => ({ ...data, services: data.services.map((item) => item.id === service.id ? { ...item, name } : item) })
  const base = exportWorkspaceData(local, first.id).data

  it('takes over a colleague’s edits and deletions and keeps other workspaces', () => {
    const remote = exportWorkspaceData({ ...rename(local, 'Renamed by a colleague'), knownIssues: [] }, first.id)
    const result = applyRemoteWorkspace(local, remote, base)
    expect(result.data.services.find((item) => item.id === service.id)?.name).toBe('Renamed by a colleague')
    expect(own(result.data.knownIssues, first.id)).toEqual([])
    expect(own(result.data.knownIssues, second.id)).toHaveLength(own(local.knownIssues, second.id).length)
    expect(result.summary.changed).toBeGreaterThan(0)
    expect(result.summary.removed).toBe(own(local.knownIssues, first.id).length)
  })

  it('keeps local edits made since the last synchronization', () => {
    const mine = { ...local, services: [...local.services, { ...service, id: 'srv-local', name: 'Only here' }] }
    const result = applyRemoteWorkspace(mine, exportWorkspaceData(rename(local, 'Renamed by a colleague'), first.id), base)
    expect(result.data.services.find((item) => item.id === 'srv-local')?.name).toBe('Only here')
    expect(result.data.services.find((item) => item.id === service.id)?.name).toBe('Renamed by a colleague')
    expect(result.summary.keptLocal).toBeGreaterThan(0)
  })

  it('without an earlier synchronization the remote copy wins and local-only records stay', () => {
    const mine = { ...rename(local, 'Old local name'), services: [...rename(local, 'Old local name').services, { ...service, id: 'srv-local', name: 'Only here' }] }
    const result = applyRemoteWorkspace(mine, exportWorkspaceData(rename(local, 'Remote name'), first.id))
    expect(result.data.services.find((item) => item.id === service.id)?.name).toBe('Remote name')
    expect(result.data.services.some((item) => item.id === 'srv-local')).toBe(true)
  })

  it('adds a workspace that this browser does not have yet', () => {
    const elsewhere = { ...local, workspaces: local.workspaces.filter((item) => item.id !== first.id), assets: local.assets.filter((item) => item.workspaceId !== first.id) }
    const result = applyRemoteWorkspace(elsewhere, exportWorkspaceData(local, first.id))
    expect(result.data.workspaces.some((item) => item.id === first.id)).toBe(true)
    expect(own(result.data.assets, first.id)).toHaveLength(own(local.assets, first.id).length)
  })
})

it('derives new backup keys with 600,000 rounds and still opens older files', async () => {
  const payload = exportWorkspaceData(local, first.id)
  const encrypted = await encryptBackupPayload(payload, 'correct horse battery')
  expect(encrypted.meta.iterations).toBe(600_000)
  expect((await decryptBackupPayload(encrypted, 'correct horse battery')).meta.workspaceId).toBe(first.id)
  const older = await encryptBackupPayload(payload, 'correct horse battery', undefined, 210_000)
  expect((await decryptBackupPayload(older, 'correct horse battery')).meta.workspaceId).toBe(first.id)
  await expect(decryptBackupPayload({ ...older, meta: { ...older.meta, iterations: 1e12 } }, 'correct horse battery')).rejects.toThrow()
})

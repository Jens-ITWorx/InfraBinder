import { describe, expect, it } from 'vitest'
import { applyCaptureOutputConversion, applyConvertedCapture, buildCaptureSuggestions, buildKnownIssueDraftFromCapture, buildProcedureDraftFromCapture } from './capture'
import { buildCaptureSave } from './captureCreate'
import { createSeedData } from './repositorySeed'

const base = createSeedData()
const links = (text: string, workspaceId = 'ws-acme') => buildCaptureSuggestions(base, workspaceId, text).linkedObjectIds
const input = { rawText: 'LP-MAG-02 needs a new roller', captureType: 'raw_note' as const, linkedObjectIds: ['ast-acme-lpmag02'] }

describe('capture suggestions', () => {
  it('never link on a bare number or on part of a longer word', () => {
    expect(links('Replaced 40 keyboards and 24 mice')).toEqual([])
    expect(links('LP-MAG-021 arrived')).not.toContain('ast-acme-lpmag02')
    expect(links('Host 192.168.40.220 is new')).not.toContain('ast-acme-lpmag02')
  })

  it('still link a VLAN, a port and an address that are named as such', () => {
    expect(links('vlan40 is slow')).toContain('net-acme-vlan40')
    expect(links('check port 24')).toContain('net-acme-swmag01-p24')
    expect(links('No reply from 192.168.40.22.')).toContain('ast-acme-lpmag02')
  })

  it('do not pick a port when several switches have one with that label', () => {
    const port = base.networkObjects.find((item) => item.id === 'net-acme-swmag01-p24')!
    const data = { ...base, networkObjects: [...base.networkObjects, { ...port, id: 'net-other-p24', parentNetworkObjectId: 'net-other' }] }

    expect(buildCaptureSuggestions(data, 'ws-acme', 'check port 24').linkedObjectIds).not.toContain('net-other-p24')
    expect(buildCaptureSuggestions(data, 'ws-acme', 'check port 24').linkedObjectIds).not.toContain('net-acme-swmag01-p24')
    expect(buildCaptureSuggestions(data, 'ws-acme', 'check port 24 on SW-MAG-01').linkedObjectIds).toContain('net-acme-swmag01-p24')
  })
})

describe('saving a capture', () => {
  it('refuses a real secret and says why, but accepts text about one', () => {
    expect(buildCaptureSave(base, 'ws-acme', { ...input, rawText: 'admin password: Welkom2024!' })).toEqual({ error: expect.stringMatching(/password/i) })
    expect(buildCaptureSave(base, 'ws-acme', { ...input, rawText: 'User forgot the password, reset done' })).not.toHaveProperty('error')
  })

  it('saves the links the user kept and nothing else', () => {
    const save = buildCaptureSave(base, 'ws-acme', { ...input, linkedObjectIds: [] })

    expect('next' in save && save.next.captureNotes[0]).toMatchObject({ rawText: input.rawText, linkedObjectIds: [] })
  })

  it('gives captures made in the same millisecond their own id', () => {
    const ids = [1, 2, 3].map(() => buildCaptureSave(base, 'ws-acme', input)).map((save) => 'next' in save ? save.next.captureNotes[0].id : '')

    expect(new Set(ids).size).toBe(3)
  })

  it('stores evidence with the capture, or neither when the evidence is refused', () => {
    const file = new File(['x'], 'label.png', { type: 'image/png' })
    const save = buildCaptureSave(base, 'ws-acme', { ...input, attachmentFile: file })
    const refused = buildCaptureSave(base, 'ws-acme', { ...input, attachmentFile: file, attachmentDescription: 'password: Welkom2024!' })

    expect('next' in save && save.next.attachments[0]).toMatchObject({ linkedObjectType: 'captureNote', linkedObjectId: 'next' in save ? save.next.captureNotes[0].id : '', storageRef: 'next' in save ? `attachment:${save.attachmentId}` : '' })
    expect('next' in save && save.events).toHaveLength(2)
    expect(refused).toHaveProperty('error')
  })
})

describe('capture evidence', () => {
  const note = { id: 'cap-e', workspaceId: 'ws-acme', title: 'Queue stuck', rawText: 'Queue stuck again', captureType: 'raw_note' as const, status: 'inbox' as const, linkedObjectIds: ['csv-asset', 'srv-acme-print', 'loc-acme-wh-server'], createdAt: '', updatedAt: '' }
  const attachment = { id: 'att-e', workspaceId: 'ws-acme', linkedObjectType: 'captureNote' as const, linkedObjectId: note.id, fileName: 'a.png', fileType: 'image/png', fileSize: 1, description: '', category: 'screenshot' as const, storageRef: 'attachment:att-e', createdAt: '', updatedAt: '' }
  const data = { ...base, assets: [...base.assets, { ...base.assets.find((item) => item.workspaceId === 'ws-acme')!, id: 'csv-asset', notes: '' }], captureNotes: [note], attachments: [attachment] }

  it.each([
    ['asset_note', 'asset', 'csv-asset'],
    ['service_note', 'service', 'srv-acme-print'],
    ['location_note', 'location', 'loc-acme-wh-server'],
  ] as const)('moves along with %s, which adds the text once', (type, linkedObjectType, linkedObjectId) => {
    const first = applyCaptureOutputConversion(data, 'ws-acme', note.id, { type })
    const again = applyCaptureOutputConversion(first.data, 'ws-acme', note.id, { type })
    const target = [...again.data.assets, ...again.data.services, ...again.data.locations].find((item) => item.id === linkedObjectId)!

    expect(first.data.attachments[0]).toMatchObject({ linkedObjectType, linkedObjectId })
    expect(target.notes?.split('Queue stuck again')).toHaveLength(2)
  })

  it('moves to the created object when its title was edited', () => {
    const issue = { ...buildKnownIssueDraftFromCapture(note), title: 'Spooler hangs after a power cut' }
    const result = applyConvertedCapture(data, { captureId: note.id, target: 'knownIssue' }, { ...data, knownIssues: [issue, ...data.knownIssues] }, 'knownIssue', 'known issue')

    expect(result.next.attachments[0]).toMatchObject({ linkedObjectType: 'knownIssue', linkedObjectId: issue.id })
  })

  it('links a procedure to its assets and services whatever their id looks like', () => {
    expect(buildProcedureDraftFromCapture(data, note)).toMatchObject({ relatedAssetIds: ['csv-asset'], relatedServiceIds: ['srv-acme-print'] })
  })
})

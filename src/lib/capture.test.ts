import { describe, expect, it } from 'vitest'
import type { CaptureNote } from '../types'
import { validateAttachmentDraft } from './attachments'
import {
  appendCaptureToAssetNote,
  appendCaptureToServiceNote,
  applyCaptureBulkAction,
  applyCaptureOutputConversion,
  buildCaptureAttachmentDraft,
  buildCaptureTriageBoard,
  buildCaptureSuggestions,
  buildKnownIssueDraftFromCapture,
  buildProcedureDraftFromCapture,
  filterCaptureNotesForWorkspace,
  applyConvertedCapture,
  markCaptureStatus,
  markCaptureDismissed,
  markCaptureProcessed,
  validateCaptureDraft,
} from './capture'
import { createSeedData } from './repositorySeed'

describe('capture inbox helpers', () => {
  it('validates capture notes and sanitizes linked objects to the active workspace', () => {
    const data = createSeedData()
    const result = validateCaptureDraft({
      id: 'cap-test',
      workspaceId: 'ws-acme',
      rawText: 'LP-MAG-02 queue hangs after power loss',
      captureType: 'known_issue_candidate',
      status: 'inbox',
      linkedObjectIds: ['ast-acme-lpmag02', 'ast-nova-lap204'],
    }, data, 'ws-acme')

    expect(result.errors).toEqual({})
    expect(result.value.linkedObjectIds).toEqual(['ast-acme-lpmag02'])

    expect(validateCaptureDraft({ rawText: '' }, data, 'ws-acme').errors.rawText).toMatch(/required/i)
    expect(validateCaptureDraft({ rawText: 'Contains API token abc123def' }, data, 'ws-acme').errors.rawText).toMatch(/secret/i)
  })

  it('keeps capture filtering workspace-scoped', () => {
    const data = createSeedData()

    expect(filterCaptureNotesForWorkspace(data.captureNotes, 'ws-acme').every((note) => note.workspaceId === 'ws-acme')).toBe(true)
    expect(filterCaptureNotesForWorkspace(data.captureNotes, 'ws-nova').some((note) => note.rawText.includes('LP-MAG-02'))).toBe(false)
  })

  it('suggests local assets and services from raw text without AI', () => {
    const data = createSeedData()

    const assetSuggestions = buildCaptureSuggestions(data, 'ws-acme', 'AST-ACME-1082 has print queue errors on 192.168.40.22')
    expect(assetSuggestions.linkedObjectIds).toContain('ast-acme-lpmag02')
    expect(assetSuggestions.linkedObjectIds).toContain('srv-acme-print')
    expect(assetSuggestions.suggestedTargetType).toBe('known_issue')
    expect(assetSuggestions.reason).toMatch(/local workspace data/i)

    const backupSuggestions = buildCaptureSuggestions(data, 'ws-acme', 'Backup restore test is overdue')
    expect(backupSuggestions.linkedObjectIds).toContain('srv-acme-backup')
    expect(backupSuggestions.captureType).toBe('review_reminder')

    const procedureSuggestions = buildCaptureSuggestions(data, 'ws-acme', 'procedure stappen voor wifi reset aanvullen')
    expect(procedureSuggestions.captureType).toBe('procedure_idea')
  })

  it('suggests scoped network objects from VLAN, subnet and port text', () => {
    const data = createSeedData()

    const acmeSuggestions = buildCaptureSuggestions(data, 'ws-acme', 'VLAN 40 subnet 192.168.40.0/24 op poort 24 nakijken')
    expect(acmeSuggestions.suggestedTargetType).toBe('network')
    expect(acmeSuggestions.linkedObjectIds).toContain('net-acme-vlan40')
    expect(acmeSuggestions.linkedObjectIds).toContain('net-acme-subnet40')
    expect(acmeSuggestions.linkedObjectIds).toContain('net-acme-swmag01-p24')

    const novaSuggestions = buildCaptureSuggestions(data, 'ws-nova', 'VLAN 40 subnet 192.168.40.0/24 op poort 24 nakijken')
    expect(novaSuggestions.linkedObjectIds).not.toContain('net-acme-vlan40')
  })

  it('links a port only when the text tells which device it is on', () => {
    const seed = createSeedData()
    const port = seed.networkObjects.find((item) => item.id === 'net-acme-swmag01-p24')!
    const named = (id: string, parentNetworkObjectId: string, label: string) => ({ ...port, id, parentNetworkObjectId, name: label, portLabel: label })
    const data = { ...seed, networkObjects: [...seed.networkObjects,
      { ...seed.networkObjects.find((item) => item.id === port.parentNetworkObjectId)!, id: 'net-sw2', name: 'SW-MAG-02' },
      named('p1', port.parentNetworkObjectId!, 'Gi1/0/9'), named('p2', 'net-sw2', 'Gi1/0/9'), named('p3', 'net-sw2', 'Te1/1-A.2')] }
    const links = (text: string) => buildCaptureSuggestions(data, 'ws-acme', text).linkedObjectIds.filter((id) => ['p1', 'p2', 'p3'].includes(id))

    expect(links('Gi1/0/9 is down')).toEqual([])
    expect(links('port Gi1/0/9 is down')).toEqual([])
    expect(links('SW-MAG-02 port Gi1/0/9 is down')).toEqual(['p2'])
    expect(links('SW-MAG-02: Gi1/0/9 is down')).toEqual(['p2'])
    expect(links('Check port Te1/1-A.2.')).toEqual(['p3'])
    expect(links('SW-MAG-01 port Te1/1-A.2')).toEqual([])
  })

  it('builds structured known issue and procedure drafts from a capture', () => {
    const note: CaptureNote = {
      id: 'cap-test',
      workspaceId: 'ws-acme',
      title: 'Printer queue hangs',
      rawText: 'LP-MAG-02 queue hangs after power loss. Clear spooler and power-cycle printer.',
      captureType: 'known_issue_candidate',
      status: 'inbox',
      linkedObjectIds: ['ast-acme-lpmag02'],
      createdAt: '2026-06-26T08:00:00.000Z',
      updatedAt: '2026-06-26T08:00:00.000Z',
    }

    const issueDraft = buildKnownIssueDraftFromCapture(note, '2026-06-26T09:00:00.000Z')
    expect(issueDraft.title).toBe('Printer queue hangs')
    expect(issueDraft.symptoms).toContain('LP-MAG-02 queue hangs')
    expect(issueDraft.linkedObjectIds).toEqual(['ast-acme-lpmag02'])

    const procedureDraft = buildProcedureDraftFromCapture(createSeedData(), note, '2026-06-26T09:00:00.000Z')
    expect(procedureDraft.title).toBe('Printer queue hangs')
    expect(procedureDraft.steps).toEqual(['Review capture note: LP-MAG-02 queue hangs after power loss. Clear spooler and power-cycle printer.'])
  })

  it('processes captures when appending raw text to asset or service notes', () => {
    const data = createSeedData()
    const note = data.captureNotes.find((item) => item.id === 'cap-note-1')!
    const asset = data.assets.find((item) => item.id === 'ast-acme-lpmag02')!
    const service = data.services.find((item) => item.id === 'srv-acme-print')!

    expect(appendCaptureToAssetNote(asset, note).notes).toContain(note.rawText)
    expect(appendCaptureToServiceNote(service, note).notes).toContain(note.rawText)
    expect(markCaptureProcessed(note).status).toBe('processed')
    expect(markCaptureDismissed(note).status).toBe('dismissed')
  })

  it('keeps dismissed captures visible for dismissed filters and counts', () => {
    const data = createSeedData()
    const dismissed = markCaptureDismissed(data.captureNotes.find((item) => item.id === 'cap-note-1')!, '2026-06-26T10:00:00.000Z')

    expect(dismissed.status).toBe('dismissed')
    expect(dismissed.archivedAt).toBeUndefined()
    expect(filterCaptureNotesForWorkspace([dismissed], 'ws-acme')).toEqual([dismissed])
  })

  it('builds a workspace-scoped triage board with active workflow statuses', () => {
    const base = createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!
    const notes: CaptureNote[] = [
      { ...base, id: 'cap-inbox', status: 'inbox', workspaceId: 'ws-acme', linkedObjectIds: ['ast-acme-lpmag02'] },
      { ...base, id: 'cap-triaged', status: 'triaged', workspaceId: 'ws-acme', linkedObjectIds: [] },
      { ...base, id: 'cap-ready', status: 'ready_to_convert', workspaceId: 'ws-acme', linkedObjectIds: ['ast-acme-lpmag02'] },
      { ...base, id: 'cap-waiting', status: 'waiting', workspaceId: 'ws-acme', linkedObjectIds: ['ast-acme-lpmag02'] },
      { ...base, id: 'cap-processed', status: 'processed', workspaceId: 'ws-acme' },
      { ...base, id: 'cap-dismissed', status: 'dismissed', workspaceId: 'ws-acme' },
      { ...base, id: 'cap-nova', status: 'ready_to_convert', workspaceId: 'ws-nova' },
      { ...base, id: 'cap-archived', status: 'triaged', workspaceId: 'ws-acme', archivedAt: '2026-06-26T12:00:00.000Z' },
    ]

    const board = buildCaptureTriageBoard(notes, 'ws-acme')

    expect(board.columns.map((column) => column.id)).toEqual(['inbox', 'triaged', 'ready_to_convert', 'waiting', 'processed', 'dismissed'])
    expect(board.columns.find((column) => column.id === 'triaged')?.title).toBe('Needs linking')
    expect(board.columns.find((column) => column.id === 'ready_to_convert')?.notes.map((note) => note.id)).toEqual(['cap-ready'])
    expect(board.activeCount).toBe(4)
    expect(board.totalCount).toBe(6)
  })

  it('updates capture triage status without archiving the note', () => {
    const note = createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!
    const waiting = markCaptureStatus(note, 'waiting', '2026-06-26T12:00:00.000Z')
    const ready = markCaptureStatus(waiting, 'ready_to_convert', '2026-06-26T12:05:00.000Z')

    expect(waiting.status).toBe('waiting')
    expect(waiting.processedAt).toBeUndefined()
    expect(waiting.updatedAt).toBe('2026-06-26T12:00:00.000Z')
    expect(ready.status).toBe('ready_to_convert')
    expect(ready.archivedAt).toBeUndefined()
  })

  it('bulk updates selected captures with scoped tags, links and review reminder state', () => {
    const data = createSeedData({
      tags: [
        {
          id: 'tag-acme-capture',
          workspaceId: 'ws-acme',
          name: 'capture-review',
          description: '',
          variant: 'amber',
          createdAt: '2026-06-26T08:00:00.000Z',
          updatedAt: '2026-06-26T08:00:00.000Z',
        },
        {
          id: 'tag-nova-capture',
          workspaceId: 'ws-nova',
          name: 'capture-review',
          description: '',
          variant: 'amber',
          createdAt: '2026-06-26T08:00:00.000Z',
          updatedAt: '2026-06-26T08:00:00.000Z',
        },
      ],
      captureNotes: [
        {
          ...createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!,
          id: 'cap-bulk-1',
          workspaceId: 'ws-acme',
          status: 'triaged',
        },
        {
          ...createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!,
          id: 'cap-bulk-2',
          workspaceId: 'ws-acme',
          status: 'waiting',
        },
        {
          ...createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!,
          id: 'cap-bulk-nova',
          workspaceId: 'ws-nova',
          status: 'triaged',
        },
      ],
    })

    const tagged = applyCaptureBulkAction(data, 'ws-acme', ['cap-bulk-1', 'cap-bulk-2', 'cap-bulk-nova'], { type: 'add_tag', tagId: 'tag-acme-capture' }, '2026-06-26T12:00:00.000Z')
    const linked = applyCaptureBulkAction(tagged.data, 'ws-acme', ['cap-bulk-1', 'cap-bulk-2'], { type: 'assign_object', objectId: 'srv-acme-print' }, '2026-06-26T12:05:00.000Z')
    const review = applyCaptureBulkAction(linked.data, 'ws-acme', ['cap-bulk-1', 'cap-bulk-2'], { type: 'mark_review_reminder' }, '2026-06-26T12:10:00.000Z')

    expect(tagged.updatedIds).toEqual(['cap-bulk-1', 'cap-bulk-2'])
    expect(tagged.skippedIds).toEqual(['cap-bulk-nova'])
    expect(review.data.captureNotes.find((note) => note.id === 'cap-bulk-1')?.tagIds).toEqual(['tag-acme-capture'])
    expect(review.data.captureNotes.find((note) => note.id === 'cap-bulk-1')?.linkedObjectIds).toContain('srv-acme-print')
    expect(review.data.captureNotes.find((note) => note.id === 'cap-bulk-1')?.captureType).toBe('review_reminder')
    expect(review.data.captureNotes.find((note) => note.id === 'cap-bulk-1')?.suggestedTargetType).toBe('review')
  })

  it('bulk processes linked captures as notes and skips captures without note targets', () => {
    const data = createSeedData({
      captureNotes: [
        {
          ...createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!,
          id: 'cap-bulk-asset-note',
          workspaceId: 'ws-acme',
          rawText: 'Bulk asset note for LP-MAG-02.',
          linkedObjectIds: ['ast-acme-lpmag02'],
        },
        {
          ...createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!,
          id: 'cap-bulk-no-target',
          workspaceId: 'ws-acme',
          rawText: 'Bulk note without a target.',
          linkedObjectIds: [],
        },
      ],
    })

    const result = applyCaptureBulkAction(data, 'ws-acme', ['cap-bulk-asset-note', 'cap-bulk-no-target'], { type: 'process_as_notes' }, '2026-06-26T12:30:00.000Z')

    expect(result.updatedIds).toEqual(['cap-bulk-asset-note'])
    expect(result.skippedIds).toEqual(['cap-bulk-no-target'])
    expect(result.data.assets.find((asset) => asset.id === 'ast-acme-lpmag02')?.notes).toContain('Bulk asset note for LP-MAG-02.')
    expect(result.data.captureNotes.find((note) => note.id === 'cap-bulk-asset-note')?.status).toBe('processed')
    expect(result.data.captureNotes.find((note) => note.id === 'cap-bulk-no-target')?.status).toBe('inbox')
  })

  it('converts a capture to vendor and network notes inside the active workspace', () => {
    const data = createSeedData({
      captureNotes: [{
        ...createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!,
        id: 'cap-vendor-network',
        workspaceId: 'ws-acme',
        rawText: 'ISP escalation note: document renewal contact and VLAN 40 firewall note.',
        linkedObjectIds: ['vendor-acme-zebra', 'net-acme-vlan40', 'vendor-nova-microsoft'],
      }],
    })

    const vendorResult = applyCaptureOutputConversion(data, 'ws-acme', 'cap-vendor-network', { type: 'vendor_note' }, '2026-06-26T13:00:00.000Z')
    const networkResult = applyCaptureOutputConversion(vendorResult.data, 'ws-acme', 'cap-vendor-network', { type: 'network_note' }, '2026-06-26T13:05:00.000Z')

    expect(vendorResult.outputId).toBe('vendor-acme-zebra')
    expect(vendorResult.skipped).toBe(false)
    expect(networkResult.outputId).toBe('net-acme-vlan40')
    expect(networkResult.skipped).toBe(false)
    expect(networkResult.data.vendors.find((vendor) => vendor.id === 'vendor-acme-zebra')?.notes).toContain('ISP escalation note')
    expect(networkResult.data.vendors.find((vendor) => vendor.id === 'vendor-nova-microsoft')?.notes).not.toContain('ISP escalation note')
    expect(networkResult.data.networkObjects.find((item) => item.id === 'net-acme-vlan40')?.notes).toContain('VLAN 40 firewall note')
    expect(networkResult.data.captureNotes.find((note) => note.id === 'cap-vendor-network')?.status).toBe('processed')
  })

  it('converts a capture to a saved document draft and relinks capture evidence to the document', () => {
    const data = createSeedData({
      captureNotes: [{
        id: 'cap-document-draft',
        workspaceId: 'ws-acme',
        title: 'Printer handover draft',
        rawText: 'Customer-facing handover note for LP-MAG-02 troubleshooting.',
        captureType: 'raw_note',
        status: 'ready_to_convert',
        linkedObjectIds: ['ast-acme-lpmag02'],
        createdAt: '2026-06-26T08:00:00.000Z',
        updatedAt: '2026-06-26T08:00:00.000Z',
      }],
      attachments: [{
        id: 'att-capture-document',
        workspaceId: 'ws-acme',
        linkedObjectType: 'captureNote',
        linkedObjectId: 'cap-document-draft',
        fileName: 'handover-evidence.txt',
        fileType: 'text/plain',
        fileSize: 4,
        description: 'Document draft evidence.',
        category: 'screenshot',
        storageRef: 'attachment:att-capture-document',
        createdAt: '2026-06-26T08:00:00.000Z',
        updatedAt: '2026-06-26T08:00:00.000Z',
      }],
    })

    const result = applyCaptureOutputConversion(data, 'ws-acme', 'cap-document-draft', { type: 'document_draft' }, '2026-06-26T13:30:00.000Z')
    const document = result.data.documents.find((item) => item.id === result.outputId)

    expect(result.skipped).toBe(false)
    expect(document?.title).toBe('Capture Draft - Printer handover draft')
    expect(document?.content).toContain('Customer-facing handover note')
    expect(document?.relatedObjectIds).toEqual(['cap-document-draft', 'ast-acme-lpmag02'])
    expect(result.data.documentVersions.find((version) => version.documentId === document?.id)?.versionNumber).toBe(1)
    expect(result.data.attachments.find((attachment) => attachment.id === 'att-capture-document')?.linkedObjectType).toBe('document')
    expect(result.data.attachments.find((attachment) => attachment.id === 'att-capture-document')?.linkedObjectId).toBe(document?.id)
    expect(result.data.captureNotes.find((note) => note.id === 'cap-document-draft')?.status).toBe('processed')
  })

  it('builds capture attachment metadata with selected evidence category', () => {
    const note = createSeedData().captureNotes.find((item) => item.id === 'cap-note-1')!
    const attachment = buildCaptureAttachmentDraft(
      note,
      { name: 'capture-photo.png', type: 'image/png', size: 1200 },
      'asset_photo',
      'Photo taken during quick capture.',
      'attachment:att-capture-photo',
      '2026-06-26T14:00:00.000Z',
    )

    expect(attachment.workspaceId).toBe(note.workspaceId)
    expect(attachment.linkedObjectType).toBe('captureNote')
    expect(attachment.linkedObjectId).toBe(note.id)
    expect(attachment.category).toBe('asset_photo')
    expect(attachment.fileType).toBe('image/png')
    expect(attachment.description).toBe('Photo taken during quick capture.')

    const baseData = createSeedData({ captureNotes: [] })
    expect(validateAttachmentDraft(attachment, baseData, note.workspaceId).errors).toContain('Linked object must exist inside the active workspace.')
    expect(validateAttachmentDraft(attachment, { ...baseData, captureNotes: [note] }, note.workspaceId).errors).toEqual([])
  })

  it('relinks capture attachments to the converted known issue', () => {
    const data = createSeedData({
      captureNotes: [{
        id: 'cap-with-attachment',
        workspaceId: 'ws-acme',
        title: 'Printer evidence capture',
        rawText: 'LP-MAG-02 queue photo attached.',
        captureType: 'known_issue_candidate',
        status: 'inbox',
        linkedObjectIds: ['ast-acme-lpmag02'],
        createdAt: '2026-06-26T08:00:00.000Z',
        updatedAt: '2026-06-26T08:00:00.000Z',
      }],
      attachments: [{
        id: 'att-capture-evidence',
        workspaceId: 'ws-acme',
        linkedObjectType: 'captureNote',
        linkedObjectId: 'cap-with-attachment',
        fileName: 'capture-evidence.txt',
        fileType: 'text/plain',
        fileSize: 4,
        description: 'Capture evidence.',
        category: 'screenshot',
        storageRef: 'attachment:att-capture-evidence',
        createdAt: '2026-06-26T08:00:00.000Z',
        updatedAt: '2026-06-26T08:00:00.000Z',
      }],
    })
    const note = data.captureNotes[0]
    const issue = { ...buildKnownIssueDraftFromCapture(note, '2026-06-26T09:00:00.000Z'), id: 'ki-converted' }
    const result = applyConvertedCapture(data, { captureId: note.id, target: 'knownIssue' }, {
      ...data,
      knownIssues: [issue, ...data.knownIssues],
    }, 'knownIssue', 'known issue')

    expect(result.next.captureNotes[0].status).toBe('processed')
    expect(result.next.attachments.find((attachment) => attachment.id === 'att-capture-evidence')?.linkedObjectType).toBe('knownIssue')
    expect(result.next.attachments.find((attachment) => attachment.id === 'att-capture-evidence')?.linkedObjectId).toBe('ki-converted')
  })

  it('relinks capture attachments to the converted procedure', () => {
    const data = createSeedData({
      captureNotes: [{
        id: 'cap-procedure-attachment',
        workspaceId: 'ws-acme',
        title: 'Printer reset steps',
        rawText: 'Procedure steps and screenshot attached.',
        captureType: 'procedure_idea',
        status: 'inbox',
        linkedObjectIds: ['ast-acme-lpmag02'],
        createdAt: '2026-06-26T08:00:00.000Z',
        updatedAt: '2026-06-26T08:00:00.000Z',
      }],
      attachments: [{
        id: 'att-capture-procedure',
        workspaceId: 'ws-acme',
        linkedObjectType: 'captureNote',
        linkedObjectId: 'cap-procedure-attachment',
        fileName: 'capture-procedure.txt',
        fileType: 'text/plain',
        fileSize: 4,
        description: 'Procedure capture evidence.',
        category: 'screenshot',
        storageRef: 'attachment:att-capture-procedure',
        createdAt: '2026-06-26T08:00:00.000Z',
        updatedAt: '2026-06-26T08:00:00.000Z',
      }],
    })
    const note = data.captureNotes[0]
    const procedure = { ...buildProcedureDraftFromCapture(createSeedData(), note, '2026-06-26T09:00:00.000Z'), id: 'proc-converted' }
    const result = applyConvertedCapture(data, { captureId: note.id, target: 'procedure' }, {
      ...data,
      procedures: [procedure, ...data.procedures],
    }, 'procedure', 'procedure')

    expect(result.next.captureNotes[0].status).toBe('processed')
    expect(result.next.attachments.find((attachment) => attachment.id === 'att-capture-procedure')?.linkedObjectType).toBe('procedure')
    expect(result.next.attachments.find((attachment) => attachment.id === 'att-capture-procedure')?.linkedObjectId).toBe('proc-converted')
  })
})

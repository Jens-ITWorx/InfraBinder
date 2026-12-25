import { describe, expect, it } from 'vitest'
import type { Asset, AuditEvent } from '../types'
import {
  appendAuditEvent,
  buildReviewIssues,
  filterAuditEventsForWorkspace,
  getReviewState,
  markReviewed,
  setReviewInterval,
} from './lifecycle'

const now = '2026-06-25T12:00:00.000Z'

describe('documentation lifecycle helpers', () => {
  const baseAsset: Asset = {
    id: 'asset-1',
    workspaceId: 'ws-acme',
    siteId: 'site-1',
    locationId: 'loc-1',
    name: 'LP-MAG-02',
    assetType: 'Label Printer',
    brand: 'Zebra',
    model: 'ZD421',
    serialNumber: '',
    assetTag: 'AST-001',
    status: 'in_use',
    ipAddress: '192.168.1.22',
    macAddress: '',
    serviceIds: [],
    procedureIds: [],
    knownIssueIds: [],
    notes: 'Printer in warehouse',
    qualityScore: 80,
    missingFields: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-06-20T00:00:00.000Z',
  }

  it('classifies review state for never reviewed, due soon, overdue and changed records', () => {
    expect(getReviewState({ ...baseAsset, lastReviewedAt: undefined }, now).category).toBe('never_reviewed')
    expect(getReviewState({ ...baseAsset, lastReviewedAt: '2026-05-01T00:00:00.000Z', updatedAt: '2026-04-20T00:00:00.000Z', nextReviewAt: '2026-06-28T00:00:00.000Z' }, now).category).toBe('due_soon')
    expect(getReviewState({ ...baseAsset, lastReviewedAt: '2026-04-01T00:00:00.000Z', updatedAt: '2026-03-20T00:00:00.000Z', nextReviewAt: '2026-06-01T00:00:00.000Z' }, now).category).toBe('overdue')
    expect(getReviewState({ ...baseAsset, lastReviewedAt: '2026-06-01T00:00:00.000Z', updatedAt: '2026-06-20T00:00:00.000Z', nextReviewAt: '2026-07-01T00:00:00.000Z' }, now).category).toBe('recently_changed')
  })

  it('marks an object as reviewed and schedules the next review', () => {
    const reviewed = markReviewed(baseAsset, now, 45)

    expect(reviewed.reviewStatus).toBe('current')
    expect(reviewed.lastReviewedAt).toBe(now)
    expect(reviewed.reviewedBy).toBe('local user')
    expect(reviewed.reviewIntervalDays).toBe(45)
    expect(reviewed.nextReviewAt).toBe('2026-08-09T12:00:00.000Z')
  })

  it('creates scoped audit events without sensitive diffs', () => {
    const result = appendAuditEvent([], {
      workspaceId: 'ws-acme',
      entityType: 'Asset',
      entityId: 'asset-1',
      action: 'review',
      summary: 'Asset LP-MAG-02 marked as reviewed, password: Welkom123!',
    }, now)

    expect(result).toHaveLength(1)
    expect(result[0].actor).toBe('local user')
    expect(result[0].summary).toBe('Asset LP-MAG-02 marked as reviewed, password: [redacted]')
  })

  it('filters audit events by workspace scope', () => {
    const events: AuditEvent[] = [
      { id: 'a1', workspaceId: 'ws-acme', entityType: 'Asset', entityId: 'asset-1', action: 'update', timestamp: now, actor: 'local user', summary: 'Asset updated' },
      { id: 'a2', workspaceId: 'ws-nova', entityType: 'Asset', entityId: 'asset-2', action: 'update', timestamp: now, actor: 'local user', summary: 'Nova asset updated' },
    ]

    expect(filterAuditEventsForWorkspace(events, 'ws-acme').map((event) => event.id)).toEqual(['a1'])
  })

  it('excludes archived objects from review issues', () => {
    const issues = buildReviewIssues([
      { ...baseAsset, id: 'active', lastReviewedAt: undefined },
      { ...baseAsset, id: 'archived', archivedAt: now, lastReviewedAt: undefined },
    ], now)

    expect(issues.map((issue) => issue.entityId)).toEqual(['active'])
  })

  it('keeps a missed review overdue after an edit', () => {
    const state = getReviewState({ ...baseAsset, lastReviewedAt: '2024-01-01T00:00:00.000Z', nextReviewAt: '2024-04-01T00:00:00.000Z', updatedAt: '2026-06-20T00:00:00.000Z' }, now)
    expect(state.category).toBe('overdue')
  })

  it('leaves a reviewed record reviewed when its interval changes', () => {
    const reviewed = setReviewInterval(markReviewed(baseAsset, now), 365, '2026-06-25T13:00:00.000Z')

    expect(getReviewState(reviewed, '2026-06-25T14:00:00.000Z').category).toBe('current')
    expect(reviewed.nextReviewAt).toBe('2027-06-25T12:00:00.000Z')
  })

  it('gives events of the same moment their own ids', () => {
    const input = { workspaceId: 'ws-acme', entityType: 'Asset', entityId: 'asset-1', action: 'update' as const, summary: 'Asset saved' }
    const one = appendAuditEvent([], input, now)[0]
    const two = appendAuditEvent([], input, now)[0]
    expect(one.id).not.toBe(two.id)
  })
})

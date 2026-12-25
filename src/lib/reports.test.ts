import { describe, expect, it } from 'vitest'
import type { Asset, AuditEvent, NetworkObject, Service } from '../types'
import { createSeedData } from './repositorySeed'
import { buildMissingInformation } from './workspaceMissingInformation'
import {
  buildAssetLifecycleReport,
  buildAuditActivityReport,
  buildAssetLifecycleReportMarkdown,
  buildAuditActivityReportMarkdown,
  buildSecurityExposureReportMarkdown,
  buildSecurityExposureReport,
  buildWorkspaceHealthReport,
  buildWorkspaceHealthReportMarkdown,
} from './reports'

describe('workspace reporting helpers', () => {
  it('summarizes workspace health across documentation, backup, renewals, network, captures and integrity', () => {
    const data = createSeedData()
    const report = buildWorkspaceHealthReport(data, 'ws-acme', {
      lastBackupAt: '2026-06-01T00:00:00.000Z',
    }, '2026-07-02T00:00:00.000Z')

    expect(report.workspaceName).toBe('ACME Logistics')
    expect(report.score).toBeLessThanOrEqual(100)
    expect(report.sections.map((section) => section.id)).toEqual([
      'documentation',
      'review',
      'backup',
      'renewals',
      'network',
      'capture',
      'integrity',
      'attachments',
    ])
    expect(report.sections.some((section) => section.recommendedAction.includes('Settings'))).toBe(true)
    expect(report.topActions.length).toBeGreaterThan(0)
  })

  it('builds asset lifecycle findings for replace-soon, warranty, missing serial and ownership gaps', () => {
    const data = createSeedData()
    const acmeAsset = data.assets.find((asset) => asset.workspaceId === 'ws-acme') as Asset
    data.tags.push({
      id: 'tag-acme-replace-soon',
      workspaceId: 'ws-acme',
      name: 'replace-soon',
      description: 'Replacement candidate',
      createdAt: '2026-06-01T00:00:00.000Z',
      updatedAt: '2026-06-01T00:00:00.000Z',
    })
    data.assets = data.assets.map((asset) => asset.id === acmeAsset.id
      ? { ...asset, tagIds: ['tag-acme-replace-soon'], serialNumber: '', assignedUserId: undefined, status: 'maintenance', notes: '' }
      : asset)

    const report = buildAssetLifecycleReport(data, 'ws-acme')

    expect(report.counts.replaceSoon).toBe(1)
    expect(report.counts.missingSerial).toBeGreaterThan(0)
    expect(report.items.some((item) => item.reason === 'unknown owner')).toBe(true)
    expect(report.items.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
  })

  it('builds a documentation-only exposure report from tags, firewalls, internet lines and VPN services', () => {
    const data = createSeedData()
    data.tags.push({
      id: 'tag-acme-security-sensitive',
      workspaceId: 'ws-acme',
      name: 'security-sensitive',
      description: 'Security sensitive',
      createdAt: '2026-06-01T00:00:00.000Z',
      updatedAt: '2026-06-01T00:00:00.000Z',
    })
    const service = data.services.find((item) => item.workspaceId === 'ws-acme') as Service
    data.services = data.services.map((item) => item.id === service.id ? { ...item, name: 'Client VPN', tagIds: ['tag-acme-security-sensitive'] } : item)
    data.networkObjects.push({
      id: 'net-acme-edge-test',
      workspaceId: 'ws-acme',
      name: 'Edge Firewall Test',
      networkType: 'firewall',
      description: 'Internet edge device',
      status: 'active',
      linkedAssetIds: [],
      linkedServiceIds: [service.id],
      linkedLocationIds: [],
      linkedVendorIds: [],
      linkedContractIds: [],
      linkedKnownIssueIds: [],
      notes: '',
    } satisfies NetworkObject)

    const report = buildSecurityExposureReport(data, 'ws-acme')

    expect(report.items.some((item) => item.category === 'firewall')).toBe(true)
    expect(report.items.some((item) => item.category === 'vpn service')).toBe(true)
    expect(report.items.some((item) => item.category === 'security-sensitive tag')).toBe(true)
    expect(report.note).toContain('documentation-only')
  })

  it('counts only gaps about access and contacts as missing access documentation', () => {
    const data = createSeedData()
    const gaps = buildMissingInformation(data, 'ws-acme')
    const reported = buildSecurityExposureReport(data, 'ws-acme').items.filter((item) => item.category === 'missing access documentation')
    const accessFields = ['Service owner', 'Support contact', 'Credential location reference', 'Primary contact', 'Escalation path']
    expect(reported).toHaveLength(gaps.filter((gap) => accessFields.includes(gap.field)).length)
    expect(reported.length).toBeLessThan(gaps.length / 2)
    const withoutOwner = { ...data, services: data.services.map((item) => item.workspaceId === 'ws-acme' ? { ...item, missingFields: ['Service owner', 'Support procedure'] } : { ...item }) }
    const extra = buildSecurityExposureReport(withoutOwner, 'ws-acme').items.filter((item) => item.category === 'missing access documentation' && item.objectType === 'Service')
    expect(extra).toHaveLength(withoutOwner.services.filter((item) => item.workspaceId === 'ws-acme').length)
  })

  it('summarizes workspace-scoped audit activity without leaking other workspaces', () => {
    const data = createSeedData()
    data.auditEvents = [
      event('audit-acme-export', 'ws-acme', 'export', 'Workspace export generated'),
      event('audit-acme-review', 'ws-acme', 'review', 'Asset reviewed'),
      event('audit-nova-export', 'ws-nova', 'export', 'Nova export generated'),
    ]

    const report = buildAuditActivityReport(data, 'ws-acme')

    expect(report.totalEvents).toBe(2)
    expect(report.byAction.export).toBe(1)
    expect(report.recentEvents.map((item) => item.summary)).not.toContain('Nova export generated')
  })

  it('renders workspace health markdown with local-first scope and subreport sections', () => {
    const data = createSeedData()
    const markdown = buildWorkspaceHealthReportMarkdown(data, 'ws-acme', {}, '2026-07-02T00:00:00.000Z')

    expect(markdown).toContain('# Workspace Health Report')
    expect(markdown).toContain('Workspace: ACME Logistics')
    expect(markdown).toContain('Scope: ACME Logistics only')
    expect(markdown).toContain('## Asset Lifecycle')
    expect(markdown).toContain('## Security / Exposure Documentation')
    expect(markdown).toContain('## Audit Activity')
  })

  it('renders individual report markdown exports', () => {
    const data = createSeedData()

    expect(buildAssetLifecycleReportMarkdown(data, 'ws-acme', '2026-07-02T00:00:00.000Z')).toContain('# Asset Lifecycle Report')
    expect(buildSecurityExposureReportMarkdown(data, 'ws-acme', '2026-07-02T00:00:00.000Z')).toContain('# Security Exposure Documentation Report')
    expect(buildAuditActivityReportMarkdown(data, 'ws-acme', '2026-07-02T00:00:00.000Z')).toContain('# Audit Activity Report')
  })
})

function event(id: string, workspaceId: string, action: AuditEvent['action'], summary: string): AuditEvent {
  return {
    id,
    workspaceId,
    entityType: 'Workspace',
    entityId: workspaceId,
    action,
    timestamp: `2026-06-${id.includes('review') ? '20' : '21'}T08:00:00.000Z`,
    actor: 'local user',
    summary,
  }
}

import { describe, expect, it } from 'vitest'
import { createSeedData } from './repositorySeed'
import {
  buildContractDocumentStatus,
  buildRenewalCalendarCsv,
  buildRenewalCalendarMarkdown,
  buildRenewalCalendarSummary,
  buildRenewalItems,
  filterRenewalCalendar,
  getRenewalState,
} from './vendors'

const now = '2026-06-28T08:00:00.000Z'

function withUndatedSubscription() {
  const data = createSeedData()
  const license = data.licenses.find((item) => item.workspaceId === 'ws-acme')!
  return { ...data, licenses: [...data.licenses, { ...license, id: 'license-undated', name: 'Undated subscription', licenseType: 'subscription' as const, renewalDate: '', expiryDate: '' }] }
}

describe('vendor renewal calendar helpers', () => {
  it('shows a licence that has expired as expired, whatever its renewal date', () => {
    const data = createSeedData()
    const license = { ...data.licenses[0], expiryDate: '2026-06-01', renewalDate: '2027-09-01' }
    const [item] = buildRenewalItems({ ...data, licenses: [license], contracts: [] }, license.workspaceId, now)

    expect(item.state).toBe('expired')
    expect(item.sourceDateField).toBe('expiryDate')
  })

  it('keeps a contract running when only its renewal date has passed', () => {
    const data = createSeedData()
    const contract = { ...data.contracts[0], endDate: '2028-01-01', renewalDate: '2026-06-01' }
    const [item] = buildRenewalItems({ ...data, licenses: [], contracts: [contract] }, contract.workspaceId, now)

    expect(item.state).toBe('current')
    expect(item.date).toBe('2028-01-01')
    expect(buildContractDocumentStatus({ ...contract, documentAttachmentIds: [] }, { ...data, attachments: [] }, now).isExpiring).toBe(false)
  })

  it('counts a date of today as today, not as expired', () => {
    expect(getRenewalState('2026-06-28', '2026-06-28T18:00:00.000Z')).toBe('within_30')
  })

  it('adds day counts and normalized sort fields to renewal items', () => {
    const data = createSeedData()
    const renewals = buildRenewalItems(data, 'ws-acme', now)
    const license = renewals.find((item) => item.objectName === 'Microsoft 365 Business Premium')!
    const unscheduled = renewals.find((item) => item.objectName === 'Zebra printer driver package')!

    expect(license.daysUntil).toBe(48)
    expect(license.monthLabel).toBe('2026-08')
    expect(license.sourceDateField).toBe('renewalDate')
    expect(unscheduled.state).toBe('not_needed')
    expect(unscheduled.label).toBe('No renewal needed')
    expect(unscheduled.daysUntil).toBeUndefined()
  })

  it('filters renewal calendar windows without leaking other workspaces', () => {
    const data = withUndatedSubscription()
    const next60 = filterRenewalCalendar(data, 'ws-acme', { window: 'next_60' }, now)
    const unscheduled = filterRenewalCalendar(data, 'ws-acme', { window: 'unscheduled' }, now)

    expect(next60.map((item) => item.objectName)).toContain('Microsoft 365 Business Premium')
    expect(next60.every((item) => item.workspaceId === 'ws-acme')).toBe(true)
    expect(unscheduled.map((item) => item.objectName)).toEqual(['Undated subscription'])
    expect(filterRenewalCalendar(data, 'ws-nova', { window: 'next_60' }, now).some((item) => item.objectName === 'Microsoft 365 Business Premium')).toBe(false)
  })

  it('summarizes renewal windows for dashboard and calendar badges', () => {
    const data = withUndatedSubscription()
    const summary = buildRenewalCalendarSummary(data, 'ws-acme', now)

    expect(summary.total).toBeGreaterThan(0)
    expect(summary.next60).toBeGreaterThanOrEqual(summary.next30)
    expect(summary.unscheduled).toBe(1)
    expect(summary.actionRequired).toBe(summary.expired + summary.next90 + summary.unscheduled)
  })

  it('exports renewal calendar as Markdown and CSV', () => {
    const data = createSeedData()
    const markdown = buildRenewalCalendarMarkdown(data, 'ws-acme', 'ACME Logistics', now)
    const csv = buildRenewalCalendarCsv(data, 'ws-acme', now)

    expect(markdown).toContain('# Renewal Calendar')
    expect(markdown).toContain('Workspace: ACME Logistics')
    expect(markdown).toContain('Microsoft 365 Business Premium')
    expect(markdown).not.toContain('Nova Accountancy')
    expect(csv).toContain('Type,Name,Vendor,State,Date,Days Until,Source')
    expect(csv).toContain('"Microsoft 365 Business Premium"')
  })

  it('summarizes contract document status from scoped local attachments', () => {
    const data = createSeedData({
      attachments: [
        {
          id: 'att-acme-contract-scan',
          workspaceId: 'ws-acme',
          linkedObjectType: 'contract',
          linkedObjectId: 'contract-acme-zebra-support',
          fileName: 'zebra-support-contract.pdf',
          fileType: 'application/pdf',
          fileSize: 12_000,
          description: 'Signed support contract reference.',
          category: 'contract',
          storageRef: 'attachment:att-acme-contract-scan',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'att-nova-contract-scan',
          workspaceId: 'ws-nova',
          linkedObjectType: 'contract',
          linkedObjectId: 'contract-nova-m365',
          fileName: 'nova-contract.pdf',
          fileType: 'application/pdf',
          fileSize: 12_000,
          description: 'Nova contract.',
          category: 'contract',
          storageRef: 'attachment:att-nova-contract-scan',
          createdAt: now,
          updatedAt: now,
        },
      ],
    })
    const contract = data.contracts.find((item) => item.id === 'contract-acme-zebra-support')!
    const withoutDocs = buildContractDocumentStatus({ ...contract, documentAttachmentIds: [] }, { ...data, attachments: [] }, now)
    const withDocs = buildContractDocumentStatus(contract, data, now)

    expect(withoutDocs.label).toBe('Missing document for renewal window')
    expect(withoutDocs.isExpiring).toBe(true)
    expect(withDocs.label).toBe('1 document linked')
    expect(withDocs.fileNames).toEqual(['zebra-support-contract.pdf'])
  })
})

import type { Contract, License, Vendor } from '../types'
import type { InfraData } from '../types/dataContracts'
import { escapeCsvCell } from './csv'

export const vendorTypeOptions: Vendor['vendorType'][] = ['hardware', 'software', 'service_provider', 'internet_provider', 'support_partner', 'other']
export const licenseTypeOptions: License['licenseType'][] = ['subscription', 'perpetual', 'trial', 'open_source', 'volume', 'oem', 'other']
export const contractTypeOptions: Contract['contractType'][] = ['support', 'warranty', 'maintenance', 'internet_line', 'software_subscription', 'managed_service', 'other']

export type RenewalState = 'expired' | 'within_30' | 'within_90' | 'current' | 'unscheduled'
export type RenewalCalendarWindow = 'all' | 'expired' | 'next_30' | 'next_60' | 'next_90' | 'unscheduled'

export interface RenewalItem {
  id: string
  workspaceId: string
  objectType: 'License' | 'Contract'
  objectId: string
  objectName: string
  vendorName: string
  date: string
  state: RenewalState
  label: string
  daysUntil?: number
  monthLabel?: string
  sourceDateField: 'renewalDate' | 'expiryDate' | 'endDate' | 'none'
}

export interface RenewalCalendarFilters {
  window?: RenewalCalendarWindow
}

export interface ContractDocumentStatus {
  linkedDocumentCount: number
  fileNames: string[]
  isExpiring: boolean
  label: string
}

export function getRenewalState(date: string | undefined, now = new Date().toISOString()): RenewalState {
  if (!date?.trim()) return 'unscheduled'
  const target = Date.parse(date)
  const current = Date.parse(now)
  if (Number.isNaN(target) || Number.isNaN(current)) return 'unscheduled'
  const days = Math.ceil((target - current) / 86_400_000)
  if (days < 0) return 'expired'
  if (days <= 30) return 'within_30'
  if (days <= 90) return 'within_90'
  return 'current'
}

export function renewalLabel(state: RenewalState) {
  if (state === 'expired') return 'Expired'
  if (state === 'within_30') return 'Renewal within 30 days'
  if (state === 'within_90') return 'Renewal within 90 days'
  if (state === 'current') return 'Current'
  return 'No renewal date'
}

export function buildContractDocumentStatus(contract: Contract, data: InfraData, now = new Date().toISOString()): ContractDocumentStatus {
  const renewalState = getRenewalState(contract.renewalDate || contract.endDate, now)
  const isExpiring = renewalState === 'expired' || renewalState === 'within_30' || renewalState === 'within_90'
  const explicitIds = new Set(contract.documentAttachmentIds ?? [])
  const documents = (data.attachments ?? []).filter((attachment) => {
    if (attachment.workspaceId !== contract.workspaceId || attachment.archivedAt) return false
    if (explicitIds.has(attachment.id)) return true
    return attachment.linkedObjectType === 'contract' && attachment.linkedObjectId === contract.id
  })
  const fileNames = [...new Set(documents.map((attachment) => attachment.fileName))]
  const linkedDocumentCount = fileNames.length
  const label = linkedDocumentCount
    ? `${linkedDocumentCount} document${linkedDocumentCount === 1 ? '' : 's'} linked`
    : isExpiring
      ? 'Missing document for renewal window'
      : 'No contract document linked'
  return { linkedDocumentCount, fileNames, isExpiring, label }
}

export function buildRenewalItems(data: InfraData, workspaceId: string, now = new Date().toISOString()): RenewalItem[] {
  const vendors = byWorkspaceLocal(data.vendors ?? [], workspaceId)
  const vendorName = (id?: string) => vendors.find((vendor) => vendor.id === id)?.name ?? 'No vendor linked'
  const licenses = byWorkspaceLocal(data.licenses ?? [], workspaceId).map((license): RenewalItem => {
    const date = license.renewalDate || license.expiryDate
    const sourceDateField = license.renewalDate ? 'renewalDate' : license.expiryDate ? 'expiryDate' : 'none'
    const state = getRenewalState(date, now)
    return {
      id: `${license.id}-renewal`,
      workspaceId,
      objectType: 'License',
      objectId: license.id,
      objectName: license.name,
      vendorName: vendorName(license.vendorId),
      date,
      state,
      label: renewalLabel(state),
      daysUntil: daysUntil(date, now),
      monthLabel: monthLabel(date),
      sourceDateField,
    }
  })
  const contracts = byWorkspaceLocal(data.contracts ?? [], workspaceId).map((contract): RenewalItem => {
    const date = contract.renewalDate || contract.endDate
    const sourceDateField = contract.renewalDate ? 'renewalDate' : contract.endDate ? 'endDate' : 'none'
    const state = getRenewalState(date, now)
    return {
      id: `${contract.id}-renewal`,
      workspaceId,
      objectType: 'Contract',
      objectId: contract.id,
      objectName: contract.name,
      vendorName: vendorName(contract.vendorId),
      date,
      state,
      label: renewalLabel(state),
      daysUntil: daysUntil(date, now),
      monthLabel: monthLabel(date),
      sourceDateField,
    }
  })
  return [...licenses, ...contracts].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.objectName.localeCompare(b.objectName))
}

export function filterRenewalCalendar(data: InfraData, workspaceId: string, filters: RenewalCalendarFilters = {}, now = new Date().toISOString()) {
  const window = filters.window ?? 'all'
  return buildRenewalItems(data, workspaceId, now).filter((item) => {
    if (window === 'all') return true
    if (window === 'expired') return item.state === 'expired'
    if (window === 'unscheduled') return item.state === 'unscheduled'
    if (item.daysUntil === undefined || item.daysUntil < 0) return false
    if (window === 'next_30') return item.daysUntil <= 30
    if (window === 'next_60') return item.daysUntil <= 60
    if (window === 'next_90') return item.daysUntil <= 90
    return true
  })
}

export function buildRenewalCalendarSummary(data: InfraData, workspaceId: string, now = new Date().toISOString()) {
  const items = buildRenewalItems(data, workspaceId, now)
  const expired = items.filter((item) => item.state === 'expired').length
  const next30 = items.filter((item) => item.daysUntil !== undefined && item.daysUntil >= 0 && item.daysUntil <= 30).length
  const next60 = items.filter((item) => item.daysUntil !== undefined && item.daysUntil >= 0 && item.daysUntil <= 60).length
  const next90 = items.filter((item) => item.daysUntil !== undefined && item.daysUntil >= 0 && item.daysUntil <= 90).length
  const unscheduled = items.filter((item) => item.state === 'unscheduled').length
  return {
    total: items.length,
    expired,
    next30,
    next60,
    next90,
    unscheduled,
    actionRequired: expired + next90 + unscheduled,
  }
}

export function buildRenewalCalendarMarkdown(data: InfraData, workspaceId: string, workspaceName: string, now = new Date().toISOString()) {
  const items = buildRenewalItems(data, workspaceId, now)
  const summary = buildRenewalCalendarSummary(data, workspaceId, now)
  return [
    '# Renewal Calendar',
    '',
    `Workspace: ${workspaceName}`,
    `Scope: ${workspaceName} only`,
    `Generated at: ${now}`,
    'Data source: local-first browser data',
    'Included: current workspace data only',
    'Excluded: all other workspaces',
    '',
    '## Summary',
    `- Total renewal records: ${summary.total}`,
    `- Expired: ${summary.expired}`,
    `- Next 30 days: ${summary.next30}`,
    `- Next 60 days: ${summary.next60}`,
    `- Next 90 days: ${summary.next90}`,
    `- Unscheduled: ${summary.unscheduled}`,
    '',
    '## Calendar',
    '| Type | Name | Vendor | State | Date | Days until | Source |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...items.map((item) => `| ${item.objectType} | ${item.objectName} | ${item.vendorName} | ${item.label} | ${item.date || 'Not scheduled'} | ${item.daysUntil ?? 'n/a'} | ${item.sourceDateField} |`),
  ].join('\n')
}

export function buildRenewalCalendarCsv(data: InfraData, workspaceId: string, now = new Date().toISOString()) {
  const header = 'Type,Name,Vendor,State,Date,Days Until,Source'
  const rows = buildRenewalItems(data, workspaceId, now).map((item) => [
      item.objectType,
      item.objectName,
      item.vendorName,
      item.label,
      item.date || 'Not scheduled',
      item.daysUntil === undefined ? '' : String(item.daysUntil),
      item.sourceDateField,
    ])
  return [header, ...rows.map((row) => row.map(csvCell).join(','))].join('\n')
}

function byWorkspaceLocal<T extends { workspaceId: string; archivedAt?: string }>(items: T[], workspaceId: string) {
  return items.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
}

export function vendorTypeLabel(type: Vendor['vendorType']) {
  return type.replaceAll('_', ' ')
}

export function licenseTypeLabel(type: License['licenseType']) {
  return type.replaceAll('_', ' ')
}

export function contractTypeLabel(type: Contract['contractType']) {
  return type.replaceAll('_', ' ')
}

function daysUntil(date: string | undefined, now: string) {
  if (!date?.trim()) return undefined
  const target = Date.parse(date)
  const current = Date.parse(now)
  if (Number.isNaN(target) || Number.isNaN(current)) return undefined
  return Math.ceil((target - current) / 86_400_000)
}

function monthLabel(date: string | undefined) {
  if (!date?.trim() || Number.isNaN(Date.parse(date))) return undefined
  return date.slice(0, 7)
}

function csvCell(value: string) {
  return escapeCsvCell(value, true)
}

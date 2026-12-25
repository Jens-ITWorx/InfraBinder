import type { Contract, License, Vendor } from '../types'
import type { InfraData } from '../types/dataContracts'
import { escapeCsvCell } from './csv'

export const vendorTypeOptions: Vendor['vendorType'][] = ['hardware', 'software', 'service_provider', 'internet_provider', 'support_partner', 'other']
export const licenseTypeOptions: License['licenseType'][] = ['subscription', 'perpetual', 'trial', 'open_source', 'volume', 'oem', 'other']
export const contractTypeOptions: Contract['contractType'][] = ['support', 'warranty', 'maintenance', 'internet_line', 'software_subscription', 'managed_service', 'other']

export type RenewalState = 'expired' | 'within_30' | 'within_90' | 'current' | 'unscheduled' | 'not_needed'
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
  const days = daysUntil(date, now)
  if (days === undefined) return 'unscheduled'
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
  if (state === 'not_needed') return 'No renewal needed'
  return 'No renewal date'
}

/** These licences do not end, so without a date nothing is missing. */
const lastingLicenseTypes: License['licenseType'][] = ['perpetual', 'open_source', 'oem']

export function needsRenewalDate(license: Pick<License, 'licenseType'>) {
  return !lastingLicenseTypes.includes(license.licenseType)
}

/**
 * The date that decides: an end that has passed first, then the next date to
 * come, and only without either a renewal date that went by.
 */
function decisiveDate<Field extends string>(end: { field: Field; date?: string }, renewal: { field: Field; date?: string }, now: string) {
  const dated = [renewal, end].filter((item) => daysUntil(item.date, now) !== undefined) as Array<{ field: Field; date: string }>
  const passed = (item: { date: string }) => daysUntil(item.date, now)! < 0
  return dated.find((item) => item === end && passed(item))
    ?? dated.filter((item) => !passed(item)).sort((a, b) => a.date.localeCompare(b.date))[0]
    ?? dated[0]
}

export function buildContractDocumentStatus(contract: Contract, data: InfraData, now = new Date().toISOString()): ContractDocumentStatus {
  const renewalState = getRenewalState(contractDate(contract, now)?.date, now)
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
  const item = (
    record: License | Contract,
    objectType: RenewalItem['objectType'],
    decisive: { field: RenewalItem['sourceDateField']; date: string } | undefined,
    needsDate = true,
  ): RenewalItem => {
    const date = decisive?.date ?? ''
    const state = decisive || needsDate ? getRenewalState(date, now) : 'not_needed'
    return {
      id: `${record.id}-renewal`,
      workspaceId,
      objectType,
      objectId: record.id,
      objectName: record.name,
      vendorName: vendorName(record.vendorId),
      date,
      state,
      label: renewalLabel(state),
      daysUntil: daysUntil(date, now),
      monthLabel: monthLabel(date),
      sourceDateField: decisive?.field ?? 'none',
    }
  }
  const licenses = byWorkspaceLocal(data.licenses ?? [], workspaceId).map((license) => item(
    license,
    'License',
    decisiveDate<RenewalItem['sourceDateField']>({ field: 'expiryDate', date: license.expiryDate }, { field: 'renewalDate', date: license.renewalDate }, now),
    needsRenewalDate(license),
  ))
  const contracts = byWorkspaceLocal(data.contracts ?? [], workspaceId).map((contract) => item(contract, 'Contract', contractDate(contract, now)))
  return [...licenses, ...contracts].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.objectName.localeCompare(b.objectName))
}

function contractDate(contract: Contract, now: string) {
  return decisiveDate<RenewalItem['sourceDateField']>({ field: 'endDate', date: contract.endDate }, { field: 'renewalDate', date: contract.renewalDate }, now)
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
  // Same definition as the workspace attention "Renewals" lane: expired or due within 30 days.
  const urgent = items.filter((item) => item.state === 'expired' || item.state === 'within_30').length
  return {
    urgent,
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
    ...items.map((item) => `| ${item.objectType} | ${item.objectName} | ${item.vendorName} | ${item.label} | ${item.date || item.label} | ${item.daysUntil ?? 'n/a'} | ${item.sourceDateField} |`),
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

/** Whole calendar days: something that ends today has not expired yet. */
function daysUntil(date: string | undefined, now: string) {
  const target = Date.parse(date?.trim().slice(0, 10) ?? '')
  const today = Date.parse(now.slice(0, 10))
  return Number.isNaN(target) || Number.isNaN(today) ? undefined : Math.round((target - today) / 86_400_000)
}

function monthLabel(date: string | undefined) {
  if (!date?.trim() || Number.isNaN(Date.parse(date))) return undefined
  return date.slice(0, 7)
}

function csvCell(value: string) {
  return escapeCsvCell(value, true)
}

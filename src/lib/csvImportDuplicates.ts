import type { LocalFirstData } from '../types/dataContracts'
import type { CsvImportType } from './csvImportTypes'

type ImportedRecord = { id: string; workspaceId: string; archivedAt?: string } & Record<string, unknown>
type IdentityRule = { singular: string; name: string; keys: [string, string][]; details?: string[]; within?: { field: string; where: string } }

const identityRules: Record<CsvImportType, IdentityRule> = {
  sites: { singular: 'Site', name: 'name', keys: [['name', 'Site name']] },
  locations: { singular: 'Location', name: 'name', keys: [['name', 'Location name']], within: { field: 'siteId', where: 'at this site' } },
  services: { singular: 'Service', name: 'name', keys: [['name', 'Service name']] },
  vendors: { singular: 'Vendor', name: 'name', keys: [['name', 'Vendor name']] },
  users: { singular: 'User', name: 'displayName', keys: [['username', 'Username'], ['email', 'Email']], details: ['username', 'email', 'department', 'siteId', 'locationId'] },
  assets: { singular: 'Asset', name: 'name', keys: [['assetTag', 'Asset tag'], ['serialNumber', 'Serial number']], details: ['assetTag', 'serialNumber', 'ipAddress', 'macAddress', 'siteId', 'locationId'] },
}

/**
 * Finds the records a CSV row repeats. A record without any identifier still
 * counts as repeated when its name matches and no detail contradicts it;
 * otherwise importing the same file twice would double those rows.
 */
export function describeCsvDuplicates(data: LocalFirstData, importType: CsvImportType, draft: ImportedRecord, rowNumberById: Map<string, number>) {
  const rule = identityRules[importType]
  const records = (data[importType] as unknown as ImportedRecord[]).filter((item) => item.workspaceId === draft.workspaceId && !item.archivedAt
    && (!rule.within || item[rule.within.field] === draft[rule.within.field]))
  const where = (item: ImportedRecord) => rowNumberById.has(item.id) ? `in row ${rowNumberById.get(item.id)} of this file` : rule.within?.where ?? 'in this workspace'
  const duplicates = rule.keys.flatMap(([field, label]) => {
    const match = text(draft[field]) && records.find((item) => text(item[field]) === text(draft[field]))
    return match ? [`${label} already exists ${where(match)}.`] : []
  })
  if (!duplicates.length && rule.details && text(draft[rule.name])) {
    const details = rule.details
    const match = records.find((item) => text(item[rule.name]) === text(draft[rule.name]) && details.every((field) => {
      const [left, right] = [text(item[field]), text(draft[field])]
      return left === right || (!rowNumberById.has(item.id) && (!left || !right))
    }))
    if (match) duplicates.push(`${rule.singular} with the same name and no other tag, number or place to tell them apart already exists ${where(match)}.`)
  }
  const sharedIp = importType === 'assets' && text(draft.ipAddress) && !duplicates.length
    && records.find((item) => text(item.ipAddress) === text(draft.ipAddress))
  const notes = sharedIp
    ? [`IP address ${String(draft.ipAddress)} is also used ${rowNumberById.has(sharedIp.id) ? `in row ${rowNumberById.get(sharedIp.id)}` : `by ${String(sharedIp.name)}`}.`]
    : []
  return { duplicates, notes }
}

/** "N/A" and friends say that nobody recorded the value, so they never identify a record. */
function text(value: unknown) {
  const normalized = String(value ?? '').trim().toLowerCase()
  return /^(?:n\/?a|none|unknown|-+)$/.test(normalized) ? '' : normalized
}

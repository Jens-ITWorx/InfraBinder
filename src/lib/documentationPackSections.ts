import type { LocalFirstData } from '../types/dataContracts'
import type { DocumentationPackIncludeSettings } from './documentationPackTypes'
import { rackPositionField } from './networkReports'
import type { MissingInformationItem } from './workspaceTypes'
import { mapCollections, pruneLinks } from './workspaceDataScope'

type Section = { key: keyof DocumentationPackIncludeSettings; label: string; collections: Array<keyof LocalFirstData>; gaps: Array<MissingInformationItem['objectType']> }

const sections: Section[] = [
  { key: 'includeAssets', label: 'assets', collections: ['assets'], gaps: ['Asset'] },
  { key: 'includeServices', label: 'services', collections: ['services'], gaps: ['Service'] },
  { key: 'includeKnownIssues', label: 'known issues', collections: ['knownIssues'], gaps: [] },
  { key: 'includeAttachmentsMetadata', label: 'attachments', collections: ['attachments'], gaps: [] },
  { key: 'includeNetwork', label: 'network', collections: ['networkObjects', 'ipAddressRecords', 'racks', 'rackUnits'], gaps: ['Network'] },
  { key: 'includeVendorsLicensesContracts', label: 'vendors, licenses and contracts', collections: ['vendors', 'licenses', 'contracts'], gaps: ['Vendor', 'License', 'Contract'] },
  { key: 'includeMissingInfo', label: 'missing information', collections: [], gaps: [] },
  { key: 'includeReviewLifecycle', label: 'review data', collections: [], gaps: [] },
]
const reviewFields = ['reviewStatus', 'lastReviewedAt', 'nextReviewAt', 'reviewIntervalDays', 'reviewedBy']

export function defaultIncludeSettings(): DocumentationPackIncludeSettings {
  return Object.fromEntries(sections.map(({ key }) => [key, true])) as unknown as DocumentationPackIncludeSettings
}

export const leftOutSections = (include: DocumentationPackIncludeSettings) => sections.filter(({ key }) => !include[key]).map(({ label }) => label)

/** A missing rack position is about an asset, but only makes sense next to the racks. */
const sectionsOfGap = (item: MissingInformationItem) => sections.filter(({ key, gaps }) => gaps.includes(item.objectType) || (key === 'includeNetwork' && item.field === rackPositionField))

export const includedGaps = (items: MissingInformationItem[], include: DocumentationPackIncludeSettings) =>
  include.includeMissingInfo ? items.filter((item) => sectionsOfGap(item).every(({ key }) => include[key])) : []

/** Takes switched-off sections out of the data itself, so the Markdown files and the JSON cannot disagree. */
export function applyIncludeSettings(data: LocalFirstData, include: DocumentationPackIncludeSettings): LocalFirstData {
  const dropped = new Set(sections.filter(({ key }) => !include[key]).flatMap((section) => section.collections))
  const droppedIds = new Set([...dropped].flatMap((name) => (data[name] as Array<{ id: string }>).map((item) => item.id)))
  const hidden = [...(include.includeReviewLifecycle ? [] : reviewFields), ...(include.includeMissingInfo ? [] : ['missingFields'])]
  if (!dropped.size && !hidden.length) return data
  return pruneLinks(mapCollections(data, (items, name) => {
    if (dropped.has(name)) return []
    return items.filter((item) => {
      if (name === 'auditEvents') return !droppedIds.has(item.entityId as string)
      // A document or note about a dropped record, or a document about everything, would bring the section back in.
      if (name === 'documents') return item.scopeType === 'full workspace' || !item.scopeId ? !droppedIds.size : !droppedIds.has(item.scopeId as string)
      const links = name === 'captureNotes' ? item.linkedObjectIds as string[] : []
      return !links.length || links.some((id) => !droppedIds.has(id))
    }).map((item) => hidden.length ? Object.fromEntries(Object.entries(item).filter(([key]) => !hidden.includes(key))) as typeof item : item)
  }))
}

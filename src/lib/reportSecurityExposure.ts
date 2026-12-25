import type { NetworkObject, Service } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { tagsForWorkspace } from './tags'
import { buildMissingInformation } from './workspaceMissingInformation'
import type { SecurityExposureItem, SecurityExposureReport } from './reportTypes'

export function buildSecurityExposureReport(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): SecurityExposureReport {
  const tags = tagsForWorkspace(data, workspaceId)
  const publicTag = tags.find((tag) => tag.name === 'customer-facing' || tag.name === 'public-facing')
  const securityTag = tags.find((tag) => tag.name === 'security-sensitive')
  const items = [
    ...taggedExposure(data.assets, workspaceId, 'Asset', publicTag?.id, 'public-facing tag'),
    ...taggedExposure(data.services, workspaceId, 'Service', publicTag?.id, 'public-facing tag'),
    ...taggedExposure(data.networkObjects, workspaceId, 'Network', publicTag?.id, 'public-facing tag'),
    ...taggedExposure(data.assets, workspaceId, 'Asset', securityTag?.id, 'security-sensitive tag'),
    ...taggedExposure(data.services, workspaceId, 'Service', securityTag?.id, 'security-sensitive tag'),
    ...taggedExposure(data.networkObjects, workspaceId, 'Network', securityTag?.id, 'security-sensitive tag'),
    ...networkExposure(data.networkObjects, workspaceId),
    ...vpnServiceExposure(data.services, workspaceId),
    ...knownIssueExposure(data, workspaceId),
    ...missingAccessExposure(data, workspaceId),
  ]
  return {
    workspaceId,
    generatedAt: now,
    note: 'This is documentation-only exposure reporting. InfraBinder does not scan networks, probe services or verify internet exposure.',
    counts: countExposure(items),
    items,
  }
}

function taggedExposure(
  items: Array<{ id: string; workspaceId: string; name?: string; title?: string; tagIds?: string[]; archivedAt?: string }>,
  workspaceId: string,
  objectType: string,
  tagId: string | undefined,
  category: SecurityExposureItem['category'],
) {
  if (!tagId) return []
  return items
    .filter((item) => item.workspaceId === workspaceId && !item.archivedAt && item.tagIds?.includes(tagId))
    .map((item) => exposureItem(item.id, workspaceId, category, objectType, item.name ?? item.title ?? item.id, 'Tagged item needs documented exposure/support context.', 'Confirm access path, owner, review state and supporting evidence.'))
}

function networkExposure(items: NetworkObject[], workspaceId: string): SecurityExposureItem[] {
  return items
    .filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
    .filter((item) => ['firewall', 'internet_line', 'ssid'].includes(item.networkType))
    .map((item) => exposureItem(item.id, workspaceId, item.networkType === 'internet_line' ? 'internet line' : item.networkType === 'ssid' ? 'ssid' : 'firewall', 'Network', item.name, item.description || item.notes || 'Network exposure-relevant object.', 'Document owner, access scope, dependencies, review date and related known issues.'))
}

function vpnServiceExposure(items: Service[], workspaceId: string): SecurityExposureItem[] {
  return items
    .filter((item) => item.workspaceId === workspaceId && !item.archivedAt && /\bvpn\b|remote access|remote work/i.test(`${item.name} ${item.purpose} ${item.notes}`))
    .map((item) => exposureItem(item.id, workspaceId, 'vpn service', 'Service', item.name, 'Remote-access service is documented.', 'Confirm escalation owner, access notes, review cadence and related procedures.'))
}

function knownIssueExposure(data: LocalFirstData, workspaceId: string): SecurityExposureItem[] {
  return data.knownIssues
    .filter((item) => item.workspaceId === workspaceId && !item.archivedAt && /security|vpn|firewall|internet|wifi|ssid|access/i.test(`${item.title} ${item.impact} ${item.symptoms}`))
    .map((item) => exposureItem(item.id, workspaceId, 'known issue', 'Known Issue', item.title, item.impact || 'Exposure-relevant known issue.', 'Review workaround, permanent fix and related procedure references.'))
}

/** Gaps about who to reach or how to get in; other gaps only mention support in their advice. */
const accessField = /\b(access|credential|escalation|owner|contact)\b/i

function missingAccessExposure(data: LocalFirstData, workspaceId: string): SecurityExposureItem[] {
  return buildMissingInformation(data, workspaceId)
    .filter((item) => accessField.test(item.field))
    .map((item) => exposureItem(item.id, workspaceId, 'missing access documentation', item.objectType, item.objectName, item.impact, item.suggestedAction))
}

function exposureItem(id: string, workspaceId: string, category: SecurityExposureItem['category'], objectType: string, objectName: string, summary: string, recommendedAction: string): SecurityExposureItem {
  return { id: `${id}-${category}`, workspaceId, category, objectType, objectName, summary, recommendedAction }
}

function countExposure(items: SecurityExposureItem[]) {
  const categories: SecurityExposureItem['category'][] = ['public-facing tag', 'security-sensitive tag', 'firewall', 'internet line', 'vpn service', 'ssid', 'known issue', 'missing access documentation']
  return Object.fromEntries(categories.map((category) => [category, items.filter((item) => item.category === category).length])) as Record<SecurityExposureItem['category'], number>
}

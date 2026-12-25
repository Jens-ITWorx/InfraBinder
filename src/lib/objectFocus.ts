import type { LocalFirstData } from '../types/dataContracts'
import type { SearchResult } from './workspaceTypes'

export type ObjectFocus = {
  objectType: SearchResult['type']
  objectId: string
}

export type VendorFocusTab = 'vendors' | 'licenses' | 'contracts'
export type NetworkFocusTab =
  | 'vlans'
  | 'racks'
  | 'switches'
  | 'wifi'
  | 'firewalls'
  | 'dnsdhcp'
  | 'ip-registry'
  | 'overview'

export function focusBelongsToWorkspace(data: LocalFirstData, workspaceId: string, focus: ObjectFocus | null | undefined) {
  if (!focus) return false
  const item = focusCollection(data, focus).find((candidate) => candidate.id === focus.objectId)
  if (!item) return false
  if ('workspaceId' in item) return item.workspaceId === workspaceId && !item.archivedAt
  return item.id === workspaceId && !item.archivedAt
}

export function vendorTabForFocus(focus: ObjectFocus | null | undefined): VendorFocusTab | null {
  if (!focus) return null
  if (focus.objectType === 'Vendor') return 'vendors'
  if (focus.objectType === 'License') return 'licenses'
  if (focus.objectType === 'Contract') return 'contracts'
  return null
}

export function networkTabForFocus(data: LocalFirstData, workspaceId: string, focus: ObjectFocus | null | undefined): NetworkFocusTab | null {
  if (!focus || !focusBelongsToWorkspace(data, workspaceId, focus)) return null
  if (focus.objectType === 'Rack') return 'racks'
  const ipRecord = data.ipAddressRecords.find((item) => item.id === focus.objectId && item.workspaceId === workspaceId && !item.archivedAt)
  if (ipRecord) return 'ip-registry'
  const networkObject = data.networkObjects.find((item) => item.id === focus.objectId && item.workspaceId === workspaceId && !item.archivedAt)
  if (!networkObject) return null
  if (['vlan', 'subnet', 'dhcp_scope'].includes(networkObject.networkType)) return 'vlans'
  // The port matrix and the patch panel table show no single record, the switches tab does.
  if (['switch', 'switch_port', 'patch_panel', 'patch_port'].includes(networkObject.networkType)) return 'switches'
  if (['access_point', 'ssid'].includes(networkObject.networkType)) return 'wifi'
  if (['firewall', 'internet_line'].includes(networkObject.networkType)) return 'firewalls'
  if (['dns_zone'].includes(networkObject.networkType)) return 'dnsdhcp'
  return 'overview'
}

/** A focus steers a view once; saving a record afterwards must not pull the user back to it. */
export function takeFocus<T>(applied: { current: T | undefined }, focus: T | undefined, found: boolean) {
  if (!focus || !found || applied.current === focus) return false
  applied.current = focus
  return true
}

function focusCollection(data: LocalFirstData, focus: ObjectFocus): Array<{ id: string; workspaceId?: string; archivedAt?: string }> {
  if (focus.objectType === 'Asset') return data.assets
  if (focus.objectType === 'User') return data.users
  if (focus.objectType === 'Service') return data.services
  if (focus.objectType === 'Procedure') return data.procedures
  if (focus.objectType === 'Command Snippet') return data.commandSnippets
  if (focus.objectType === 'Known Issue') return data.knownIssues
  if (focus.objectType === 'Site') return data.sites
  if (focus.objectType === 'Location') return data.locations
  if (focus.objectType === 'Vendor') return data.vendors
  if (focus.objectType === 'License') return data.licenses
  if (focus.objectType === 'Contract') return data.contracts
  if (focus.objectType === 'Rack') return data.racks
  if (focus.objectType === 'Capture Note') return data.captureNotes
  if (focus.objectType === 'Attachment') return data.attachments
  if (focus.objectType === 'Document') return data.documents
  if (focus.objectType === 'Network') return [...data.networkObjects, ...data.ipAddressRecords]
  return [] as Array<{ id: string; workspaceId?: string; archivedAt?: string }>
}

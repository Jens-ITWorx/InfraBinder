import type { CaptureNote, NetworkObject, Service } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import type { CaptureSuggestion } from './captureTypes'

export function buildCaptureSuggestions(data: LocalFirstData, workspaceId: string, rawText: string): CaptureSuggestion {
  const linkedObjectIds = new Set<string>()
  const scopedAssets = data.assets.filter((asset) => asset.workspaceId === workspaceId && !asset.archivedAt)
  const scopedServices = data.services.filter((service) => service.workspaceId === workspaceId && !service.archivedAt)
  const scopedNetworkObjects = data.networkObjects.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)

  scopedAssets.forEach((asset) => {
    if ([asset.name, asset.assetTag, asset.serialNumber, asset.ipAddress].some((candidate) => mentions(rawText, candidate))) linkedObjectIds.add(asset.id)
  })
  scopedNetworkObjects.forEach((item) => {
    // A bare port label names no device; namedPorts decides which port is meant.
    const names = isPort(item) ? [item.name === item.portLabel ? '' : item.name] : [item.name, item.portLabel]
    if ([...names, item.dnsName, item.cidr, item.gateway, item.ipAddress].some((candidate) => mentions(rawText, candidate))
      || (item.networkType === 'vlan' && item.vlanId && new RegExp(`\\bvlan[\\s:#-]*${item.vlanId}\\b`, 'i').test(rawText))) linkedObjectIds.add(item.id)
  })
  namedPorts(scopedNetworkObjects, rawText).forEach((port) => linkedObjectIds.add(port.id))

  let captureType: CaptureNote['captureType'] = 'raw_note'
  let suggestedTargetType: CaptureNote['suggestedTargetType'] | undefined

  if (/\b(printer|queue|print|spooler)\b/i.test(rawText)) {
    captureType = 'known_issue_candidate'
    suggestedTargetType = 'known_issue'
    addServiceByName(scopedServices, linkedObjectIds, 'Printing')
  }
  if (/\bwifi\b/i.test(rawText)) {
    captureType = captureType === 'raw_note' ? 'service_note' : captureType
    suggestedTargetType = suggestedTargetType ?? 'service'
    addServiceByName(scopedServices, linkedObjectIds, 'WiFi')
  }
  if (/\b(vlan|subnet|dhcp|dns|switch|poort|port|firewall|ssid|access point|internet line)\b/i.test(rawText)) {
    captureType = captureType === 'raw_note' ? 'service_note' : captureType
    suggestedTargetType = suggestedTargetType ?? 'network'
  }
  if (/\b(backup|restore)\b/i.test(rawText)) {
    captureType = 'review_reminder'
    suggestedTargetType = 'review'
    addServiceByName(scopedServices, linkedObjectIds, 'Backups')
  }
  if (/\b(procedure|stappen|steps)\b/i.test(rawText)) {
    captureType = 'procedure_idea'
    suggestedTargetType = 'procedure'
  }
  if (!suggestedTargetType && linkedObjectIds.size) suggestedTargetType = 'asset'

  return {
    captureType,
    suggestedTargetType,
    linkedObjectIds: [...linkedObjectIds],
    reason: 'Suggested from local workspace data',
  }
}

/** Whole identifiers only: "40" says nothing, and LP-MAG-02 is not LP-MAG-021. */
function mentions(text: string, candidate = '') {
  const wanted = candidate.trim()
  if (wanted.length < 3 || /^\d+$/.test(wanted)) return false
  const pattern = wanted.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  return new RegExp(`(?<![\\p{L}\\p{N}][-_.]?)${pattern}(?![-_.]?[\\p{L}\\p{N}])`, 'iu').test(text)
}

const isPort = (item: NetworkObject) => item.networkType === 'switch_port' || item.networkType === 'patch_port'

/** "port 24" exists on every switch, so it only counts when one device has it or the text names the device. */
function namedPorts(networkObjects: NetworkObject[], text: string) {
  const written = new Set([...text.matchAll(/\b(?:port|poort)\s+([\p{L}\p{N}][\p{L}\p{N}/._:-]*)/giu)].map((match) => match[1].replace(/[/._:-]+$/, '').toLowerCase()))
  const isNamed = (item?: NetworkObject) => mentions(text, item?.name)
  const candidates = networkObjects.filter((item) => isPort(item) && (written.has(item.portLabel?.trim().toLowerCase() ?? '') || mentions(text, item.portLabel)))
  return candidates.filter((port) => {
    if (isNamed(networkObjects.find((item) => item.id === port.parentNetworkObjectId))) return true
    if (networkObjects.some((item) => item.networkType === (port.networkType === 'switch_port' ? 'switch' : 'patch_panel') && isNamed(item))) return false
    const label = port.portLabel?.trim().toLowerCase()
    const alike = candidates.filter((item) => item.networkType === port.networkType && item.portLabel?.trim().toLowerCase() === label)
    // "port 24" means the switch; a patch port has to be named by its full label.
    return alike.length === 1 && (port.networkType === 'switch_port' || mentions(text, port.portLabel))
  })
}

function addServiceByName(services: Service[], linkedObjectIds: Set<string>, name: string) {
  const service = services.find((item) => item.name.toLowerCase() === name.toLowerCase())
  if (service) linkedObjectIds.add(service.id)
}

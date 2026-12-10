import type { CaptureNote, Service } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { ipv4CapturePattern } from './captureText'
import type { CaptureSuggestion } from './captureTypes'

export function buildCaptureSuggestions(data: LocalFirstData, workspaceId: string, rawText: string): CaptureSuggestion {
  const text = rawText.toLowerCase()
  const linkedObjectIds = new Set<string>()
  const scopedAssets = data.assets.filter((asset) => asset.workspaceId === workspaceId && !asset.archivedAt)
  const scopedServices = data.services.filter((service) => service.workspaceId === workspaceId && !service.archivedAt)
  const scopedNetworkObjects = data.networkObjects.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)

  scopedAssets.forEach((asset) => {
    const candidates = [asset.name, asset.assetTag, asset.serialNumber, asset.ipAddress].filter(Boolean)
    if (candidates.some((candidate) => text.includes(candidate.toLowerCase()))) linkedObjectIds.add(asset.id)
  })

  scopedNetworkObjects.forEach((item) => {
    const candidates = [
      item.name,
      item.description,
      item.dnsName,
      item.cidr,
      item.gateway,
      item.ipAddress,
      item.portLabel,
      item.vlanId ? `vlan ${item.vlanId}` : '',
      item.vlanId ? String(item.vlanId) : '',
    ].filter((candidate): candidate is string => Boolean(candidate))
    if (candidates.some((candidate) => text.includes(candidate.toLowerCase()))) linkedObjectIds.add(item.id)
  })

  const ips = rawText.match(ipv4CapturePattern) ?? []
  ips.forEach((ip) => {
    const asset = scopedAssets.find((item) => item.ipAddress === ip)
    if (asset) linkedObjectIds.add(asset.id)
  })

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

function addServiceByName(services: Service[], linkedObjectIds: Set<string>, name: string) {
  const service = services.find((item) => item.name.toLowerCase() === name.toLowerCase())
  if (service) linkedObjectIds.add(service.id)
}

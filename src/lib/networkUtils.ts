import type { NetworkObjectType } from '../types'

export const forbiddenTextPattern = /\b(password|secret|token|api\s*key|apikey|private\s*key)\b/i
export const ipv4Pattern = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
export const macPattern = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i

export function networkTypeLabel(type: NetworkObjectType) {
  const labels: Record<NetworkObjectType, string> = {
    vlan: 'VLAN',
    subnet: 'Subnet',
    dhcp_scope: 'DHCP scope',
    dns_zone: 'DNS zone',
    switch: 'Switch',
    switch_port: 'Switch port',
    patch_panel: 'Patch panel',
    patch_port: 'Patch port',
    firewall: 'Firewall',
    access_point: 'Access point',
    ssid: 'SSID',
    internet_line: 'Internet line',
    other: 'Other',
  }
  return labels[type]
}

export function scopedIds<T extends { id: string; workspaceId: string; archivedAt?: string }>(ids: string[] = [], items: T[], workspaceId: string) {
  return ids.filter((id, index) => ids.indexOf(id) === index && items.some((item) => item.id === id && item.workspaceId === workspaceId && !item.archivedAt))
}

export function addSecretErrors(errors: Record<string, string>, values: Record<string, unknown>) {
  Object.entries(values).forEach(([field, value]) => {
    const text = Array.isArray(value) ? value.join(' ') : String(value ?? '')
    if (forbiddenTextPattern.test(text)) errors[field] = 'Remove password, secret, token or API key terms before saving.'
  })
}

export function sameText(left: unknown, right: unknown) {
  return String(left ?? '').trim().toLowerCase() === String(right ?? '').trim().toLowerCase()
}

import type { NetworkObject } from '../../types'
import { networkObjectTypes } from '../../lib/networkTypes'

export type NetworkTab = {
  id: string
  label: string
  types: NetworkObject['networkType'][]
  group: 'Overview' | 'Addressing' | 'Physical' | 'Wireless & Edge' | 'Issues'
}

export const networkTabs: NetworkTab[] = [
  { id: 'overview', label: 'Overview', group: 'Overview', types: networkObjectTypes },
  { id: 'vlans', label: 'VLANs & Subnets', group: 'Addressing', types: ['vlan', 'subnet', 'dhcp_scope'] },
  { id: 'dnsdhcp', label: 'DNS/DHCP', group: 'Addressing', types: ['dns_zone', 'dhcp_scope', 'subnet'] },
  { id: 'ip-registry', label: 'IP Registry', group: 'Addressing', types: [] },
  { id: 'racks', label: 'Racks', group: 'Physical', types: [] },
  { id: 'switches', label: 'Switches & Ports', group: 'Physical', types: ['switch', 'switch_port', 'patch_panel', 'patch_port'] },
  { id: 'switch-matrix', label: 'Switch Port Matrix', group: 'Physical', types: ['switch_port'] },
  { id: 'patch-panels', label: 'Patch Panels', group: 'Physical', types: ['patch_panel', 'patch_port'] },
  { id: 'wifi', label: 'WiFi & Access Points', group: 'Wireless & Edge', types: ['access_point', 'ssid'] },
  { id: 'firewalls', label: 'Firewalls & Internet', group: 'Wireless & Edge', types: ['firewall', 'internet_line'] },
  { id: 'issues', label: 'Network Issues', group: 'Issues', types: networkObjectTypes },
]

import type { AuditEvent } from '../types'
import type { EntityCollection, LocalFirstData } from '../types/dataContracts'
import { HOMELAB_WORKSPACE_ID } from './restrictedWorkspaceId'

const HOMELAB_LIVE_INVENTORY_ENRICHMENT_ID = 'audit-ws-homelab-live-inventory-2026-07-13'

const homelabLiveInventoryIds: Partial<Record<EntityCollection, string[]>> = {
  services: [
    'srv-home-apps',
    'srv-home-devops',
    'srv-home-media',
    'srv-home-downloads',
    'srv-home-ai',
    'srv-home-datastores',
    'srv-home-monitoring',
    'srv-home-identity',
    'srv-home-dns',
    'srv-home-photos',
    'srv-home-backup',
    'srv-home-appops',
    'srv-home-storage',
    'srv-home-virtualization-remote-access',
  ],
  assets: [
    'ast-home-storage-array',
    'ast-home-cache-pool',
    'ast-home-vm-ubuntu-lts',
    'ast-home-vm-ubuntu-server-lts',
    'ast-home-vm-windows-11',
    'ast-home-vm-windows-server',
  ],
  networkObjects: ['net-home-remote-access-surfaces', 'net-home-libvirt-virbr0'],
  ipAddressRecords: [
    'ip-home-wireguard-wg1',
    'ip-home-wireguard-wg2',
    'ip-home-tailscale',
    'ip-home-libvirt-virbr0',
  ],
  knownIssues: [
    'ki-home-array-capacity-critical',
    'ki-home-docker-volume-ownership-review',
    'ki-home-vm-inventory-review',
    'ki-home-external-exposure-review',
    'ki-home-storage-pools-pressure',
    'ki-home-appops-inventory-drift',
  ],
  captureNotes: [
    'cap-home-storage-capacity-critical',
    'cap-home-vm-remote-access-review',
    'cap-home-docker-volume-ownership',
    'cap-home-external-exposure-review',
    'cap-home-storage-pools-pressure',
    'cap-home-appops-drift-review',
  ],
  commandSnippets: [
    'cmd-home-live-storage-capacity',
    'cmd-home-live-shares-list',
    'cmd-home-live-volume-inventory',
    'cmd-home-live-interface-inventory',
    'cmd-home-live-vm-inventory',
    'cmd-home-appops-system-summary',
    'cmd-home-appops-storage-summary',
    'cmd-home-appops-exposure-summary',
    'cmd-home-appops-drift-summary',
  ],
  documents: [
    'doc-home-live-container-inventory',
    'doc-home-live-network-inventory',
    'doc-home-live-appdata-inventory',
    'doc-home-live-storage-shares',
    'doc-home-live-docker-volumes',
    'doc-home-live-vm-remote-access',
    'doc-home-live-system-snapshot',
    'doc-home-live-exposure-review',
    'doc-home-live-appops-sources',
    'doc-home-live-storage-pressure-plan',
    'doc-home-live-weekly-operations-checklist',
  ],
  savedViews: [
    'view-home-storage-backup-capacity',
    'view-home-vm-remote-access-review',
    'view-home-external-exposure-review',
    'view-home-appops-inventory-drift',
  ],
}

type EntityWithId = { id: string; workspaceId?: string }
type MutableEntityCollections = { [K in EntityCollection]: EntityWithId[] }

function isHomelabLiveInventoryRecord(collection: EntityCollection, id: string, explicitIds: string[]) {
  if (explicitIds.includes(id)) return true
  if (collection === 'assets' && id.startsWith('ast-home-live-')) return true
  if (collection === 'networkObjects' && id.startsWith('net-home-live-')) return true
  return false
}

export function enrichHomelabLiveInventory(
  data: LocalFirstData,
  seed: LocalFirstData,
  now = new Date().toISOString(),
): { data: LocalFirstData; addedCount: number } {
  if (!data.workspaces.some((workspace) => workspace.id === HOMELAB_WORKSPACE_ID)) {
    return { data, addedCount: 0 }
  }

  let addedCount = 0
  const next = { ...data }
  const nextCollections = next as unknown as MutableEntityCollections
  const seedCollections = seed as unknown as MutableEntityCollections

  for (const [collection, ids] of Object.entries(homelabLiveInventoryIds) as Array<[EntityCollection, string[]]>) {
    const currentItems = nextCollections[collection]
    const currentIds = new Set(currentItems.map((item) => item.id))
    const seedItems = seedCollections[collection]
    const missingItems = seedItems.filter((item) => isHomelabLiveInventoryRecord(collection, item.id, ids) && item.workspaceId === HOMELAB_WORKSPACE_ID && !currentIds.has(item.id))
    if (!missingItems.length) continue
    addedCount += missingItems.length
    nextCollections[collection] = [...currentItems, ...missingItems]
  }

  if (!addedCount) return { data, addedCount: 0 }

  const auditEvent: AuditEvent = {
    id: `${HOMELAB_LIVE_INVENTORY_ENRICHMENT_ID}-${now.replace(/[:.]/g, '-')}`,
    workspaceId: HOMELAB_WORKSPACE_ID,
    entityType: 'Workspace',
    entityId: HOMELAB_WORKSPACE_ID,
    action: 'update',
    timestamp: now,
    actor: 'local user',
    summary: `Homelab live inventory enrichment added ${addedCount} storage, VM, remote access and documentation records`,
  }

  next.auditEvents = [...next.auditEvents, auditEvent]

  return { data: next, addedCount }
}

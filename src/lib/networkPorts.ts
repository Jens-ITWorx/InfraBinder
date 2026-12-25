import type { NetworkObject } from '../types'

export function isPort(item: Pick<NetworkObject, 'networkType'>) {
  return item.networkType === 'switch_port' || item.networkType === 'patch_port'
}

/** The documented far end of a cable. One end is enough: the link reads the same from both sides. */
export function connectedPort(networkObjects: NetworkObject[], port: NetworkObject) {
  const candidates = networkObjects.filter((item) => item.id !== port.id && item.workspaceId === port.workspaceId && !item.archivedAt && isPort(item))
  return candidates.find((item) => item.id === port.connectedNetworkObjectId) ?? candidates.find((item) => item.connectedNetworkObjectId === port.id)
}

/** A port holds one cable, so saving a link ends whatever the two ports were linked to before. */
export function syncPortLinks(networkObjects: NetworkObject[], saved: NetworkObject) {
  const target = saved.connectedNetworkObjectId ?? ''
  return networkObjects.map((item) => {
    const link = item.id === saved.id || item.workspaceId !== saved.workspaceId ? '' : item.connectedNetworkObjectId
    const stale = link && (item.id === target ? link !== saved.id : link === saved.id || link === target)
    return stale ? { ...item, connectedNetworkObjectId: '' } : item
  })
}

/** "24 on SW-MAG-01": port labels repeat, so the device belongs in the name. */
export function portName(networkObjects: NetworkObject[], port: NetworkObject) {
  const parent = networkObjects.find((item) => item.id === port.parentNetworkObjectId)
  return parent ? `${port.portLabel || port.name} on ${parent.name}` : port.name
}

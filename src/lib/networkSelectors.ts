import type { IpAddressRecord, Rack, RackUnit } from '../types'
import type { NetworkData } from './networkTypes'

export function networkObjectsForWorkspace(data: Pick<NetworkData, 'networkObjects'>, workspaceId: string) {
  return (data.networkObjects ?? []).filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
}

export function ipAddressRecordsForWorkspace(data: { ipAddressRecords?: IpAddressRecord[] }, workspaceId: string) {
  return (data.ipAddressRecords ?? []).filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
}

export function racksForWorkspace(data: { racks?: Rack[] }, workspaceId: string) {
  return (data.racks ?? []).filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
}

export function rackUnitRecordsForWorkspace(data: { rackUnits?: RackUnit[] }, workspaceId: string) {
  return (data.rackUnits ?? []).filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
}

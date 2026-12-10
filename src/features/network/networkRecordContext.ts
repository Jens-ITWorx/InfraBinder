import type { IpAddressRecord } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'

export function ipRecordContext(data: LocalFirstData, record: IpAddressRecord) {
  const asset = record.linkedAssetId ? data.assets.find((item) => item.id === record.linkedAssetId)?.name : ''
  const networkObject = record.linkedNetworkObjectId ? data.networkObjects.find((item) => item.id === record.linkedNetworkObjectId)?.name : ''
  const subnet = record.subnetId ? data.networkObjects.find((item) => item.id === record.subnetId)?.name : ''
  return asset || networkObject || subnet || 'unlinked'
}

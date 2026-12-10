import type { Asset } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { tagsForWorkspace } from './tags'
import type { AssetLifecycleItem, AssetLifecycleReport } from './reportTypes'

export function buildAssetLifecycleReport(data: LocalFirstData, workspaceId: string, now = new Date().toISOString()): AssetLifecycleReport {
  const tags = tagsForWorkspace(data, workspaceId)
  const replaceSoonTag = tags.find((tag) => tag.name === 'replace-soon')
  const warrantyTag = tags.find((tag) => tag.name === 'warranty')
  const items = data.assets
    .filter((asset) => asset.workspaceId === workspaceId && !asset.archivedAt)
    .flatMap((asset) => assetLifecycleItems(asset, replaceSoonTag?.id, warrantyTag?.id))

  return {
    workspaceId,
    generatedAt: now,
    counts: {
      replaceSoon: items.filter((item) => item.reason === 'replace soon').length,
      warrantyExpired: items.filter((item) => item.reason === 'warranty expired').length,
      missingSerial: items.filter((item) => item.reason === 'missing serial').length,
      unassigned: items.filter((item) => item.reason === 'unassigned').length,
      inRepair: items.filter((item) => item.reason === 'in repair').length,
      retired: items.filter((item) => item.reason === 'retired').length,
      unknownOwner: items.filter((item) => item.reason === 'unknown owner').length,
    },
    items,
  }
}

function assetLifecycleItems(asset: Asset, replaceSoonTagId?: string, warrantyTagId?: string): AssetLifecycleItem[] {
  const findings: AssetLifecycleItem[] = []
  if (replaceSoonTagId && asset.tagIds?.includes(replaceSoonTagId)) findings.push(assetFinding(asset, 'replace soon', 'Replacement planning is documented for this asset.', 'Confirm replacement owner, timing and handover notes.'))
  if (warrantyTagId && asset.tagIds?.includes(warrantyTagId) && /expired|out of warranty/i.test(`${asset.notes} ${asset.missingFields.join(' ')}`)) findings.push(assetFinding(asset, 'warranty expired', 'Warranty state may affect support or replacement choices.', 'Attach warranty evidence or update lifecycle notes.'))
  if (!asset.serialNumber.trim()) findings.push(assetFinding(asset, 'missing serial', 'Support and warranty calls may be slower without a serial number.', 'Add serial number or mark not applicable in asset notes.'))
  if (!asset.assignedUserId && /laptop|desktop|phone|tablet|workstation/i.test(asset.assetType)) findings.push(assetFinding(asset, 'unassigned', 'End-user ownership is unclear for a user-facing asset.', 'Link an assigned user or document shared ownership.'))
  if (asset.status === 'maintenance') findings.push(assetFinding(asset, 'in repair', 'Maintenance asset may need follow-up before handover.', 'Document current repair state and next action.'))
  if (asset.status === 'decommissioned') findings.push(assetFinding(asset, 'retired', 'Retired asset should not appear in active support assumptions.', 'Archive if no longer operational or document disposal state.'))
  if (!asset.assignedUserId && !asset.notes.trim()) findings.push(assetFinding(asset, 'unknown owner', 'No owner or support note is documented.', 'Add assigned user, owner notes or location ownership.'))
  return findings
}

function assetFinding(asset: Asset, reason: AssetLifecycleItem['reason'], impact: string, recommendedAction: string): AssetLifecycleItem {
  return { id: `${asset.id}-${reason}`, workspaceId: asset.workspaceId, assetName: asset.name, reason, impact, recommendedAction }
}

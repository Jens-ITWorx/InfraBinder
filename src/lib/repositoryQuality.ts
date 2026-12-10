import type { Asset, Location, Procedure, Service, Site, Workspace } from '../types'
import type { LocalFirstData } from '../types/dataContracts'
import { syncPlainProcedureSteps } from './procedures'

export function normalizeAssetQuality(asset: Asset): Asset {
  const missingFields = deriveAssetMissingFields(asset)
  return {
    ...asset,
    missingFields,
    qualityScore: scoreFromMissing(9, missingFields.length),
  }
}

export function normalizeSiteQuality(site: Site, data: LocalFirstData): Site {
  const assetIds = uniqueIds([
    ...(site.assetIds ?? []),
    ...data.assets.filter((asset) => asset.siteId === site.id && !asset.archivedAt).map((asset) => asset.id),
  ])
  const serviceIds = uniqueIds([
    ...(site.serviceIds ?? []),
    ...data.services
      .filter((service) => (service.assetIds ?? []).some((assetId) => assetIds.includes(assetId)) && !service.archivedAt)
      .map((service) => service.id),
  ])
  const missingFields = [
    !site.address?.trim() || site.address === 'N/A' ? 'Address' : '',
    !site.primaryContact?.trim() ? 'Primary contact' : '',
    !site.notes?.trim() ? 'Notes' : '',
    !assetIds.length ? 'Linked assets' : '',
    !serviceIds.length ? 'Linked services' : '',
  ].filter(Boolean)
  return { ...site, assetIds, serviceIds, missingFields, qualityScore: scoreFromMissing(6, missingFields.length) }
}

export function normalizeLocationQuality(location: Location, data: LocalFirstData): Location {
  const assetIds = uniqueIds([
    ...(location.assetIds ?? []),
    ...data.assets.filter((asset) => asset.locationId === location.id && !asset.archivedAt).map((asset) => asset.id),
  ])
  const serviceIds = uniqueIds([
    ...(location.serviceIds ?? []),
    ...data.services
      .filter((service) => (service.assetIds ?? []).some((assetId) => assetIds.includes(assetId)) && !service.archivedAt)
      .map((service) => service.id),
  ])
  const missingFields = [
    !location.siteId ? 'Site' : '',
    !location.type?.trim() ? 'Type' : '',
    !assetIds.length && !serviceIds.length ? 'Linked assets or services' : '',
    !location.notes?.trim() ? 'Notes' : '',
  ].filter(Boolean)
  return { ...location, assetIds, serviceIds, missingFields, qualityScore: scoreFromMissing(5, missingFields.length) }
}

export function normalizeServiceQuality(service: Service): Service {
  const dependencies = service.dependencies ?? []
  const assetIds = service.assetIds ?? []
  const procedureIds = service.procedureIds ?? []
  const missingFields = [
    !service.owner?.trim() ? 'Service owner' : '',
    !dependencies.length ? 'Dependencies' : '',
    !assetIds.length ? 'Related assets' : '',
    !procedureIds.length ? 'Support procedure' : '',
  ].filter(Boolean)
  return { ...service, dependencies, assetIds, procedureIds, knownIssueIds: service.knownIssueIds ?? [], missingFields, qualityScore: scoreFromMissing(7, missingFields.length) }
}

export function normalizeProcedureQuality(procedure: Procedure): Procedure {
  const normalized = syncPlainProcedureSteps({ ...procedure, requirements: procedure.requirements ?? [], steps: procedure.steps ?? [] })
  const requirements = normalized.requirements ?? []
  const steps = normalized.steps ?? []
  const missingFields = [
    !requirements.length ? 'Requirements' : '',
    steps.length < 2 ? 'Detailed steps' : '',
    !procedure.verification?.trim() ? 'Verification' : '',
    !procedure.escalation?.trim() ? 'Escalation path' : '',
  ].filter(Boolean)
  return { ...normalized, requirements, steps, relatedAssetIds: procedure.relatedAssetIds ?? [], relatedServiceIds: procedure.relatedServiceIds ?? [], missingFields, qualityScore: scoreFromMissing(7, missingFields.length) }
}

export function normalizeWorkspaceQuality(workspace: Workspace, data: LocalFirstData): Workspace {
  const assets = data.assets.filter((asset) => asset.workspaceId === workspace.id && !asset.archivedAt)
  const services = data.services.filter((service) => service.workspaceId === workspace.id && !service.archivedAt)
  const procedures = data.procedures.filter((procedure) => procedure.workspaceId === workspace.id && !procedure.archivedAt)
  const scores = [...assets, ...services, ...procedures].map((item) => item.qualityScore)
  const qualityScore = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : workspace.qualityScore
  return { ...workspace, qualityScore }
}

export function deriveAssetMissingFields(asset: Asset) {
  return [
    !asset.siteId ? 'Site' : '',
    !asset.locationId ? 'Location' : '',
    !asset.brand?.trim() || !asset.model?.trim() ? 'Brand and model' : '',
    !asset.serialNumber?.trim() ? 'Serial number' : '',
    !asset.assetTag?.trim() ? 'Asset tag' : '',
    !asset.ipAddress?.trim() ? 'Network address' : '',
    !asset.serviceIds.length ? 'Linked service' : '',
    !asset.procedureIds.length ? 'Support procedure' : '',
    !asset.notes?.trim() ? 'Support notes' : '',
  ].filter(Boolean)
}

function scoreFromMissing(requiredCount: number, missingCount: number) {
  return Math.max(35, Math.round(((requiredCount - missingCount) / requiredCount) * 100))
}

function uniqueIds(ids: string[]) {
  return [...new Set(ids.filter(Boolean))]
}

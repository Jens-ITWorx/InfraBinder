import type { LocalFirstData } from '../../types/dataContracts'
import { byWorkspace } from '../../lib/workspaceSelectors'
import type { ReviewableEntity } from '../../lib/lifecycle'

export function reviewableEntitiesForWorkspace(data: LocalFirstData, workspaceId: string): ReviewableEntity[] {
  return [
    ...data.workspaces.filter((workspace) => workspace.id === workspaceId),
    ...byWorkspace(data.sites, workspaceId),
    ...byWorkspace(data.locations, workspaceId),
    ...byWorkspace(data.assets, workspaceId),
    ...byWorkspace(data.users, workspaceId),
    ...byWorkspace(data.services, workspaceId),
    ...byWorkspace(data.procedures, workspaceId),
    ...byWorkspace(data.knownIssues, workspaceId),
    ...byWorkspace(data.vendors, workspaceId),
    ...byWorkspace(data.licenses, workspaceId),
    ...byWorkspace(data.contracts, workspaceId),
    ...byWorkspace(data.networkObjects, workspaceId),
  ]
}

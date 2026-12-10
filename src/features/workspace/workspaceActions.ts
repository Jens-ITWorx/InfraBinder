import { buildWorkspaceArchiveExportActions } from './workspaceArchiveExportActions'
import { buildWorkspaceBulkActions } from './workspaceBulkActions'
import { buildWorkspaceTagViewActions } from './workspaceTagViewActions'
import type { WorkspaceActionOptions } from './workspaceActionTypes'

export function buildWorkspaceActions({
  state,
  activeWorkspace,
  patchSettings,
  persistWithAudit,
  requestConfirm,
  setTransientStatus,
}: WorkspaceActionOptions) {
  const options = { state, activeWorkspace, patchSettings, persistWithAudit, requestConfirm, setTransientStatus }

  return {
    ...buildWorkspaceArchiveExportActions(options),
    ...buildWorkspaceBulkActions(options),
    ...buildWorkspaceTagViewActions(options),
  }
}

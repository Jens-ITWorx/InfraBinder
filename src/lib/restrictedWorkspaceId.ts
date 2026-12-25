/** The workspace that only the gateway hands out, to accounts that may see it. */
export const HOMELAB_WORKSPACE_ID = 'ws-homelab'

/** File ids carry the id of the workspace they were added in, also when their record is gone. */
export function isFileOfWorkspace(attachmentId: string, workspaceId: string) {
  return attachmentId.includes(`-${workspaceId}-`)
}

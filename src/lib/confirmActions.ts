export type ConfirmActionKind = 'archive' | 'delete'

export type ConfirmEntityType =
  | 'Workspace'
  | 'Site'
  | 'Location'
  | 'Asset'
  | 'User'
  | 'Service'
  | 'Procedure'
  | 'Known issue'
  | 'Vendor'
  | 'License'
  | 'Contract'
  | 'Network object'
  | 'Rack'
  | 'Rack unit'

export type EntityConfirmConfig = {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  destructive: boolean
}

export function buildEntityConfirm(kind: ConfirmActionKind, entityType: ConfirmEntityType, entityName: string, consequences: string[] = []): EntityConfirmConfig {
  const label = entityType.toLowerCase()
  if (kind === 'archive') {
    return {
      title: `Archive ${label}?`,
      message: `${entityName} will be hidden from normal workspace flows but remains in local data for history and review context.`,
      confirmLabel: `Archive ${label}`,
      cancelLabel: 'Cancel',
      destructive: false,
    }
  }

  const deleteMessage = entityType === 'Workspace'
    ? `${entityName} and all related local records will be removed from this browser. Restore sample data or import a backup if you need to recover it.`
    : [`${entityName} will be removed from this browser.`, ...consequences, 'Export a JSON backup first if you may need it later.'].join(' ')

  return {
    title: `Delete ${label}?`,
    message: deleteMessage,
    confirmLabel: `Delete ${label}`,
    cancelLabel: 'Cancel',
    destructive: true,
  }
}

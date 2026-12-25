import { useState } from 'react'
import type { ConfirmDialogState } from '../components/dialogs/AppDialogs'
import { buildEntityConfirm } from '../lib/confirmActions'
import type { ShowText } from '../lib/transientText'

const cancelFeedbackMs = 5000

export function useConfirmDialogWorkflow({ setTransientStatus }: { setTransientStatus: ShowText }) {
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null)

  const requestConfirm = (config: ConfirmDialogState) => setConfirmDialog(config)

  const requestEntityConfirm = (
    kind: 'archive' | 'delete',
    entityType: Parameters<typeof buildEntityConfirm>[1],
    entityName: string,
    onConfirm: () => void,
    cancelStatus: string,
    consequences?: string[],
  ) => {
    requestConfirm({
      ...buildEntityConfirm(kind, entityType, entityName, consequences),
      onConfirm,
      cancelStatus,
    })
  }

  const cancelConfirm = () => {
    if (!confirmDialog) return
    setTransientStatus(confirmDialog.cancelStatus, cancelFeedbackMs)
    setConfirmDialog(null)
  }

  const applyConfirm = () => {
    if (!confirmDialog) return
    const action = confirmDialog.onConfirm
    setConfirmDialog(null)
    action()
  }

  return {
    confirmDialog,
    requestConfirm,
    requestEntityConfirm,
    cancelConfirm,
    applyConfirm,
  }
}

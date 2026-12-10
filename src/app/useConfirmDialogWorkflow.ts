import { useRef, useState } from 'react'
import type { ConfirmDialogState } from '../components/dialogs/AppDialogs'
import { buildEntityConfirm } from '../lib/confirmActions'

const cancelFeedbackMs = 5000

export function useConfirmDialogWorkflow({ setSaveStatus }: { setSaveStatus: (status: string) => void }) {
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null)
  const cancelFeedbackTimer = useRef<number | null>(null)

  const requestConfirm = (config: ConfirmDialogState) => {
    if (cancelFeedbackTimer.current) window.clearTimeout(cancelFeedbackTimer.current)
    setConfirmDialog(config)
  }

  const requestEntityConfirm = (
    kind: 'archive' | 'delete',
    entityType: Parameters<typeof buildEntityConfirm>[1],
    entityName: string,
    onConfirm: () => void,
    cancelStatus: string,
  ) => {
    requestConfirm({
      ...buildEntityConfirm(kind, entityType, entityName),
      onConfirm,
      cancelStatus,
    })
  }

  const cancelConfirm = () => {
    if (!confirmDialog) return
    setSaveStatus(confirmDialog.cancelStatus)
    setConfirmDialog(null)
    cancelFeedbackTimer.current = window.setTimeout(() => {
      setSaveStatus('')
      cancelFeedbackTimer.current = null
    }, cancelFeedbackMs)
  }

  const applyConfirm = () => {
    if (!confirmDialog) return
    if (cancelFeedbackTimer.current) {
      window.clearTimeout(cancelFeedbackTimer.current)
      cancelFeedbackTimer.current = null
    }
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

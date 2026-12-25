import { AlertTriangle, RefreshCcw } from 'lucide-react'
import type { EntityConfirmConfig } from '../../lib/confirmActions'
import { AppDialogActions, AppDialogHeader } from './AppDialogSections'
import { ModalFrame } from './ModalFrame'

export type ConfirmDialogState = EntityConfirmConfig & {
  onConfirm: () => void
  cancelStatus: string
  loading?: boolean
}

export type SampleRestoreState = 'idle' | 'confirm' | 'cancelled' | 'restoring' | 'success' | 'error'

export function ConfirmDialog({ config, onCancel, onConfirm }: { config: ConfirmDialogState; onCancel: () => void; onConfirm: () => void }) {
  const tone = config.destructive
    ? {
        icon: 'bg-rose-50 text-rose-700',
        button: 'bg-rose-700 text-white hover:bg-rose-600',
        panel: 'border-rose-100 bg-rose-50 text-rose-900',
      }
    : {
        icon: 'bg-amber-50 text-amber-700',
        button: 'bg-slate-900 text-white hover:bg-slate-800',
        panel: 'border-amber-100 bg-amber-50 text-amber-900',
      }

  return (
    <ModalFrame labelledBy="app-confirm-title" testId="app-confirm-dialog" onCancel={onCancel}>
      <AppDialogHeader
        icon={<AlertTriangle size={18} />}
        iconClassName={tone.icon}
        titleId="app-confirm-title"
        title={config.title}
        message={config.message}
      />
      <div className={`mt-4 rounded-lg border p-3 text-sm leading-6 ${tone.panel}`}>
        This action is local to this browser. Existing workspace scope and audit behavior are preserved.
      </div>
      <AppDialogActions
        cancelLabel={config.cancelLabel}
        confirmLabel={config.loading ? 'Working...' : config.confirmLabel}
        cancelTestId="app-confirm-cancel"
        confirmTestId="app-confirm-apply"
        confirmClassName={tone.button}
        disabled={config.loading}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    </ModalFrame>
  )
}

export function SampleRestoreDialog({
  state,
  error,
  onCancel,
  onConfirm,
}: {
  state: SampleRestoreState
  error: string
  onCancel: () => void
  onConfirm: () => void
}) {
  const restoring = state === 'restoring'
  return (
    <ModalFrame labelledBy="reset-demo-title" testId="reset-demo-dialog" onCancel={restoring ? undefined : onCancel}>
      <AppDialogHeader
        icon={<RefreshCcw size={18} />}
        iconClassName="bg-amber-50 text-amber-700"
        titleId="reset-demo-title"
        title="Restore sample data?"
        message="Restore the bundled fictitious InfraBinder sample data. It replaces every workspace in this browser, your own included. A rollback copy is kept under Settings."
      />

      <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm leading-6 text-blue-950">
        <div><strong>After restore:</strong> ACME Logistics opens as the stable sample workspace.</div>
        <div>LP-MAG-02, Nova isolation and scoped documentation packs are restored.</div>
      </div>

      <div data-testid="reset-demo-state" className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600" aria-live="polite">
        Restore state: {state}
      </div>

      {state === 'error' && (
        <div data-testid="reset-demo-error" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
          {error || 'Reset failed'}
        </div>
      )}

      <AppDialogActions
        cancelLabel="Cancel"
        confirmLabel={restoring ? 'Restoring...' : 'Confirm restore'}
        cancelTestId="reset-demo-cancel"
        confirmTestId="reset-demo-confirm"
        confirmClassName="bg-rose-700 text-white hover:bg-rose-600"
        disabled={restoring}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    </ModalFrame>
  )
}

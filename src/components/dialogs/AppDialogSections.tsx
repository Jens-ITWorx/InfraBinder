import type { ReactNode } from 'react'

export function AppDialogFrame({
  labelledBy,
  testId,
  children,
}: {
  labelledBy: string
  testId: string
  children: ReactNode
}) {
  return (
    <div className="ib-modal-backdrop fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby={labelledBy} data-testid={testId}>
      <div className="ib-modal-panel max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto p-5">
        {children}
      </div>
    </div>
  )
}

export function AppDialogHeader({
  icon,
  iconClassName,
  titleId,
  title,
  message,
}: {
  icon: ReactNode
  iconClassName: string
  titleId: string
  title: string
  message: string
}) {
  return (
    <div className="flex items-start gap-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${iconClassName}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <h2 id={titleId} className="text-lg font-semibold text-slate-950">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{message}</p>
      </div>
    </div>
  )
}

export function AppDialogActions({
  cancelLabel,
  confirmLabel,
  cancelTestId,
  confirmTestId,
  confirmClassName,
  disabled,
  onCancel,
  onConfirm,
}: {
  cancelLabel: string
  confirmLabel: string
  cancelTestId: string
  confirmTestId: string
  confirmClassName: string
  disabled?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <button
        type="button"
        data-testid={cancelTestId}
        className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={disabled}
        onClick={onCancel}
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        data-testid={confirmTestId}
        className={`rounded-lg px-4 py-2 text-sm font-medium shadow-sm disabled:cursor-wait disabled:opacity-70 ${confirmClassName}`}
        disabled={disabled}
        onClick={onConfirm}
      >
        {confirmLabel}
      </button>
    </div>
  )
}

import { useEffect, useRef, type ReactNode } from 'react'

const layouts = {
  center: 'place-items-center p-4 open:grid',
  top: 'px-3 py-4 open:block sm:py-16',
  drawer: 'items-stretch justify-end p-0 open:flex sm:p-3',
}

/**
 * A native modal dialog: the browser keeps focus inside, makes the page behind
 * it inert and sends Escape to the topmost one. Focus returns to the control
 * that opened it.
 */
export function ModalFrame({ labelledBy, label, describedBy, testId, layout = 'center', panelClassName = 'max-w-md p-5', initialFocus, onCancel, children }: {
  /** Id of the visible title, or `label` when there is none. */
  labelledBy?: string
  label?: string
  describedBy?: string
  testId: string
  layout?: keyof typeof layouts
  panelClassName?: string
  /** Selector of the control to focus; without it the browser takes the first one. */
  initialFocus?: string
  /** Escape. Without it the dialog can only be left through its buttons. */
  onCancel?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    if (dialog && !dialog.open) dialog.showModal()
    if (initialFocus) dialog?.querySelector<HTMLElement>(initialFocus)?.focus()
    return () => {
      dialog?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [initialFocus])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-label={label}
      aria-describedby={describedBy}
      data-testid={testId}
      className={`ib-modal-backdrop fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none border-0 text-inherit ${layouts[layout]}`}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onCancel?.()
      }}
      onClose={(event) => {
        // The browser may close on a second Escape without asking. Closing is up to the owner.
        if (event.target !== event.currentTarget || ref.current?.open || !ref.current?.isConnected) return
        ref.current.showModal()
        onCancel?.()
      }}
    >
      {layout !== 'center' ? children : (
        <div className={`ib-modal-panel max-h-[calc(100dvh-2rem)] w-full overflow-y-auto ${panelClassName}`}>{children}</div>
      )}
    </dialog>
  )
}

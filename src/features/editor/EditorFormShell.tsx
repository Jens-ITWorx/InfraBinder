import { useId, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { FormValidationResult } from '../../lib/forms'

export function FormShell({
  title,
  description,
  validation,
  children,
  onSubmit,
  onClose,
}: {
  title: string
  description: string
  validation?: FormValidationResult<unknown>
  children: ReactNode
  onSubmit: () => void
  onClose: () => void
}) {
  const titleId = useId()
  const descriptionId = useId()
  const errors = validation ? Object.values(validation.errors) : []
  const warnings = validation ? Object.values(validation.warnings) : []
  return (
    <div className="ib-modal-backdrop fixed inset-0 z-50 flex items-stretch justify-end p-0 sm:p-3" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} data-testid="entity-editor-dialog">
      <form className="ib-editor-drawer flex h-full w-full max-w-[42rem] flex-col overflow-hidden sm:rounded-lg" onSubmit={(event) => { event.preventDefault(); onSubmit() }}>
        <div className="border-b border-[#dedce8] bg-white px-4 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="ib-kicker mb-1">Record editor</div>
              <h2 id={titleId} className="text-lg font-semibold tracking-[-0.02em] text-[#1a1b22]">{title}</h2>
              <p id={descriptionId} className="mt-1 text-[13px] leading-5 text-[#696878]">{description}</p>
            </div>
            <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Close editor"><X size={18} /></button>
          </div>
          {!!errors.length && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <div className="font-semibold">Fix these before saving</div>
              <ul className="mt-1 list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
            </div>
          )}
          {!!warnings.length && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <div className="font-semibold">Non-blocking warnings</div>
              <ul className="mt-1 list-disc pl-5">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
              <div className="mt-2 text-xs font-medium">Review these warnings. Press Save again to continue anyway.</div>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#f8f6fc] px-4 py-5 sm:px-6">{children}</div>
        <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-[#dedce8] bg-white/95 px-4 py-3 shadow-[0_-8px_20px_rgba(15,23,42,0.06)] backdrop-blur sm:flex-row sm:justify-end sm:px-6">
          <button type="button" className="ib-secondary-button" onClick={onClose}>Cancel</button>
          <button className="ib-primary-button">Save</button>
        </div>
      </form>
    </div>
  )
}

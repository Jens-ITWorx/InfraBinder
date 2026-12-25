import { useId, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { ModalFrame } from '../../components/dialogs/ModalFrame'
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
  const touched = useRef(false)
  const [discarding, setDiscarding] = useState(false)
  const touch = () => { touched.current = true }
  const requestClose = () => touched.current ? setDiscarding(true) : onClose()
  const errors = validation ? Object.values(validation.errors) : []
  const warnings = validation ? Object.values(validation.warnings) : []
  return (
    <ModalFrame layout="drawer" labelledBy={titleId} describedBy={descriptionId} testId="entity-editor-dialog" initialFocus="[data-editor-fields] :is(input, select, textarea)" onCancel={requestClose}>
      <form className="ib-editor-drawer flex h-full w-full max-w-[42rem] flex-col overflow-hidden sm:rounded-lg" noValidate onChange={touch} onSubmit={(event) => { event.preventDefault(); setDiscarding(false); onSubmit() }}>
        <div className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="ib-kicker mb-1">Record editor</div>
              <h2 id={titleId} className="text-lg font-semibold tracking-[-0.02em] text-slate-950">{title}</h2>
              <p id={descriptionId} className="mt-1 text-[13px] leading-5 text-slate-600">{description}</p>
            </div>
            <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={requestClose} aria-label="Close editor"><X size={18} /></button>
          </div>
          {!!errors.length && (
            <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <div className="font-semibold">Fix these before saving</div>
              <ul className="mt-1 list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
            </div>
          )}
          {!!warnings.length && (
            <div role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <div className="font-semibold">Check this first</div>
              <ul className="mt-1 list-disc pl-5">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
              <div className="mt-2 text-xs font-medium">Press Save again to store it anyway.</div>
            </div>
          )}
        </div>
        <div data-editor-fields onClick={(event) => { if ((event.target as Element).closest('button')) touch() }} className="min-h-0 flex-1 overflow-y-auto bg-slate-50 px-4 py-5 sm:px-6">{children}</div>
        <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:flex-row sm:justify-end sm:px-6">
          {discarding ? (
            <>
              <p role="alert" className="text-sm font-medium text-slate-900 sm:mr-auto sm:self-center">Discard your changes?</p>
              <button type="button" className="ib-secondary-button text-rose-700" onClick={onClose}>Discard changes</button>
              <button type="button" className="ib-primary-button" onClick={() => setDiscarding(false)}>Keep editing</button>
            </>
          ) : (
            <>
              <button type="button" className="ib-secondary-button" onClick={requestClose}>Cancel</button>
              <button className="ib-primary-button">Save</button>
            </>
          )}
        </div>
      </form>
    </ModalFrame>
  )
}

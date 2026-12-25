import { useId, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { ModalFrame } from '../../components/dialogs/ModalFrame'

export function ModalShell({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const titleId = useId()
  return (
    <ModalFrame labelledBy={titleId} testId="template-dialog" panelClassName="max-w-2xl p-5" onCancel={onClose}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-slate-950">{title}</h2>
          <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        {children}
    </ModalFrame>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mt-4 block">
      <span className="ib-kicker mb-1.5 block">{label}</span>
      {children}
    </label>
  )
}

export function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="ib-kicker">{label}</div>
      <div className="mt-1 text-sm font-medium text-slate-900">{value}</div>
    </div>
  )
}

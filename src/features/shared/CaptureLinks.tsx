import { X } from 'lucide-react'
import { describeLinkedObject } from '../../lib/workspaceFormatting'
import type { LocalFirstData } from '../../types/dataContracts'

export function CaptureLinks({ data, ids, onRemove }: { data: LocalFirstData; ids: string[]; onRemove: (id: string) => void }) {
  if (!ids.length) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      Will be linked to
      {ids.map((id) => {
        const name = describeLinkedObject(data, id)
        return <button key={id} type="button" className="ib-secondary-button" aria-label={`Do not link ${name}`} onClick={() => onRemove(id)}>{name} <X size={13} /></button>
      })}
    </div>
  )
}

export function CaptureError({ text }: { text: string }) {
  return text ? <p role="alert" className="mt-2 text-sm font-medium text-rose-700">{text}</p> : null
}

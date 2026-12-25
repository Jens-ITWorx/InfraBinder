import { useState } from 'react'
import type { RackUnit } from '../../types'
import { buildRackLayout } from '../../lib/networkReports'
import { Section } from '../../components/objectDetail/ObjectDetailPrimitives'

export function RackUnitGrid({
  visualUnits,
  unitMap,
  onEditRackUnit,
  onArchiveRackUnit,
}: {
  visualUnits: number[]
  unitMap: Map<number, ReturnType<typeof buildRackLayout>['units']>
  onEditRackUnit: (unit: RackUnit) => void
  onArchiveRackUnit: (unit: RackUnit) => void
}) {
  const [documentedOnly, setDocumentedOnly] = useState(false)
  const rows = documentedOnly ? visualUnits.filter((number) => unitMap.has(number)) : visualUnits
  return (
    <Section title="Rack Layout">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ib-text-muted)]">
        <span>{unitMap.size} of {visualUnits.length} positions documented</span>
        <label className="inline-flex min-h-9 items-center gap-2">
          <input type="checkbox" checked={documentedOnly} onChange={(event) => setDocumentedOnly(event.target.checked)} /> Documented positions only
        </label>
      </div>
      <div className="network-rack-frame">
        {!rows.length && <p className="p-3 text-sm text-[var(--ib-text-muted)]">No documented positions in this rack.</p>}
        {rows.map((unitNumber) => {
          const units = unitMap.get(unitNumber) ?? []
          return (
            <div key={unitNumber} className="network-rack-slot" data-documented={Boolean(units.length)}>
              <div className="network-rack-position">U{unitNumber}</div>
              <div className="min-w-0">
                {!units.length && <p className="px-3 py-2 text-xs">Undocumented</p>}
                {units.length > 1 && <p className="px-3 pt-2 text-xs font-medium text-amber-700">{units.length} records share this position. Check which one is right.</p>}
                {units.map((unit) => (
                  <div key={unit.id} className="flex min-w-0 flex-col gap-1 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 break-words">
                      <div className="font-medium text-[var(--ib-text-strong)]">{unit.assetName || unit.label || 'Documented rack note'}</div>
                      <div className="text-xs">{unit.assetType || 'Rack note'}{unit.notes && ` - ${unit.notes}`}</div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50" onClick={() => onEditRackUnit(unit)}>Edit</button>
                      <button className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50" onClick={() => onArchiveRackUnit(unit)}>Archive</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </Section>
  )
}

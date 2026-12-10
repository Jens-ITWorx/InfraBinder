import type { DataSafetyLevel } from '../../lib/dataSafety'
import type { IntegritySeverity } from '../../lib/dataIntegrity'

export function dataSafetyTone(status: DataSafetyLevel): 'green' | 'amber' | 'red' | 'slate' {
  if (status === 'ok') return 'green'
  if (status === 'critical') return 'red'
  if (status === 'warning') return 'amber'
  return 'slate'
}

export function integrityTone(severity: IntegritySeverity) {
  if (severity === 'critical') return 'red'
  if (severity === 'warning') return 'amber'
  return 'slate'
}

export function dataSafetyToneClass(status: DataSafetyLevel) {
  if (status === 'ok') return 'border-emerald-200 bg-emerald-50 text-emerald-900'
  if (status === 'critical') return 'border-rose-200 bg-rose-50 text-rose-900'
  if (status === 'warning') return 'border-amber-200 bg-amber-50 text-amber-900'
  return 'border-slate-200 bg-slate-50 text-slate-700'
}

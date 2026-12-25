import type { LucideIcon } from 'lucide-react'
import { recordIdentity, type Domain, type RecordType } from './domains'

type DomainMarkProps = { type?: RecordType; domain?: Domain; icon?: LucideIcon; size?: 'sm' | 'md' | 'lg' }

/** Small tinted tile that shows what kind of record a row or page is about. */
export function DomainMark({ type, domain, icon, size = 'md' }: DomainMarkProps) {
  const identity = type ? recordIdentity[type] : undefined
  const Icon = icon ?? identity?.icon
  if (!Icon) return null
  return (
    <span className="ib-domain-mark" data-domain={domain ?? identity?.domain ?? 'core'} data-size={size} title={type} aria-hidden="true">
      <Icon size={size === 'lg' ? 20 : size === 'sm' ? 13 : 15} strokeWidth={1.7} />
    </span>
  )
}

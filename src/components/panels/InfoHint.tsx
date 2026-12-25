import { useEffect, useId, useRef, useState } from 'react'
import { Info } from 'lucide-react'

/**
 * Secondary explanation that stays out of the resting layout. It appears on
 * hover, on keyboard focus or after a click (for touch), and Esc closes it.
 */
export function InfoHint({ text, label = 'About this page' }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false)
  const [align, setAlign] = useState<'start' | 'end'>('start')
  const id = useId()
  const root = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <span
      ref={root}
      className="ib-info-hint"
      data-open={open}
      data-align={align}
      // A hint in the right half of the window opens leftwards so it stays on screen.
      onPointerEnter={() => setAlign(alignFor(root.current))}
      onFocus={() => setAlign(alignFor(root.current))}
    >
      <button type="button" className="ib-info-hint-trigger" aria-label={label} aria-describedby={id} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Info size={14} aria-hidden="true" />
      </button>
      <span role="tooltip" id={id} className="ib-info-hint-body">{text}</span>
    </span>
  )
}

function alignFor(element: HTMLElement | null): 'start' | 'end' {
  if (!element || typeof window === 'undefined') return 'start'
  return element.getBoundingClientRect().left > window.innerWidth / 2 ? 'end' : 'start'
}

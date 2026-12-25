import { useEffect, useRef, useState } from 'react'
import { motionAllowed } from '../../theme/theme'

/**
 * A number that counts to its new value and flashes once when it changes, so a
 * live update is noticed. The first render shows the value directly; with motion
 * off it always does. While counting, screen readers get the final value only.
 */
export function AnimatedFigure({ value, format = String, className = '' }: { value: number; format?: (value: number) => string; className?: string }) {
  const [shown, setShown] = useState(value)
  const [flash, setFlash] = useState(0)
  const previous = useRef(value)

  useEffect(() => {
    const from = previous.current
    previous.current = value
    if (from === value) return
    if (!motionAllowed()) {
      setShown(value)
      return
    }
    setFlash((count) => count + 1)
    const start = performance.now()
    const duration = Math.min(600, 180 + Math.abs(value - from) * 12)
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      setShown(Math.round(from + (value - from) * eased))
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <span key={flash} className={`${className} ${flash ? 'ib-figure-flash' : ''}`.trim() || undefined}>
      {shown === value ? format(value) : (
        <>
          <span aria-hidden="true">{format(shown)}</span>
          <span className="sr-only">{format(value)}</span>
        </>
      )}
    </span>
  )
}

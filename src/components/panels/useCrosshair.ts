import { useState, type PointerEvent } from 'react'

/** Pointer position across a chart as a 0–100 share of its width, or null when the pointer is outside. */
export function useCrosshair() {
  const [x, setX] = useState<number | null>(null)
  return {
    x,
    handlers: {
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const box = event.currentTarget.getBoundingClientRect()
        if (!box.width) return
        setX(Math.min(100, Math.max(0, ((event.clientX - box.left) / box.width) * 100)))
      },
      onPointerLeave: () => setX(null),
    },
  }
}

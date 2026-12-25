import { useState } from 'react'

export type ShowText = (text: string, ms?: number | 'stay') => void

/** Shows a text for a while. Every new text gets its own full time: the timer of the one before it stops. */
export function transientSetter(set: (text: string) => void): ShowText {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (text, ms = 2000) => {
    clearTimeout(timer)
    set(text)
    timer = text && ms !== 'stay' ? setTimeout(() => set(''), ms) : undefined
  }
}

/** A message that goes away by itself, and the function that shows one. */
export function useTransientText(): [string, ShowText] {
  const [text, setText] = useState('')
  const [show] = useState(() => transientSetter(setText))
  return [text, show]
}

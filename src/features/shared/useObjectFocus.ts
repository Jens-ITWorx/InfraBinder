import { useEffect, useRef } from 'react'
import { takeFocus, type ObjectFocus } from '../../lib/objectFocus'

/**
 * Shows the record that a search result, link or palette command points to. Every request counts
 * once, also when it is for the same record as the last one; saving the record later does not.
 */
export function useObjectFocus(focus: ObjectFocus | undefined, items: Array<{ id: string }>, show: (id: string) => void) {
  const applied = useRef<ObjectFocus>(undefined)
  useEffect(() => {
    if (focus && takeFocus(applied, focus, items.some((item) => item.id === focus.objectId))) show(focus.objectId)
  })
}

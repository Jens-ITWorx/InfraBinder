import { useMemo, useState } from 'react'
import { buildCaptureSuggestions } from '../../lib/capture'
import type { CaptureSaveResult } from '../../lib/captureTypes'
import type { QuickCaptureInput } from '../../types/captureContracts'
import type { LocalFirstData } from '../../types/dataContracts'

/** What every capture form shares: links the user can drop, and a save that keeps the text until it worked. */
export function useCaptureDraft({ data, workspaceId, text, linkedId = '', onSave }: {
  data: LocalFirstData
  workspaceId: string
  text: string
  linkedId?: string
  onSave: (input: QuickCaptureInput) => Promise<CaptureSaveResult>
}) {
  const [removedIds, setRemovedIds] = useState<string[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const suggestions = useMemo(() => buildCaptureSuggestions(data, workspaceId, text), [data, workspaceId, text])
  const suggestedIds = suggestions.linkedObjectIds.filter((id) => id !== linkedId && !removedIds.includes(id))

  const save = async (input: Omit<QuickCaptureInput, 'linkedObjectIds' | 'rawText'>) => {
    if (saving) return false
    if (!text.trim()) {
      setError('Write a short note first.')
      return false
    }
    setSaving(true)
    setError('')
    const result = await onSave({ ...input, rawText: text.trim(), linkedObjectIds: linkedId ? [linkedId, ...suggestedIds] : suggestedIds })
      .catch((): CaptureSaveResult => ({ saved: false, reason: 'The capture could not be saved. Your text is still here.' }))
    setSaving(false)
    if (result.saved) setRemovedIds([])
    else setError(result.reason)
    return result.saved
  }

  return { suggestions, suggestedIds, removeLink: (id: string) => setRemovedIds((ids) => [...ids, id]), error, saving, save }
}

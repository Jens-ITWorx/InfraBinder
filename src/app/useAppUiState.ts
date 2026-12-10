import { useEffect, useState } from 'react'
import type { SampleRestoreState } from '../components/dialogs/AppDialogs'
import type { ObjectFocus } from '../lib/objectFocus'
import type { CaptureConversionState } from '../types/captureContracts'
import type { EditorState } from '../types/editorContracts'
import { parseObjectFocus } from './routes'

export function useAppUiState() {
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false)
  const [activeSavedViewId, setActiveSavedViewId] = useState<string | null>(null)
  const [objectFocus, setObjectFocus] = useState<ObjectFocus | null>(() => parseObjectFocus(window.location.search))
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [captureConversion, setCaptureConversion] = useState<CaptureConversionState | null>(null)
  const [sampleRestoreState, setSampleRestoreState] = useState<SampleRestoreState>('idle')
  const [sampleRestoreError, setSampleRestoreError] = useState('')

  useEffect(() => {
    const onPopState = () => setObjectFocus(parseObjectFocus(window.location.search))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return {
    quickCaptureOpen,
    setQuickCaptureOpen,
    activeSavedViewId,
    setActiveSavedViewId,
    objectFocus,
    setObjectFocus,
    editor,
    setEditor,
    captureConversion,
    setCaptureConversion,
    sampleRestoreState,
    setSampleRestoreState,
    sampleRestoreError,
    setSampleRestoreError,
  }
}

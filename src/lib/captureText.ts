import type { CaptureNote } from '../types'

export function captureTitle(note: CaptureNote) {
  return note.title?.trim() || note.rawText.split(/[.!?\n]/)[0]?.trim().slice(0, 80) || 'Captured note'
}

export function appendCapturedText(current: string, rawText: string) {
  const existing = current?.trim() ?? ''
  const addition = `Captured note: ${rawText}`
  if (`${existing}\n\n`.includes(`${addition}\n\n`)) return existing
  return existing ? `${existing}\n\n${addition}` : addition
}

import type { CaptureNote } from '../types'

export const forbiddenCaptureTextPattern = /\b(password|secret|token|api\s*key|apikey|private\s*key)\b/i
export const ipv4CapturePattern = /\b(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}\b/g

export function captureTitle(note: CaptureNote) {
  return note.title?.trim() || note.rawText.split(/[.!?\n]/)[0]?.trim().slice(0, 80) || 'Captured note'
}

export function appendCapturedText(current: string, rawText: string) {
  const prefix = current?.trim() ? `${current.trim()}\n\n` : ''
  return `${prefix}Captured note: ${rawText}`
}

import type { Attachment, ReviewMetadata } from '../types'
import { attachmentCategoryLabel } from './attachments'
import { getReviewState, reviewStatusFromState } from './lifecycle'
import { formatAttachmentSize } from './workspaceFormatting'

type NamedRecord = { id: string; name?: string; title?: string; displayName?: string; fileName?: string; ipAddress?: string }

export const documented = (value: unknown, empty = 'Not documented') => String(value ?? '').trim() || empty

export const bullets = (items: string[], empty: string) => (items.length ? items : [empty]).map((item) => `- ${item}`).join('\n')

const cell = (value: unknown) => String(value ?? '').replaceAll('|', '\\|').replace(/\s*\r?\n\s*/g, ' ').trim()

export function table(headers: string[], rows: unknown[][], empty = '') {
  if (!rows.length) return `- ${empty}`
  return [headers, headers.map(() => '---'), ...rows.map((row) => row.map(cell))].map((row) => `| ${row.join(' | ')} |`).join('\n')
}

export const fieldTable = (rows: Array<[string, unknown]>) => table(['Field', 'Value'], rows.map(([label, value]) => [label, documented(value)]))

export function recordName(item?: object) {
  const record = item as NamedRecord | undefined
  return record ? record.name || record.title || record.displayName || record.fileName || record.ipAddress || 'Unnamed record' : ''
}

export const nameOf = (items: NamedRecord[], id?: string) => recordName(items.find((item) => item.id === id))

/** Names only what is in `items`; an id that cannot be resolved is left out instead of printed. */
export const linkedNames = (ids: string[] | undefined, items: NamedRecord[], empty = 'None linked') =>
  (ids ?? []).map((id) => nameOf(items, id)).filter(Boolean).join(', ') || empty

export function reviewLines(item: ReviewMetadata & { updatedAt?: string }) {
  const entity = { ...item, id: 'markdown-item' }
  const status = reviewStatusFromState(entity)
  const { category } = getReviewState(entity)
  const note = status === 'stale' ? 'documentation is stale or overdue'
    : category === 'never_reviewed' ? 'documentation has never been reviewed'
      : category === 'recently_changed' ? 'recently updated after last review'
        : 'within review window'
  return [
    `- Review status: ${status}`,
    `- Last reviewed: ${item.lastReviewedAt || 'Never'}`,
    `- Next review due: ${item.nextReviewAt || 'Not scheduled'}`,
    `- Updated at: ${item.updatedAt || 'Unknown'}`,
    `- Review note: ${note}`,
  ].join('\n')
}

export const attachmentLines = (attachments: Attachment[]) => bullets(attachments.map((item) =>
  `${item.fileName} (${attachmentCategoryLabel(item.category)}, ${formatAttachmentSize(item.fileSize)}): ${item.description || 'No description documented.'}`), 'No evidence attached yet.')

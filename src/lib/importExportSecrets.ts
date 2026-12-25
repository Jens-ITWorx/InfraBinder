import type { LocalFirstData } from '../types/dataContracts'
import { attachmentMetadataForExport } from './attachments'
import { containsSecretValue } from './secretPatterns'

const forbiddenKeyPattern = /(^|\.|_|\b)(password|secret|token|apikey|api_key|privatekey|private_key)(\b|_|$)/i

export function stripAttachmentBlobs(data: LocalFirstData): LocalFirstData {
  return {
    ...data,
    attachments: data.attachments.map(attachmentMetadataForExport),
  }
}

/** InfraBinder has no fields for secrets, so a file that has them is not a backup of it. */
export function assertNoSecretFields(value: unknown, path = 'import') {
  if (Array.isArray(value)) value.forEach((item, index) => assertNoSecretFields(item, `${path}.${index}`))
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (forbiddenKeyPattern.test(key)) throw new Error(`Import rejected: forbidden secret field at ${path}.${key}`)
      assertNoSecretFields(child, `${path}.${key}`)
    }
  }
}

/** Names the records whose text looks like it holds a secret, never the text itself. */
export function findSecretLocations(data: LocalFirstData) {
  const found: string[] = []
  for (const [collection, items] of Object.entries(data) as unknown as [string, Record<string, unknown>[]][]) {
    for (const item of items) {
      const fields = Object.entries(item).filter(([, value]) => holdsSecret(value)).map(([field]) => field)
      if (!fields.length) continue
      const name = [item.name, item.title, item.displayName, item.fileName, item.id].find((value) => typeof value === 'string' && value && !containsSecretValue(value)) ?? 'record'
      found.push(`${collection}: ${String(name)} (${fields.join(', ')})`)
    }
  }
  return found
}

function holdsSecret(value: unknown): boolean {
  if (typeof value === 'string') return containsSecretValue(value)
  if (Array.isArray(value)) return value.some(holdsSecret)
  return Boolean(value) && typeof value === 'object' && Object.values(value as object).some(holdsSecret)
}

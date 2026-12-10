import type { LocalFirstData } from '../types/dataContracts'
import { attachmentMetadataForExport } from './attachments'

const forbiddenKeyPattern = /(^|\.|_|\b)(password|secret|token|apikey|api_key|privatekey|private_key)(\b|_|$)/i
const forbiddenValuePattern = /\b(password|secret|api\s*key|bearer\s+[a-z0-9._-]+|token\s+[a-z0-9._-]+)\b/i

export function stripAttachmentBlobs(data: LocalFirstData): LocalFirstData {
  return {
    ...data,
    attachments: data.attachments.map(attachmentMetadataForExport),
  }
}

export function assertNoForbiddenSecrets(value: unknown, path = 'import') {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoForbiddenSecrets(item, `${path}.${index}`))
    return
  }

  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, child]) => {
      const nextPath = `${path}.${key}`
      if (forbiddenKeyPattern.test(key)) throw new Error(`Import rejected: forbidden secret field at ${nextPath}`)
      assertNoForbiddenSecrets(child, nextPath)
    })
    return
  }

  if (typeof value === 'string' && forbiddenValuePattern.test(value)) {
    throw new Error(`Import rejected: forbidden secret-like value at ${path}`)
  }
}

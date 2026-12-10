import { strToU8, zipSync } from 'fflate'
import type { DocumentationPack } from './documentationPackTypes'

export function buildDocumentationPackZip(pack: DocumentationPack): Uint8Array {
  const files = pack.files.reduce<Record<string, Uint8Array>>((next, file) => {
    next[`${pack.folderName}/${file.name}`] = strToU8(file.content)
    return next
  }, {})
  pack.binaryFiles.forEach((file) => {
    files[`${pack.folderName}/${file.name}`] = file.bytes
  })
  return zipSync(files, { level: 6 })
}

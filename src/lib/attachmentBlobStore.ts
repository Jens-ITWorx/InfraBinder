import type { Attachment } from '../types'
import { currentBrowserStorageScope, scopedStorageName, type BrowserStorageScope } from './browserStorageScope'

export interface AttachmentBlobRecord {
  attachmentId: string
  storageRef: string
  fileName: string
  fileType: string
  fileSize: number
  dataUrl: string
  updatedAt: string
}

const blobDatabase = 'infrabinder-attachment-blobs'
const storeName = 'blobs'

export function attachmentStorageRef(attachmentId: string) {
  return `attachment:${attachmentId}`
}

export function attachmentHasInlineBlob(attachment: Attachment) {
  return Boolean(attachment.blobDataUrl)
}

export function attachmentHasBlobReference(attachment: Attachment) {
  return Boolean(attachment.storageRef || attachment.blobDataUrl)
}

export function stripInlineAttachmentBlob(attachment: Attachment): Attachment {
  const { blobDataUrl: _blobDataUrl, ...metadata } = attachment
  return metadata
}

export function buildAttachmentBlobRecord(attachment: Attachment, dataUrl: string, updatedAt = new Date().toISOString()): AttachmentBlobRecord {
  return {
    attachmentId: attachment.id,
    storageRef: attachment.storageRef || attachmentStorageRef(attachment.id),
    fileName: attachment.fileName,
    fileType: attachment.fileType || 'application/octet-stream',
    fileSize: attachment.fileSize,
    dataUrl,
    updatedAt,
  }
}

export async function saveAttachmentFileBlob(attachmentId: string, file: File) {
  const dataUrl = await fileToDataUrl(file)
  const record: AttachmentBlobRecord = {
    attachmentId,
    storageRef: attachmentStorageRef(attachmentId),
    fileName: file.name,
    fileType: file.type || 'application/octet-stream',
    fileSize: file.size,
    dataUrl,
    updatedAt: new Date().toISOString(),
  }
  await saveAttachmentBlobRecord(record)
  return record
}

export async function saveAttachmentBlobRecord(record: AttachmentBlobRecord) {
  const db = await openAttachmentBlobDb()
  try {
    await writeBlob(db, record)
  } finally {
    db.close()
  }
}

export async function loadAttachmentBlobDataUrl(attachment: Attachment) {
  if (attachment.blobDataUrl) return attachment.blobDataUrl
  const db = await openAttachmentBlobDb()
  try {
    const record = await requestToPromise<AttachmentBlobRecord | undefined>(
      db.transaction(storeName, 'readonly').objectStore(storeName).get(attachment.id),
    )
    return record?.dataUrl
  } finally {
    db.close()
  }
}

export async function deleteAttachmentBlob(attachmentId: string) {
  await deleteAttachmentBlobs([attachmentId])
}

export async function deleteAttachmentBlobs(attachmentIds: string[], scope = currentBrowserStorageScope()) {
  if (!attachmentIds.length) return
  const db = await openAttachmentBlobDb(scopedStorageName(blobDatabase, scope))
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite')
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error ?? new Error('Attachment files could not be deleted'))
      for (const id of attachmentIds) transaction.objectStore(storeName).delete(id)
    })
  } finally {
    db.close()
  }
}

export async function listAttachmentBlobIds(scope: BrowserStorageScope) {
  const db = await openAttachmentBlobDb(scopedStorageName(blobDatabase, scope))
  try {
    return (await requestToPromise(db.transaction(storeName, 'readonly').objectStore(storeName).getAllKeys())).map(String)
  } finally {
    db.close()
  }
}

export async function listAttachmentBlobRecords() {
  const db = await openAttachmentBlobDb()
  try {
    return await requestToPromise<AttachmentBlobRecord[]>(db.transaction(storeName, 'readonly').objectStore(storeName).getAll())
  } finally {
    db.close()
  }
}

/** Only migrate files referenced by permitted legacy records or rollback snapshots. */
export async function migrateLegacyAttachmentFiles(ids: Set<string>, targetScope: BrowserStorageScope) {
  if (!ids.size || typeof indexedDB === 'undefined') return
  const source = await openAttachmentBlobDb(blobDatabase)
  try {
    const target = await openAttachmentBlobDb(scopedStorageName(blobDatabase, targetScope))
    try {
      for (const id of ids) {
        const record = await requestToPromise<AttachmentBlobRecord | undefined>(source.transaction(storeName).objectStore(storeName).get(id))
        if (record) await writeBlob(target, record, true)
      }
    } finally {
      target.close()
    }
  } finally {
    source.close()
  }
}

function writeBlob(db: IDBDatabase, record: AttachmentBlobRecord, onlyIfMissing = false) {
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Attachment file could not be saved'))
    const store = transaction.objectStore(storeName)
    if (onlyIfMissing) {
      const existing = store.getKey(record.attachmentId)
      existing.onsuccess = () => { if (existing.result === undefined) store.put(record) }
    } else {
      store.put(record)
    }
  })
}

export async function migrateInlineAttachmentBlobs(attachments: Attachment[]) {
  const prepared = prepareInlineAttachmentBlobMigration(attachments)
  for (const record of prepared.records) {
    await saveAttachmentBlobRecord(record)
  }
  return {
    migratedIds: prepared.migratedIds,
    attachments: prepared.attachments,
  }
}

export function prepareInlineAttachmentBlobMigration(attachments: Attachment[]) {
  const migratedIds: string[] = []
  const records: AttachmentBlobRecord[] = []
  for (const attachment of attachments) {
    if (!attachment.blobDataUrl) continue
    records.push(buildAttachmentBlobRecord(attachment, attachment.blobDataUrl))
    migratedIds.push(attachment.id)
  }
  return {
    migratedIds,
    records,
    attachments: attachments.map(stripInlineAttachmentBlob),
  }
}

export function dataUrlToBytes(value: string) {
  const match = /^data:.*?;base64,(.*)$/i.exec(value)
  if (!match) return undefined
  const binary = atob(match[1])
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('File could not be read'))
    reader.readAsDataURL(file)
  })
}

function openAttachmentBlobDb(dbName = scopedStorageName(blobDatabase)) {
  if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available for attachment blob storage')
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: 'attachmentId' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Attachment blob database could not be opened'))
  })
}

function requestToPromise<T = unknown>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Attachment blob operation failed'))
  })
}

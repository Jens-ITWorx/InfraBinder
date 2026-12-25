import type { BackupPayload } from './importExport'

export interface EncryptedBackupPayload {
  meta: {
    app: 'InfraBinder'
    version: 1
    encrypted: true
    algorithm: 'AES-GCM'
    kdf: 'PBKDF2-SHA-256'
    iterations: number
    salt: string
    iv: string
    encryptedAt: string
  }
  ciphertext: string
}

/** Rounds for new files. Older files keep the count they were made with. */
const currentIterations = 600_000
const iterationLimits = { min: 100_000, max: 5_000_000 }
const saltBytes = 16
const ivBytes = 12

export async function encryptBackupPayload(payload: BackupPayload, passphrase: string, now = new Date().toISOString(), iterations = currentIterations): Promise<EncryptedBackupPayload> {
  assertPassphrase(passphrase)
  const cryptoApi = getCrypto()
  const salt = cryptoApi.getRandomValues(new Uint8Array(saltBytes))
  const iv = cryptoApi.getRandomValues(new Uint8Array(ivBytes))
  const key = await deriveKey(passphrase, salt, iterations)
  const plaintext = new TextEncoder().encode(JSON.stringify(payload))
  const encrypted = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv: bufferSource(iv) }, key, plaintext)
  return {
    meta: {
      app: 'InfraBinder',
      version: 1,
      encrypted: true,
      algorithm: 'AES-GCM',
      kdf: 'PBKDF2-SHA-256',
      iterations,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      encryptedAt: now,
    },
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  }
}

export async function decryptBackupPayload(payload: unknown, passphrase: string): Promise<BackupPayload> {
  assertPassphrase(passphrase)
  if (!isEncryptedBackupPayload(payload)) throw new Error('Encrypted backup envelope is invalid')
  try {
    const salt = base64ToBytes(payload.meta.salt)
    const iv = base64ToBytes(payload.meta.iv)
    const ciphertext = base64ToBytes(payload.ciphertext)
    const key = await deriveKey(passphrase, salt, payload.meta.iterations)
    const decrypted = await getCrypto().subtle.decrypt({ name: 'AES-GCM', iv: bufferSource(iv) }, key, bufferSource(ciphertext))
    return JSON.parse(new TextDecoder().decode(decrypted)) as BackupPayload
  } catch {
    throw new Error('Could not decrypt backup. Check the passphrase and file contents.')
  }
}

export function isEncryptedBackupPayload(payload: unknown): payload is EncryptedBackupPayload {
  if (!payload || typeof payload !== 'object') return false
  const candidate = payload as Partial<EncryptedBackupPayload>
  return candidate.meta?.app === 'InfraBinder'
    && candidate.meta.version === 1
    && candidate.meta.encrypted === true
    && candidate.meta.algorithm === 'AES-GCM'
    && candidate.meta.kdf === 'PBKDF2-SHA-256'
    && Number.isInteger(candidate.meta.iterations)
    && candidate.meta.iterations >= iterationLimits.min
    && candidate.meta.iterations <= iterationLimits.max
    && typeof candidate.meta.salt === 'string'
    && typeof candidate.meta.iv === 'string'
    && typeof candidate.ciphertext === 'string'
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number) {
  const keyMaterial = await getCrypto().subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return getCrypto().subtle.deriveKey(
    { name: 'PBKDF2', salt: bufferSource(salt), iterations, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

function assertPassphrase(passphrase: string) {
  if (passphrase.trim().length < 12) throw new Error('Passphrase must be at least 12 characters.')
}

function getCrypto(): Crypto {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is not available in this browser.')
  return globalThis.crypto
}

function bytesToBase64(bytes: Uint8Array) {
  if (typeof btoa === 'function') {
    let binary = ''
    bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
    return btoa(binary)
  }
  return Buffer.from(bytes).toString('base64')
}

function base64ToBytes(value: string) {
  if (typeof atob === 'function') {
    const binary = atob(value)
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  }
  return Uint8Array.from(Buffer.from(value, 'base64'))
}

function bufferSource(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy
}

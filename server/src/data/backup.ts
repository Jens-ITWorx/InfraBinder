import { closeSync, constants, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, renameSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { closeStore, DATABASE_PATH } from './database.ts'

const SQLITE_BUSY = 5
const SIDECARS = ['-wal', '-shm']

export function verifyDatabaseFile(path: string): void {
  const candidate = new DatabaseSync(resolve(path), { readOnly: true })
  try {
    const result = candidate.prepare('PRAGMA integrity_check').get() as { integrity_check?: string }
    if (result.integrity_check !== 'ok') throw new Error(`Database integrity check failed: ${result.integrity_check ?? 'unknown result'}`)
    const schema = candidate.prepare('SELECT MAX(version) AS version FROM schema_migrations').get() as { version?: number }
    if (!schema.version) throw new Error('Database does not contain an InfraBinder schema version')
  } finally {
    candidate.close()
  }
}

/** Writes a verified copy of the whole database, including changes that are still in the write-ahead log. */
function snapshotDatabase(source: string, target: string): void {
  const live = new DatabaseSync(source, { readOnly: true })
  try {
    live.exec('PRAGMA busy_timeout = 5000')
    live.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`)
  } finally {
    live.close()
  }
  verifyDatabaseFile(target)
  const file = openSync(target, 'r+')
  try { fsyncSync(file) }
  finally { closeSync(file) }
}

export async function backupStore(destination: string): Promise<{ database: string; destination: string; pages: number }> {
  const target = resolve(destination)
  if (existsSync(target)) throw new Error(`Backup destination already exists: ${target}`)
  if (!existsSync(DATABASE_PATH)) throw new Error(`There is no gateway database at ${DATABASE_PATH}. Set STATE_DIR to the gateway state directory.`)
  mkdirSync(dirname(target), { recursive: true })
  try { snapshotDatabase(DATABASE_PATH, target) }
  catch (error) {
    removeDatabaseFiles(target)
    throw error
  }
  const pageCount = new DatabaseSync(target, { readOnly: true })
  let pages = 0
  try { pages = Number((pageCount.prepare('PRAGMA page_count').get() as { page_count?: number }).page_count ?? 0) }
  finally { pageCount.close() }
  return { database: DATABASE_PATH, destination: target, pages }
}

export type SafetyCopy = { path: string; kind: 'snapshot' | 'raw-files' }

function timestamp(): string {
  return new Date().toISOString().replace(/[-:.]/g, '')
}

function safetyCopyPath(): string {
  const base = `${DATABASE_PATH}.before-restore-${timestamp()}`
  let candidate = base
  for (let suffix = 2; ['', ...SIDECARS].some((sidecar) => existsSync(candidate + sidecar)); suffix += 1) candidate = `${base}-${suffix}`
  return candidate
}

/** Keeps the current database under a new name. A corrupt one is kept as the raw files, so it can still be examined or salvaged. */
function preserveCurrentDatabase(): SafetyCopy | null {
  const files = ['', ...SIDECARS].filter((suffix) => existsSync(DATABASE_PATH + suffix))
  if (!files.length) return null
  const path = safetyCopyPath()
  try {
    snapshotDatabase(DATABASE_PATH, path)
    return { path, kind: 'snapshot' }
  } catch {
    removeDatabaseFiles(path)
    try { for (const suffix of files) copyFileSync(DATABASE_PATH + suffix, path + suffix, constants.COPYFILE_EXCL) }
    catch (error) {
      removeDatabaseFiles(path)
      throw error
    }
    return { path, kind: 'raw-files' }
  }
}

function removeDatabaseFiles(path: string): void {
  for (const suffix of ['', ...SIDECARS]) rmSync(path + suffix, { force: true })
}

/** Leaving WAL mode needs the database for itself, so this fails while a gateway still has it open. */
function databaseIsInUse(): boolean {
  if (!existsSync(DATABASE_PATH)) return false
  let probe: DatabaseSync | undefined
  try {
    probe = new DatabaseSync(DATABASE_PATH)
    probe.prepare('PRAGMA journal_mode = DELETE').get()
    return false
  } catch (error) {
    return (Number((error as { errcode?: number }).errcode) & 0xff) === SQLITE_BUSY
  } finally {
    probe?.close()
  }
}

export function restoreStoreFromBackup(source: string, options: { create?: boolean } = {}): { database: string; safetyCopy: SafetyCopy | null } {
  const backupPath = resolve(source)
  if (backupPath === DATABASE_PATH) throw new Error('The backup and the gateway database are the same file')
  if (!existsSync(DATABASE_PATH) && !options.create) {
    throw new Error(`There is no gateway database at ${DATABASE_PATH}. Set STATE_DIR to the gateway state directory, or add --create to restore into this new location.`)
  }
  verifyDatabaseFile(backupPath)
  closeStore()
  mkdirSync(dirname(DATABASE_PATH), { recursive: true })

  // Prepare the replacement completely before the current database is touched.
  const replacement = `${DATABASE_PATH}.restoring-${timestamp()}`
  try {
    snapshotDatabase(backupPath, replacement)
    const safetyCopy = preserveCurrentDatabase()
    if (databaseIsInUse()) {
      if (safetyCopy) removeDatabaseFiles(safetyCopy.path)
      throw new Error(`The gateway is still using ${DATABASE_PATH}. Stop it before restoring; nothing was changed.`)
    }
    // A stopped SQLite process can still leave WAL/SHM sidecars behind. If they
    // survive the database replacement SQLite may replay post-backup writes into
    // the restored file on the next start.
    for (const suffix of SIDECARS) rmSync(DATABASE_PATH + suffix, { force: true })
    renameSync(replacement, DATABASE_PATH)
    verifyDatabaseFile(DATABASE_PATH)
    return { database: DATABASE_PATH, safetyCopy }
  } finally {
    rmSync(replacement, { force: true })
  }
}

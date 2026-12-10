// Run-once predeploy backup for the Docker Compose deployment.
//
// Runs before the new InfraBinder container replaces the old one. It uses only
// Node's built-in SQLite driver, never the application store, so it cannot apply
// schema migrations to the live database before the copy exists. VACUUM INTO
// takes a consistent online snapshot while the previous container keeps serving.
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const stateDir = process.env.STATE_DIR || '/data'
const source = join(stateDir, 'infrabinder.sqlite')

if (!existsSync(source)) {
  process.stdout.write('predeploy-backup: no database yet; nothing to back up\n')
  process.exit(0)
}

const release = (process.env.RELEASE_ID || 'unknown').replace(/[^A-Za-z0-9._-]/g, '') || 'unknown'
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
const backupDir = join(stateDir, 'backups')
mkdirSync(backupDir, { recursive: true })
const target = join(backupDir, `predeploy-${release}-${stamp}-${process.pid}.sqlite`)
if (existsSync(target)) throw new Error(`Backup destination already exists: ${target}`)

const live = new DatabaseSync(source, { readOnly: true })
try {
  live.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`)
} finally {
  live.close()
}

const copy = new DatabaseSync(target, { readOnly: true })
try {
  const integrity = copy.prepare('PRAGMA integrity_check').get()
  if (integrity?.integrity_check !== 'ok') throw new Error('predeploy-backup: integrity check failed')
  const schema = copy.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()
  if (!schema?.version) throw new Error('predeploy-backup: backup has no InfraBinder schema version')
  process.stdout.write(`predeploy-backup: verified ${target} (schema ${schema.version})\n`)
} finally {
  copy.close()
}

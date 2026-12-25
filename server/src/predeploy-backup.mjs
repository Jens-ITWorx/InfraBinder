// Run-once predeploy backup for the Docker Compose deployment.
//
// Runs before the new InfraBinder gateway starts. It uses only Node's built-in
// SQLite driver, never the application store, so it cannot apply schema
// migrations to the database before the copy exists. During `docker compose up`
// the previous container is already gone, and a failure here keeps the new one
// from starting. Run it separately before an upgrade, as the runbook describes.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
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

// A half-written snapshot must not look like a backup or keep a full disk full.
let verified = false
process.on('exit', () => { if (!verified) rmSync(target, { force: true }) })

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
  verified = true
  process.stdout.write(`predeploy-backup: verified ${target} (schema ${schema.version})\n`)
} finally {
  copy.close()
}

// Snapshots share the volume with the live database. Only files this script
// made are removed, and only after the new snapshot has been verified. Failing
// to clean up is no reason to stop the deployment.
const keep = Number(process.env.PREDEPLOY_BACKUP_KEEP?.trim() || 5)
if (!Number.isInteger(keep) || keep < 0) {
  process.stderr.write('predeploy-backup: PREDEPLOY_BACKUP_KEEP is not a whole number; every snapshot was kept\n')
} else if (keep > 0) {
  const ownSnapshot = /^predeploy-.+-(\d{8}T\d{6}Z)-\d+\.sqlite$/
  const expired = readdirSync(backupDir)
    .flatMap((name) => ownSnapshot.test(name) ? [{ name, stamp: ownSnapshot.exec(name)[1] }] : [])
    .sort((left, right) => right.stamp.localeCompare(left.stamp))
    .filter(({ name }) => join(backupDir, name) !== target)
    .slice(keep - 1)
  try {
    for (const { name } of expired) rmSync(join(backupDir, name))
    if (expired.length) process.stdout.write(`predeploy-backup: removed ${expired.length} older snapshot(s), kept ${keep}\n`)
  } catch (error) {
    process.stderr.write(`predeploy-backup: older snapshots could not be removed: ${error instanceof Error ? error.message : error}\n`)
  }
}

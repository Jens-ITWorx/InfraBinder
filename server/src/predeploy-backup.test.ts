import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const serverDirectory = fileURLToPath(new URL('../', import.meta.url))

it('restores the prior SQLite state from a predeploy snapshot', () => {
  const stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-predeploy-'))
  const env = { ...process.env, STATE_DIR: stateDir, NODE_ENV: 'test', RELEASE_ID: 'test-candidate' }
  const runNode = (...args: string[]) => execFileSync(process.execPath, args, {
    cwd: serverDirectory,
    encoding: 'utf8',
    env,
  })

  try {
    expect(runNode('src/predeploy-backup.mjs')).toContain('no database yet')

    const databasePath = join(stateDir, 'infrabinder.sqlite')
    const before = new DatabaseSync(databasePath)
    try {
      before.exec(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
        INSERT INTO schema_migrations VALUES (4, datetime('now'));
        CREATE TABLE restore_markers (name TEXT PRIMARY KEY);
        INSERT INTO restore_markers VALUES ('prior release');
      `)
      expect(runNode('src/predeploy-backup.mjs')).toContain('(schema 4)')
      before.exec(`
        INSERT INTO schema_migrations VALUES (5, datetime('now'));
        INSERT INTO restore_markers VALUES ('failed candidate');
      `)
    } finally {
      before.close()
    }

    const backupDirectory = join(stateDir, 'backups')
    const snapshots = readdirSync(backupDirectory)
    expect(snapshots).toHaveLength(1)
    expect(snapshots[0]).toMatch(/^predeploy-test-candidate-.*\.sqlite$/)
    const snapshot = join(backupDirectory, snapshots[0])
    expect(JSON.parse(runNode('--import', 'tsx', 'src/cli.ts', 'verify', snapshot))).toMatchObject({ valid: true })
    expect(JSON.parse(runNode('--import', 'tsx', 'src/cli.ts', 'restore', snapshot))).toMatchObject({ restored: true })

    const restored = new DatabaseSync(databasePath, { readOnly: true })
    try {
      expect(restored.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()).toEqual({ version: 4 })
      expect(restored.prepare('SELECT name FROM restore_markers').all()).toEqual([{ name: 'prior release' }])
    } finally {
      restored.close()
    }
    expect(JSON.parse(runNode('--import', 'tsx', 'src/cli.ts', 'health'))).toMatchObject({ ready: true, driver: 'sqlite', schemaVersion: 5 })
  } finally {
    rmSync(stateDir, { recursive: true, force: true })
  }
}, 120_000)

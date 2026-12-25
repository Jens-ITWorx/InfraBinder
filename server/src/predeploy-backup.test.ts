import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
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
    expect(JSON.parse(runNode('--import', 'tsx', 'src/cli.ts', 'health'))).toMatchObject({ ready: true, driver: 'sqlite', schemaVersion: 6 })
  } finally {
    rmSync(stateDir, { recursive: true, force: true })
  }
}, 120_000)

it('keeps the newest snapshots and never touches other backups', () => {
  const stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-predeploy-'))
  const backupDirectory = join(stateDir, 'backups')
  const run = (env: Record<string, string>) => execFileSync(process.execPath, ['src/predeploy-backup.mjs'], {
    cwd: serverDirectory, encoding: 'utf8', env: { ...process.env, STATE_DIR: stateDir, RELEASE_ID: 'new', ...env },
  })
  try {
    const live = new DatabaseSync(join(stateDir, 'infrabinder.sqlite'))
    live.exec("CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL); INSERT INTO schema_migrations VALUES (6, '')")
    live.close()
    mkdirSync(backupDirectory)
    // The release id sorts before the date in a file name, so age has to come from the date.
    const older = ['predeploy-zzz-20260101T000000Z-1.sqlite', 'predeploy-aaa-20260301T000000Z-1.sqlite', 'predeploy-mmm-20260201T000000Z-1.sqlite']
    const manual = ['infrabinder-20250101-0000.sqlite', 'predeploy-notes.txt']
    for (const name of [...older, ...manual]) writeFileSync(join(backupDirectory, name), '')

    run({ PREDEPLOY_BACKUP_KEEP: '0' })
    expect(readdirSync(backupDirectory)).toHaveLength(6)
    expect(run({ PREDEPLOY_BACKUP_KEEP: '3' })).toContain('removed 2 older snapshot(s)')
    const kept = readdirSync(backupDirectory)
    expect(kept).toEqual(expect.arrayContaining([older[1], ...manual]))
    expect(kept.filter((name) => name.startsWith('predeploy-new-'))).toHaveLength(2)
    expect(kept).toHaveLength(5)
  } finally {
    rmSync(stateDir, { recursive: true, force: true })
  }
}, 60_000)

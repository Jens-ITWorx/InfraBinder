import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const serverDirectory = fileURLToPath(new URL('../../', import.meta.url))
let stateDir: string
let database: string
let backup: string

beforeEach(async () => {
  stateDir = mkdtempSync(join(tmpdir(), 'infrabinder-restore-'))
  database = join(stateDir, 'infrabinder.sqlite')
  backup = join(stateDir, 'backups', 'verified.sqlite')
  process.env.STATE_DIR = stateDir
  vi.resetModules()
  const store = await import('./store.ts')
  store.getProfile('operator@example.com', 'Name in the backup', '')
  await store.backupStore(backup)
})

afterEach(async () => {
  const store = await import('./store.ts')
  store.closeStoreForTests()
  rmSync(stateDir, { recursive: true, force: true })
  delete process.env.STATE_DIR
})

const nameIn = (path: string) => {
  const connection = new DatabaseSync(path, { readOnly: true })
  try { return (connection.prepare('SELECT name FROM profiles').get() as { name: string }).name }
  finally { connection.close() }
}
const safetyCopies = () => readdirSync(stateDir).filter((name) => name.includes('.before-restore'))

/** Leaves the files behind like a killed gateway does: recent changes only exist in the write-ahead log. */
async function crashAfterChange(name: string) {
  const store = await import('./store.ts')
  store.updateProfile('operator@example.com', { name })
  const crashed = join(stateDir, 'crashed')
  mkdirSync(crashed, { recursive: true })
  for (const suffix of ['', '-wal', '-shm']) copyFileSync(database + suffix, join(crashed, `db${suffix}`))
  store.closeStoreForTests()
  for (const suffix of ['', '-wal', '-shm']) copyFileSync(join(crashed, `db${suffix}`), database + suffix)
  rmSync(crashed, { recursive: true })
}

describe('restoring a gateway backup', () => {
  it('keeps changes that only exist in the write-ahead log in the safety copy', async () => {
    await crashAfterChange('Changed after the backup')
    const store = await import('./store.ts')
    const result = store.restoreStoreFromBackup(backup)
    expect(nameIn(database)).toBe('Name in the backup')
    expect(result.safetyCopy).toMatchObject({ kind: 'snapshot' })
    expect(nameIn(result.safetyCopy!.path)).toBe('Changed after the backup')
    expect(readdirSync(stateDir).filter((name) => name.includes('restoring'))).toEqual([])
  }, 20_000)

  it('never overwrites an earlier safety copy', async () => {
    const store = await import('./store.ts')
    vi.spyOn(Date.prototype, 'toISOString').mockReturnValue('2026-12-24T12:00:00.000Z')
    try {
      store.restoreStoreFromBackup(backup)
      store.restoreStoreFromBackup(backup)
    } finally { vi.restoreAllMocks() }
    expect(safetyCopies()).toEqual(['infrabinder.sqlite.before-restore-20261224T120000000Z', 'infrabinder.sqlite.before-restore-20261224T120000000Z-2'])
  }, 20_000)

  it('keeps the raw files of a corrupt database', async () => {
    const store = await import('./store.ts')
    store.closeStoreForTests()
    writeFileSync(database, 'this is not a database')
    writeFileSync(`${database}-wal`, 'log of a corrupt database')
    writeFileSync(`${database}-shm`, 'shared memory')
    const result = store.restoreStoreFromBackup(backup)
    expect(result.safetyCopy!.kind).toBe('raw-files')
    expect(readFileSync(result.safetyCopy!.path, 'utf8')).toBe('this is not a database')
    expect(readFileSync(`${result.safetyCopy!.path}-wal`, 'utf8')).toBe('log of a corrupt database')
    expect(nameIn(database)).toBe('Name in the backup')
  }, 20_000)

  it('refuses while a gateway still uses the database and changes nothing', async () => {
    const store = await import('./store.ts')
    store.updateProfile('operator@example.com', { name: 'Still in use' })
    store.closeStoreForTests()
    const gateway = new DatabaseSync(database)
    gateway.exec('PRAGMA journal_mode = WAL')
    gateway.prepare('SELECT * FROM profiles').all()
    try {
      expect(() => store.restoreStoreFromBackup(backup)).toThrow(/still using/)
      expect(nameIn(database)).toBe('Still in use')
      expect(safetyCopies()).toEqual([])
    } finally { gateway.close() }
  }, 20_000)

  it('leaves the current database alone when the backup is unusable', async () => {
    const store = await import('./store.ts')
    store.updateProfile('operator@example.com', { name: 'Current' })
    const broken = join(stateDir, 'broken.sqlite')
    writeFileSync(broken, 'not a backup')
    expect(() => store.restoreStoreFromBackup(broken)).toThrow()
    expect(store.getProfile('operator@example.com', '', '').name).toBe('Current')
    expect(safetyCopies()).toEqual([])
  }, 20_000)
})

describe('storage command line', () => {
  const run = (args: string[], state?: string, cwd = serverDirectory) => {
    const env: NodeJS.ProcessEnv = { ...process.env, STATE_DIR: state }
    if (!state) delete env.STATE_DIR
    const tsx = new URL('../../node_modules/tsx/dist/loader.mjs', import.meta.url).href
    const result = spawnSync(process.execPath, ['--import', tsx, join(serverDirectory, 'src/cli.ts'), ...args], { cwd, env, encoding: 'utf8' })
    return { code: result.status, stdout: result.stdout, stderr: result.stderr }
  }

  it('reports which database it restored and where the previous one is', async () => {
    await crashAfterChange('Changed after the backup')
    const result = run(['restore', backup], stateDir)
    expect(result.stderr).toBe('')
    const output = JSON.parse(result.stdout)
    expect(output).toMatchObject({ restored: true, path: backup, database, safetyCopy: { kind: 'snapshot' } })
    expect(nameIn(output.safetyCopy.path)).toBe('Changed after the backup')
  }, 60_000)

  it('refuses to restore into a location without a database unless --create is given', () => {
    const empty = join(stateDir, 'empty')
    const refused = run(['restore', backup], empty)
    expect(refused.code).toBe(1)
    expect(refused.stderr).toContain(join(empty, 'infrabinder.sqlite'))
    expect(existsSync(empty)).toBe(false)
    const created = run(['restore', backup, '--create'], empty)
    expect(JSON.parse(created.stdout)).toMatchObject({ restored: true, database: join(empty, 'infrabinder.sqlite'), safetyCopy: null })
    expect(nameIn(join(empty, 'infrabinder.sqlite'))).toBe('Name in the backup')
  }, 60_000)

  it('names the fallback location when STATE_DIR is missing and never creates a database there', () => {
    const elsewhere = join(stateDir, 'elsewhere')
    mkdirSync(elsewhere)
    const fallback = join(elsewhere, 'data', 'infrabinder.sqlite')
    for (const args of [['health'], ['backup', join(elsewhere, 'copy.sqlite')], ['restore', backup]]) {
      const result = run(args, undefined, elsewhere)
      expect(result.code).toBe(1)
      expect(result.stderr).toContain(`STATE_DIR is not set; using ${fallback}`)
      expect(result.stderr).toContain(`no gateway database at ${fallback}`)
    }
    expect(readdirSync(elsewhere)).toEqual([])
  }, 60_000)
})

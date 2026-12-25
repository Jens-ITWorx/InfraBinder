import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { DATABASE_PATH } from './data/database.ts'
import { backupStore, restoreStoreFromBackup, storageHealth, unbindEntraIdentity, verifyDatabaseFile } from './data/store.ts'

const USAGE = `Usage: node --import tsx src/cli.ts <command>
  health                      check the gateway database
  backup <destination>        write a verified snapshot
  verify <path>               check a snapshot
  restore <path> [--create]   replace the gateway database; --create allows a location without one
  entra-unbind <email>        let a recreated Microsoft account use this address again
STATE_DIR selects the gateway state directory.`

function print(value: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)
}

function requireDatabase(): void {
  if (!existsSync(DATABASE_PATH)) throw new Error(`There is no gateway database at ${DATABASE_PATH}. Set STATE_DIR to the gateway state directory.`)
}

async function main(): Promise<void> {
  const { values, positionals: [command, argument, ...rest] } = parseArgs({ allowPositionals: true, options: { create: { type: 'boolean', default: false } } })
  if (rest.length || (values.create && command !== 'restore')) throw new Error(USAGE)
  if (command !== 'verify' && !process.env.STATE_DIR?.trim()) process.stderr.write(`STATE_DIR is not set; using ${DATABASE_PATH}\n`)

  if (command === 'health') {
    requireDatabase()
    return print(storageHealth())
  }
  if (!argument) throw new Error(USAGE)
  if (command === 'backup') return print(await backupStore(argument))
  if (command === 'verify') {
    const path = resolve(argument)
    verifyDatabaseFile(path)
    return print({ valid: true, path })
  }
  if (command === 'restore') return print({ restored: true, path: resolve(argument), ...restoreStoreFromBackup(argument, { create: values.create }) })
  if (command === 'entra-unbind') {
    requireDatabase()
    return print({ email: argument, unbound: unbindEntraIdentity(argument), database: DATABASE_PATH })
  }
  throw new Error(USAGE)
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})

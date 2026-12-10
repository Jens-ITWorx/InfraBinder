import { resolve } from 'node:path'
import { backupStore, restoreStoreFromBackup, storageHealth, verifyDatabaseFile } from './data/store.ts'

const [command, pathArgument] = process.argv.slice(2)

async function main(): Promise<void> {
  if (command === 'health') {
    process.stdout.write(`${JSON.stringify(storageHealth(), null, 2)}\n`)
    return
  }
  if (!pathArgument) throw new Error(`Usage: npm run storage:${command ?? '<backup|verify|restore>'} -- <path>`)
  const path = resolve(pathArgument)
  if (command === 'backup') {
    process.stdout.write(`${JSON.stringify(await backupStore(path), null, 2)}\n`)
    return
  }
  if (command === 'verify') {
    verifyDatabaseFile(path)
    process.stdout.write(`${JSON.stringify({ valid: true, path }, null, 2)}\n`)
    return
  }
  if (command === 'restore') {
    restoreStoreFromBackup(path)
    process.stdout.write(`${JSON.stringify({ restored: true, path }, null, 2)}\n`)
    return
  }
  throw new Error(`Unknown storage command: ${command ?? '<missing>'}`)
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})

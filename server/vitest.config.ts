import { defineConfig } from 'vitest/config'

// Every test opens its own SQLite database, and each commit waits for the disk. On a busy machine
// that takes seconds, so the default limit of five fails tests that are only slow.
export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 30_000 } })

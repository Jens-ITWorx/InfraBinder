import { createApp } from './app.ts'
import { config } from './config.ts'
import { closeStore, storageHealth } from './data/store.ts'
import { createShutdown } from './shutdown.ts'

const health = storageHealth()
const app = createApp()

const server = app.listen(config.port, config.bindHost, () => {
  process.stdout.write(`${JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'info',
    event: 'gateway.started',
    version: process.env.APP_VERSION || 'unknown',
    commit: process.env.APP_COMMIT || 'unknown',
    port: config.port,
    bindHost: config.bindHost,
    production: config.isProduction,
    localAuthEnabled: config.localAdmin.enabled,
    entraConfigured: config.entra.configured,
    demoEntraEnabled: config.entra.allowDemoFallback,
    storage: { driver: health.driver, schemaVersion: health.schemaVersion },
  })}\n`)
})

// Docker and supervisord both wait 10 seconds before they kill the process.
const shutdown = createShutdown({ server, closeStore, exit: (code) => process.exit(code), graceMs: 5_000 })
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)

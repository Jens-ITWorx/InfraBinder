import { createApp } from './app.ts'
import { config } from './config.ts'
import { storageHealth } from './data/store.ts'

const health = storageHealth()
const app = createApp()

app.listen(config.port, config.bindHost, () => {
  process.stdout.write(`${JSON.stringify({
    timestamp: new Date().toISOString(),
    level: 'info',
    event: 'gateway.started',
    port: config.port,
    bindHost: config.bindHost,
    production: config.isProduction,
    localAuthEnabled: config.localAdmin.enabled,
    entraConfigured: config.entra.configured,
    demoEntraEnabled: config.entra.allowDemoFallback,
    storage: { driver: health.driver, schemaVersion: health.schemaVersion },
  })}\n`)
})

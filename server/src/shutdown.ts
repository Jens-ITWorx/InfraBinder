import type { Server } from 'node:http'

/**
 * Stops accepting connections, lets running requests finish and then closes the
 * database, so nothing important is left behind in the write-ahead log.
 */
export function createShutdown(input: { server: Server; closeStore: () => void; exit: (code: number) => void; graceMs: number }): (signal: string) => void {
  let stopping = false
  return (signal) => {
    if (stopping) return
    stopping = true
    process.stdout.write(`${JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', event: 'gateway.stopping', signal })}\n`)
    const deadline = setTimeout(() => input.server.closeAllConnections(), input.graceMs)
    input.server.close(() => {
      clearTimeout(deadline)
      input.closeStore()
      input.exit(0)
    })
  }
}

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import bcrypt from 'bcryptjs'
import request from 'supertest'
import { vi } from 'vitest'

export const ORIGIN = 'http://localhost:5173'
export const ADMIN = 'admin@example.com'
export const PASSWORD = 'InitialPassword!123'

/** Starts a fresh gateway on its own state directory. Pass STATE_DIR to reopen an existing one. */
export async function openGateway(env: Record<string, string> = {}) {
  const stateDir = env.STATE_DIR ?? mkdtempSync(join(tmpdir(), 'infrabinder-gateway-'))
  const previousEnv = { ...process.env }
  Object.assign(process.env, {
    NODE_ENV: 'test',
    CORS_ORIGIN: ORIGIN,
    LOCAL_ADMIN_EMAIL: ADMIN,
    LOCAL_ADMIN_PASSWORD_HASH: env.LOCAL_ADMIN_PASSWORD_HASH ?? bcrypt.hashSync(PASSWORD, 4),
    ENTRA_TENANT_ID: '',
    ENTRA_CLIENT_ID: '',
  }, env, { STATE_DIR: stateDir })
  vi.resetModules()
  const { createApp } = await import('../app.ts')
  const store = await import('../data/store.ts')
  const session = await import('../auth/session.ts')
  const { config } = await import('../config.ts')
  const app = createApp()

  return {
    app,
    store,
    config,
    stateDir,
    databasePath: join(stateDir, 'infrabinder.sqlite'),
    login: (password = PASSWORD, address?: string) => {
      const call = request(app).post('/api/auth/login').set('Origin', ORIGIN)
      return (address ? call.set('X-Forwarded-For', address) : call).send({ email: ADMIN, password })
    },
    /** A signed-in client for any account, created at the verified session boundary. */
    signedIn: async (email: string, provider: 'local' | 'entra' | 'entra-demo' = 'local') => {
      const token = await session.signSession(session.buildIdentity({ sub: `${provider}:${email}`, email, name: email, provider }))
      return request.agent(app).set('Cookie', `${config.session.cookieName}=${token}`).set('Origin', ORIGIN)
    },
    /** Runs SQL on a separate connection, like another process would. */
    sql: (statement: string) => {
      const connection = new DatabaseSync(join(stateDir, 'infrabinder.sqlite'))
      try { connection.exec(statement) }
      finally { connection.close() }
    },
    close: ({ keepState = false } = {}) => {
      store.closeStoreForTests()
      for (const key of Object.keys(process.env)) if (!(key in previousEnv)) delete process.env[key]
      Object.assign(process.env, previousEnv)
      if (!keepState) rmSync(stateDir, { recursive: true, force: true })
    },
  }
}

export type Gateway = Awaited<ReturnType<typeof openGateway>>

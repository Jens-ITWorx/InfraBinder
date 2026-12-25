import bcrypt from 'bcryptjs'
import { afterEach, describe, expect, it } from 'vitest'
import { ADMIN, openGateway, PASSWORD, type Gateway } from './testing/gateway.ts'

let gateway: Gateway
const UI_PASSWORD = 'Chosen-in-the-interface-1'
const RESET_PASSWORD = 'Reset-by-the-operator-1'
const originalHash = bcrypt.hashSync(PASSWORD, 4)
const resetHash = bcrypt.hashSync(RESET_PASSWORD, 4)

afterEach(() => gateway.close())

async function restart(env: Record<string, string>) {
  gateway.close({ keepState: true })
  gateway = await openGateway({ STATE_DIR: gateway.stateDir, ...env })
}

async function changePasswordInInterface() {
  const owner = await gateway.signedIn(ADMIN)
  await owner.post('/api/profile/password').send({ currentPassword: PASSWORD, newPassword: UI_PASSWORD }).expect(200)
}

describe('LOCAL_ADMIN_PASSWORD_HASH after a password change in the interface', () => {
  it('lets a new hash replace the interface password and revokes every session', async () => {
    gateway = await openGateway({ LOCAL_ADMIN_PASSWORD_HASH: originalHash })
    await changePasswordInInterface()
    const { config } = gateway
    const cookie = (await gateway.login(UI_PASSWORD).expect(200)).headers['set-cookie'][0].split(';')[0]
    expect(cookie).toContain(config.session.cookieName)

    await restart({ LOCAL_ADMIN_PASSWORD_HASH: resetHash })
    const { db } = await import('./data/database.ts')
    expect(db().prepare('SELECT COUNT(*) AS count FROM known_login_addresses').get()).toEqual({ count: 0 })
    await gateway.login(UI_PASSWORD).expect(401)
    await gateway.login(RESET_PASSWORD).expect(200)
    const { default: request } = await import('supertest')
    expect((await request(gateway.app).get('/api/auth/session').set('Cookie', cookie)).body.authenticated).toBe(false)
    expect(gateway.store.listSecurityEvents(ADMIN).map((event) => event.eventType)).toContain('password.environment_reset')

    await restart({ LOCAL_ADMIN_PASSWORD_HASH: resetHash })
    await gateway.login(RESET_PASSWORD).expect(200)
    expect(gateway.store.listSecurityEvents(ADMIN).filter((event) => event.eventType === 'password.environment_reset')).toHaveLength(1)
  }, 60_000)

  it('keeps the interface password while the hash stays the same or is removed', async () => {
    gateway = await openGateway({ LOCAL_ADMIN_PASSWORD_HASH: originalHash })
    await changePasswordInInterface()
    await restart({ LOCAL_ADMIN_PASSWORD_HASH: originalHash })
    await gateway.login(UI_PASSWORD).expect(200)
    await restart({ LOCAL_ADMIN_PASSWORD_HASH: ' ' })
    await gateway.login(UI_PASSWORD).expect(200)
  }, 60_000)

  it('keeps the interface password of a database without a baseline and records one', async () => {
    gateway = await openGateway({ LOCAL_ADMIN_PASSWORD_HASH: originalHash })
    await changePasswordInInterface()
    gateway.store.closeStoreForTests()
    gateway.sql('DROP TABLE gateway_settings; DELETE FROM schema_migrations WHERE version=6')

    await restart({ LOCAL_ADMIN_PASSWORD_HASH: resetHash })
    await gateway.login(UI_PASSWORD).expect(200)
    await restart({ LOCAL_ADMIN_PASSWORD_HASH: originalHash })
    await gateway.login(PASSWORD).expect(200)
  }, 60_000)
})

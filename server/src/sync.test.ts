import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ADMIN, openGateway, type Gateway } from './testing/gateway.ts'

type Client = Awaited<ReturnType<Gateway['signedIn']>>
let gateway: Gateway
let alice: Client
let bob: Client

const ALICE = 'alice@example.com'
const BOB = 'bob@example.com'
const upload = (encryptedPayload: string, baseVersion = 0) => ({ name: 'ACME', encryptedPayload, checksum: createHash('sha256').update(encryptedPayload).digest('hex'), baseVersion })
const ACME = '/api/sync/workspaces/ws-acme'

async function start(env: Record<string, string> = {}) {
  gateway = await openGateway({ SYNC_WRITES_PER_MINUTE: '1000', ...env })
  alice = await gateway.signedIn(ALICE)
  bob = await gateway.signedIn(BOB)
}

beforeEach(() => start(), 60_000)
afterEach(() => gateway.close())

const create = async (client: Client, payload: string, path = ACME) => (await client.put(path).send(upload(payload)).expect(201)).body.workspace as { organizationId: string; version: number }
const invite = (client: Client, organizationId: string, email: string, role: string) => client.put(`/api/sync/organizations/${organizationId}/members/${encodeURIComponent(email)}`).send({ role })
const remove = (client: Client, organizationId: string, email: string) => client.delete(`/api/sync/organizations/${organizationId}/members/${encodeURIComponent(email)}`)

describe('workspace ids per organization', () => {
  it('gives two accounts their own copy under the same id', async () => {
    await create(alice, 'cipher-alice')
    await create(bob, 'cipher-bob')
    expect((await alice.get(ACME).expect(200)).body.workspace).toMatchObject({ id: 'ws-acme', version: 1, role: 'owner', own: true, encryptedPayload: 'cipher-alice' })
    expect((await bob.get(ACME).expect(200)).body.workspace.encryptedPayload).toBe('cipher-bob')
    await alice.put(ACME).send(upload('cipher-alice-2', 1)).expect(200)
    expect((await bob.get(ACME)).body.workspace.version).toBe(1)
    expect((await bob.get(`${ACME}/events`).expect(200)).body.events).toHaveLength(1)
  })

  it('shares one copy with the members of its organization', async () => {
    const { organizationId } = await create(alice, 'cipher-v1')
    await invite(alice, organizationId, BOB, 'editor').expect(200)
    expect((await bob.get(ACME).expect(200)).body.workspace).toMatchObject({ organizationId, role: 'editor', own: false, encryptedPayload: 'cipher-v1' })
    await bob.put(ACME).send(upload('stale')).expect(409)
    await bob.put(ACME).send(upload('cipher-v2', 1)).expect(200)
    expect((await alice.get(ACME)).body.workspace).toMatchObject({ version: 2, updatedBy: BOB, encryptedPayload: 'cipher-v2' })
  })

  it('never lets an invitation replace the copy an account already uses', async () => {
    await create(bob, 'cipher-bob')
    const shared = await create(alice, 'cipher-alice')
    await invite(alice, shared.organizationId, BOB, 'owner').expect(200)
    expect((await bob.get(ACME)).body.workspace.encryptedPayload).toBe('cipher-bob')
    expect((await bob.put(ACME).send(upload('cipher-bob-2', 1)).expect(200)).body.workspace.own).toBe(true)

    const list = (await bob.get('/api/sync/workspaces').expect(200)).body.workspaces
    expect(list.map((item: { id: string; own: boolean }) => [item.id, item.own])).toEqual([['ws-acme', true], ['ws-acme', false]])
    const other = await bob.get(`${ACME}?organizationId=${shared.organizationId}`).expect(200)
    expect(other.body.workspace.encryptedPayload).toBe('cipher-alice')
  })

  it('creates an own copy next to a shared one on request, with a version no browser accepted yet', async () => {
    const shared = await create(alice, 'cipher-v1')
    await alice.put(ACME).send(upload('cipher-v2', 1)).expect(200)
    await invite(alice, shared.organizationId, BOB, 'viewer').expect(200)
    await bob.put(ACME).send(upload('cipher-bob')).expect(403)
    const own = (await bob.put(`${ACME}?organizationId=own`).send(upload('cipher-bob')).expect(201)).body.workspace
    expect(own).toMatchObject({ own: true, version: 3 })
    expect((await alice.get(ACME)).body.workspace.encryptedPayload).toBe('cipher-v2')
  })

  it('does not reveal copies of other organizations', async () => {
    const { organizationId } = await create(alice, 'cipher-alice')
    await bob.get(ACME).expect(404)
    await bob.get(`${ACME}?organizationId=${organizationId}`).expect(404)
    await bob.put(`${ACME}?organizationId=${organizationId}`).send(upload('intruder')).expect(404)
    await bob.delete(`${ACME}?organizationId=${organizationId}`).expect(404)
    await bob.get(`/api/sync/organizations/${organizationId}/members`).expect(404)
  })
})

describe('deleting a synchronized workspace', () => {
  it('is limited to owners and removes the copy, its history and its organization', async () => {
    const { organizationId } = await create(alice, 'cipher-v1')
    await invite(alice, organizationId, BOB, 'administrator').expect(200)
    expect((await bob.delete(ACME).expect(403)).body.code).toBe('FORBIDDEN')
    expect((await alice.delete(ACME).expect(200)).body).toEqual({ status: 'deleted' })
    await alice.get(ACME).expect(404)
    await bob.get(ACME).expect(404)
    await alice.get(`/api/sync/organizations/${organizationId}/members`).expect(404)
    await alice.delete(ACME).expect(404)
    const { db } = await import('./data/database.ts')
    for (const table of ['organizations', 'organization_memberships', 'synced_workspaces', 'workspace_sync_events']) {
      expect(db().prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()).toEqual({ count: 0 })
    }
    expect(gateway.store.listSecurityEvents(ALICE).map((event) => event.eventType)).toContain('workspace_sync.deleted')
  })

  it('does not let a browser with an old version overwrite a copy that was created again', async () => {
    await create(alice, 'cipher-v1')
    await alice.delete(ACME).expect(200)
    expect((await alice.put(ACME).send(upload('from an old browser', 1)).expect(404)).body.code).toBe('NOT_FOUND')
    expect((await create(alice, 'cipher-new')).version).toBe(2)
    await alice.put(ACME).send(upload('from an old browser', 1)).expect(409)
  })

  it('still requires Homelab entitlement for the protected workspace', async () => {
    await alice.delete('/api/sync/workspaces/ws-homelab').expect(403)
  })
})

describe('organization members', () => {
  it('can be removed by owners and administrators, except the last owner', async () => {
    const { organizationId } = await create(alice, 'cipher-v1')
    await invite(alice, organizationId, BOB, 'administrator').expect(200)
    await invite(bob, organizationId, 'viewer@example.com', 'viewer').expect(200)
    const viewer = await gateway.signedIn('viewer@example.com')
    await remove(viewer, organizationId, BOB).expect(403)
    await remove(bob, organizationId, ALICE).expect(403)
    expect((await remove(bob, organizationId, 'viewer@example.com').expect(200)).body).toEqual({ status: 'removed' })
    await viewer.get(ACME).expect(404)
    expect((await remove(bob, organizationId, 'viewer@example.com').expect(404)).body.code).toBe('MEMBER_NOT_FOUND')
    expect((await remove(alice, organizationId, ALICE).expect(409)).body.code).toBe('LAST_OWNER_REQUIRED')
    await remove(viewer, organizationId, ALICE).expect(403)
  })

  it('can leave a workspace they no longer want', async () => {
    const { organizationId } = await create(alice, 'cipher-v1')
    await invite(alice, organizationId, BOB, 'viewer').expect(200)
    await remove(bob, organizationId, BOB).expect(200)
    await bob.get(ACME).expect(404)
    expect((await create(bob, 'cipher-bob')).version).toBe(2)
  })

  it('need a valid email address, and the owner is found by an alias', async () => {
    gateway.close()
    await start({ OWNER_EMAIL_ALIASES: `${ADMIN},alias@example.com` })
    const { organizationId } = await create(alice, 'cipher-v1')
    for (const invalid of ['not-an-email', 'two words@example.com', '@example.com', `${'x'.repeat(250)}@example.com`]) {
      expect((await invite(alice, organizationId, invalid, 'viewer').expect(400)).body.code).toBe('INVALID_EMAIL')
    }
    await invite(alice, organizationId, ' Alias@Example.com ', 'viewer').expect(200)
    await (await gateway.signedIn(ADMIN)).get(ACME).expect(200)
    await remove(alice, organizationId, 'alias@example.com').expect(200)
  }, 60_000)
})

describe('synchronization limits', () => {
  it('rejects a payload that does not match its checksum', async () => {
    const response = await alice.put(ACME).send({ ...upload('cipher'), checksum: 'f'.repeat(64) }).expect(400)
    expect(response.body.code).toBe('CHECKSUM_MISMATCH')
    await alice.get(ACME).expect(404)
  })

  it('accepts the checksum the browser sends for non-ASCII payloads', async () => {
    const encryptedPayload = '{"note":"é € 🔒"}'
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(encryptedPayload))
    const checksum = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    await alice.put(ACME).send({ name: 'ACME', encryptedPayload, checksum, baseVersion: 0 }).expect(201)
  })

  it('limits workspaces and bytes per account and reports the usage', async () => {
    gateway.close()
    await start({ SYNC_MAX_WORKSPACES_PER_ACCOUNT: '2', SYNC_MAX_BYTES_PER_ACCOUNT: '20' })
    const { organizationId } = await create(alice, 'x'.repeat(10))
    const tooLarge = await alice.put('/api/sync/workspaces/ws-two').send(upload('x'.repeat(11))).expect(403)
    expect(tooLarge.body).toMatchObject({ code: 'STORAGE_QUOTA_EXCEEDED', limit: 20 })
    await create(alice, 'x'.repeat(10), '/api/sync/workspaces/ws-two')
    const tooMany = await alice.put('/api/sync/workspaces/ws-three').send(upload('x')).expect(403)
    expect(tooMany.body).toMatchObject({ code: 'WORKSPACE_QUOTA_EXCEEDED', limit: 2 })
    expect((await alice.get('/api/sync/workspaces')).body.quota).toEqual({ workspaces: 2, bytes: 20, maxWorkspaces: 2, maxBytes: 20 })

    // Members use the storage of the account that created the copy, not their own.
    await invite(alice, organizationId, BOB, 'editor').expect(200)
    expect((await bob.put(ACME).send(upload('x'.repeat(11), 1)).expect(403)).body.code).toBe('STORAGE_QUOTA_EXCEEDED')
    await bob.put(ACME).send(upload('x'.repeat(5), 1)).expect(200)
    expect((await bob.get('/api/sync/workspaces')).body.quota).toMatchObject({ workspaces: 0, bytes: 0 })
    await alice.delete(ACME).expect(200)
    expect((await alice.get('/api/sync/workspaces')).body.quota).toMatchObject({ workspaces: 1, bytes: 10 })
  }, 60_000)

  it('limits how often one account can write', async () => {
    gateway.close()
    await start({ SYNC_WRITES_PER_MINUTE: '3' })
    for (let version = 0; version < 3; version += 1) expect((await alice.put(ACME).send(upload(`cipher-${version}`, version))).status).toBeLessThan(300)
    const blocked = await alice.put(ACME).send(upload('cipher-3', 3)).expect(429)
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)
    await alice.get(ACME).expect(200)
    await create(bob, 'cipher-bob')
  }, 60_000)
})

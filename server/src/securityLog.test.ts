import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ADMIN, openGateway, type Gateway } from './testing/gateway.ts'

let gateway: Gateway

beforeEach(async () => { gateway = await openGateway() })
afterEach(() => gateway.close())

/** Fills the log in one statement; a row per request would take minutes. */
function fill(eventType: string, count: number, minutes: '-60' | '+5') {
  gateway.sql(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${count})
    INSERT INTO security_events(id,occurred_at,event_type) SELECT '${eventType}-' || i, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '${minutes} minutes', '+' || (i / 1000.0) || ' seconds'), '${eventType}' FROM n`)
}

function count(eventType: string) {
  const connection = new DatabaseSync(gateway.databasePath, { readOnly: true })
  try { return (connection.prepare('SELECT COUNT(*) AS total FROM security_events WHERE event_type=?').get(eventType) as { total: number }).total }
  finally { connection.close() }
}

describe('security log', () => {
  it('keeps what happened to an account when outsiders fill the log', () => {
    gateway.store.recordSecurityEvent('password.changed', ADMIN)
    gateway.store.recordSecurityEvent('login.failed', ADMIN)
    fill('request.origin_rejected', 12_000, '+5')
    gateway.store.recordSecurityEvent('request.origin_rejected')

    expect(gateway.store.listSecurityEvents(ADMIN).map((event) => event.eventType).sort()).toEqual(['login.failed', 'password.changed'])
    expect(count('request.origin_rejected')).toBe(2_000)
  })

  it('limits the events of accounts as well', () => {
    fill('session.logged_out', 10_500, '-60')
    gateway.store.recordSecurityEvent('password.changed', ADMIN)
    expect(count('session.logged_out')).toBe(9_999)
    expect(count('password.changed')).toBe(1)
  })
})

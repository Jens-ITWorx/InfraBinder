import { describe, expect, it } from 'vitest'
import { newRecordId } from './recordIds'

describe('record ids', () => {
  it('stay unique for records made in the same millisecond', () => {
    const ids = Array.from({ length: 500 }, () => newRecordId('cap', 'ws-acme'))

    expect(new Set(ids).size).toBe(500)
    expect(ids[0]).toMatch(/^cap-ws-acme-[a-z0-9]+$/)
  })
})

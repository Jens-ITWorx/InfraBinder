import { describe, expect, it } from 'vitest'
import type { LocalFirstData } from '../types/dataContracts'
import { createDemoSeedData } from './demoSeed'
import { mergeLocalChanges } from './storeMerge'

const base = createDemoSeedData()
const clone = (data: LocalFirstData) => structuredClone(data)
const note = (id: string) => ({ ...base.captureNotes[0], id, rawText: id })

describe('three-way store merge', () => {
  it('returns the other copy untouched when one side did not change', () => {
    const theirs = { ...base, captureNotes: [note('theirs'), ...base.captureNotes] }
    expect(mergeLocalChanges(base, base, theirs)).toBe(theirs)
    expect(mergeLocalChanges(base, theirs, base)).toBe(theirs)
  })

  it('keeps additions from both copies', () => {
    const mine = { ...base, captureNotes: [note('mine'), ...base.captureNotes] }
    const theirs = clone(base)
    theirs.captureNotes.unshift(note('theirs'))
    const ids = mergeLocalChanges(base, mine, theirs).captureNotes.map((item) => item.id)
    expect(ids).toEqual(expect.arrayContaining(['mine', 'theirs', ...base.captureNotes.map((item) => item.id)]))
    expect(ids).toHaveLength(base.captureNotes.length + 2)
  })

  it('keeps edits to different fields of the same record', () => {
    const mine = clone(base)
    const theirs = clone(base)
    mine.assets[0].notes = 'mine'
    theirs.assets[0].serialNumber = 'theirs'
    const merged = mergeLocalChanges(base, mine, theirs).assets[0]
    expect(merged).toMatchObject({ notes: 'mine', serialNumber: 'theirs' })
  })

  it('lets the local copy win when both changed the same field', () => {
    const mine = clone(base)
    const theirs = clone(base)
    mine.assets[0].notes = 'mine'
    theirs.assets[0].notes = 'theirs'
    expect(mergeLocalChanges(base, mine, theirs).assets[0].notes).toBe('mine')
  })

  it('applies deletes from either side to unchanged records', () => {
    const [first, second] = base.assets
    const mine = { ...base, assets: base.assets.filter((item) => item.id !== first.id) }
    const theirs = clone(base)
    theirs.assets = theirs.assets.filter((item) => item.id !== second.id)
    const ids = mergeLocalChanges(base, mine, theirs).assets.map((item) => item.id)
    expect(ids).not.toContain(first.id)
    expect(ids).not.toContain(second.id)
    expect(ids).toHaveLength(base.assets.length - 2)
  })

  it('prefers an edit over a delete so no written text disappears', () => {
    const id = base.assets[0].id
    const edited = clone(base)
    edited.assets[0].notes = 'edited elsewhere'
    const deleted = { ...base, assets: base.assets.filter((item) => item.id !== id) }
    expect(mergeLocalChanges(base, deleted, edited).assets.find((item) => item.id === id)?.notes).toBe('edited elsewhere')
    expect(mergeLocalChanges(base, edited, deleted).assets.find((item) => item.id === id)?.notes).toBe('edited elsewhere')
  })

  it('merges linked ids as sets instead of overwriting the other list', () => {
    const start = clone(base)
    start.assets[0].serviceIds = ['a', 'b']
    const mine = clone(start)
    const theirs = clone(start)
    mine.assets[0].serviceIds = ['a', 'b', 'mine']
    theirs.assets[0].serviceIds = ['b', 'theirs']
    expect(mergeLocalChanges(start, mine, theirs).assets[0].serviceIds.sort()).toEqual(['b', 'mine', 'theirs'])
  })

  it('does not collapse records that share an id', () => {
    const twin = clone(base)
    twin.assets.push({ ...twin.assets[0], name: 'Second record with the same id' })
    const mine = { ...twin, captureNotes: [note('mine'), ...twin.captureNotes] }
    const theirs = clone(twin)
    theirs.assets[1].notes = 'theirs'
    expect(mergeLocalChanges(twin, mine, theirs).assets).toHaveLength(twin.assets.length)
  })
})

import { describe, expect, it } from 'vitest'
import { savedViewExtras } from './searchControlTypes'

describe('saved view filters', () => {
  it('keeps what the filter controls cannot show', () => {
    expect(savedViewExtras({ objectTypes: ['License', 'Contract'], renewalStates: ['overdue'], tagIds: ['one'] })).toEqual({ objectTypes: ['License', 'Contract'], renewalStates: ['overdue'] })
    expect(savedViewExtras({ query: 'printer', objectTypes: ['Asset'] })).toEqual({})
  })
})

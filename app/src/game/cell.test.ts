import { describe, expect, it } from 'vitest'

import { CELL_STATES, createCell, toggleCat, toggleMark } from './cell'

describe('createCell', (): void => {
  it('creates an unmarked cell', (): void => {
    expect(createCell()).toEqual({ state: 'unmarked' })
  })

  it('defines the three cell states', (): void => {
    expect(CELL_STATES).toEqual(['unmarked', 'occupied', 'excluded'])
  })
})

describe('toggleMark', (): void => {
  it('toggles between unmarked and excluded only', (): void => {
    expect(toggleMark('unmarked')).toBe('excluded')
    expect(toggleMark('excluded')).toBe('unmarked')
    expect(toggleMark('occupied')).toBe('occupied')
  })
})

describe('toggleCat', (): void => {
  it('places a cat on clear or excluded cells and clears occupied cells', (): void => {
    expect(toggleCat('unmarked')).toBe('occupied')
    expect(toggleCat('excluded')).toBe('occupied')
    expect(toggleCat('occupied')).toBe('unmarked')
  })
})

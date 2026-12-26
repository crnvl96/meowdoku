import { describe, expect, it } from 'vitest'

import { CELL_STATES, createCell, nextCellState } from './cell'

describe('createCell', (): void => {
  it('creates an unmarked cell', (): void => {
    expect(createCell()).toEqual({ state: 'unmarked' })
  })

  it('defines the three cell states', (): void => {
    expect(CELL_STATES).toEqual(['unmarked', 'occupied', 'excluded'])
  })
})

describe('nextCellState', (): void => {
  it('cycles unmarked -> excluded -> occupied -> unmarked', (): void => {
    expect(nextCellState('unmarked')).toBe('excluded')
    expect(nextCellState('excluded')).toBe('occupied')
    expect(nextCellState('occupied')).toBe('unmarked')
  })
})

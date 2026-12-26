import { describe, expect, it } from 'vitest'

import {
  CELL_EVENTS,
  CELL_STATES,
  CELL_TRANSITIONS,
  INITIAL_CELL_STATE,
  MARK_MODES,
  clearCell,
  createCell,
  markCell,
  toggleCat,
  toggleMark,
  transitionCell,
} from './cell'

describe('createCell', (): void => {
  it('creates an unmarked cell', (): void => {
    expect(createCell()).toEqual({ state: 'unmarked' })
  })

  it('defines the three cell states', (): void => {
    expect(CELL_STATES).toEqual(['unmarked', 'occupied', 'excluded'])
  })

  it('defines the two slide mark modes', (): void => {
    expect(MARK_MODES).toEqual(['mark', 'clear'])
  })
})

describe('cell state machine', (): void => {
  it('starts in the explicit initial state', (): void => {
    expect(INITIAL_CELL_STATE).toBe('unmarked')
    expect(createCell().state).toBe(INITIAL_CELL_STATE)
  })

  it('defines a valid transition for every state and event pair', (): void => {
    expect(CELL_EVENTS).toEqual(['toggleMark', 'toggleCat', 'mark', 'clear'])
    for (const state of CELL_STATES) {
      for (const event of CELL_EVENTS) {
        expect(CELL_TRANSITIONS[state][event]).toBe(transitionCell(state, event))
        expect(CELL_STATES).toContain(transitionCell(state, event))
      }
    }
  })

  it.each([
    ['unmarked', 'toggleMark', 'excluded'],
    ['excluded', 'toggleMark', 'unmarked'],
    ['occupied', 'toggleMark', 'occupied'],
    ['unmarked', 'toggleCat', 'occupied'],
    ['excluded', 'toggleCat', 'occupied'],
    ['occupied', 'toggleCat', 'unmarked'],
    ['unmarked', 'mark', 'excluded'],
    ['excluded', 'mark', 'excluded'],
    ['occupied', 'mark', 'occupied'],
    ['unmarked', 'clear', 'unmarked'],
    ['excluded', 'clear', 'unmarked'],
    ['occupied', 'clear', 'occupied'],
  ] as const)('transitions %s on %s to %s', (state, event, expected): void => {
    expect(transitionCell(state, event)).toBe(expected)
  })
})

describe('toggleMark', (): void => {
  it('toggles between unmarked and excluded only', (): void => {
    expect(toggleMark('unmarked')).toBe('excluded')
    expect(toggleMark('excluded')).toBe('unmarked')
    expect(toggleMark('occupied')).toBe('occupied')
  })
})

describe('markCell', (): void => {
  it('marks only unmarked cells and leaves X and cats untouched', (): void => {
    expect(markCell('unmarked')).toBe('excluded')
    expect(markCell('excluded')).toBe('excluded')
    expect(markCell('occupied')).toBe('occupied')
  })
})

describe('clearCell', (): void => {
  it('clears only excluded cells and leaves clear cells and cats untouched', (): void => {
    expect(clearCell('unmarked')).toBe('unmarked')
    expect(clearCell('excluded')).toBe('unmarked')
    expect(clearCell('occupied')).toBe('occupied')
  })
})

describe('toggleCat', (): void => {
  it('places a cat on clear or excluded cells and clears occupied cells', (): void => {
    expect(toggleCat('unmarked')).toBe('occupied')
    expect(toggleCat('excluded')).toBe('occupied')
    expect(toggleCat('occupied')).toBe('unmarked')
  })
})

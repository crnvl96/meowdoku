export const CELL_STATES = ['unmarked', 'occupied', 'excluded'] as const

export type CellState = (typeof CELL_STATES)[number]

export const CELL_EVENTS = ['toggleMark', 'toggleCat'] as const

export type CellEvent = (typeof CELL_EVENTS)[number]

export type Cell = {
  readonly state: CellState
}

export const INITIAL_CELL_STATE: CellState = 'unmarked'

export type CellTransitionTable = {
  readonly [State in CellState]: {
    readonly [Event in CellEvent]: CellState
  }
}

export const CELL_TRANSITIONS: CellTransitionTable = {
  excluded: {
    toggleCat: 'occupied',
    toggleMark: 'unmarked',
  },
  occupied: {
    toggleCat: 'unmarked',
    toggleMark: 'occupied',
  },
  unmarked: {
    toggleCat: 'occupied',
    toggleMark: 'excluded',
  },
}

export function createCell(): Cell {
  return { state: INITIAL_CELL_STATE }
}

export function transitionCell(state: CellState, event: CellEvent): CellState {
  return CELL_TRANSITIONS[state][event]
}

export function toggleMark(state: CellState): CellState {
  return transitionCell(state, 'toggleMark')
}

export function toggleCat(state: CellState): CellState {
  return transitionCell(state, 'toggleCat')
}

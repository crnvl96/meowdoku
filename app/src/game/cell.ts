export const CELL_STATES = ['unmarked', 'occupied', 'excluded'] as const

export type CellState = (typeof CELL_STATES)[number]

export type Cell = {
  readonly state: CellState
}

const nextState: Record<CellState, CellState> = {
  excluded: 'occupied',
  occupied: 'unmarked',
  unmarked: 'excluded',
}

export function createCell(): Cell {
  return { state: 'unmarked' }
}

export function nextCellState(state: CellState): CellState {
  return nextState[state]
}

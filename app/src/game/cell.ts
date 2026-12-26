export const CELL_STATES = ['unmarked', 'occupied', 'excluded'] as const

export type CellState = (typeof CELL_STATES)[number]

export type Cell = {
  readonly state: CellState
}

const markState: Record<CellState, CellState> = {
  excluded: 'unmarked',
  occupied: 'occupied',
  unmarked: 'excluded',
}

const catState: Record<CellState, CellState> = {
  excluded: 'occupied',
  occupied: 'unmarked',
  unmarked: 'occupied',
}

export function createCell(): Cell {
  return { state: 'unmarked' }
}

export function toggleMark(state: CellState): CellState {
  return markState[state]
}

export function toggleCat(state: CellState): CellState {
  return catState[state]
}

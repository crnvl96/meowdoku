import type { Cell, CellState } from './cell'
import { CELL_STATES } from './cell'

export type BoardPosition = {
  readonly row: number
  readonly col: number
}

export type BoardSnapshot = {
  readonly size: number
  readonly cells: ReadonlyArray<Cell>
}

type RawBoard = {
  readonly cells?: unknown
  readonly size?: unknown
}

type RawCell = {
  readonly state?: unknown
}

const CELL_STATE_VALUES: ReadonlyArray<string> = CELL_STATES

export const MIN_BOARD_SIZE = 4
export const MAX_BOARD_SIZE = 9

function isRawBoard(value: unknown): value is RawBoard {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRawCell(value: unknown): value is RawCell {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCellState(value: unknown): value is CellState {
  return typeof value === 'string' && CELL_STATE_VALUES.includes(value)
}

export function isValidBoardSize(size: unknown): size is number {
  return (
    typeof size === 'number' &&
    Number.isInteger(size) &&
    size >= MIN_BOARD_SIZE &&
    size <= MAX_BOARD_SIZE
  )
}

export function cellPosition(index: number, size: number): BoardPosition {
  return {
    col: index % size,
    row: Math.floor(index / size),
  }
}

export function parseBoardSnapshot(value: unknown): BoardSnapshot {
  if (!isRawBoard(value)) {
    throw new Error('Invalid board snapshot')
  }
  const { cells, size } = value
  if (!isValidBoardSize(size)) {
    throw new Error('Invalid board size')
  }
  if (!Array.isArray(cells) || cells.length !== size * size) {
    throw new Error('Invalid board cells')
  }

  const parsedCells: Array<Cell> = []
  for (const cell of cells) {
    if (!isRawCell(cell) || !isCellState(cell.state)) {
      throw new Error('Invalid cell state')
    }
    parsedCells.push({ state: cell.state })
  }
  return {
    cells: parsedCells,
    size,
  }
}

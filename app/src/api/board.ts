import type { CellState } from '../game/cell'
import { CELL_STATES } from '../game/cell'

export type BoardCell = {
  readonly state: CellState
}

export type Board = {
  readonly size: number
  readonly cells: ReadonlyArray<BoardCell>
  readonly solved: boolean
}

export type BoardSnapshot = {
  readonly size: number
  readonly cells: ReadonlyArray<BoardCell>
}

const CELL_STATE_VALUES: ReadonlyArray<string> = CELL_STATES

type RawBoard = {
  readonly cells?: unknown
  readonly size?: unknown
  readonly solved?: unknown
}

type RawCell = {
  readonly state?: unknown
}

function isRawBoard(value: unknown): value is RawBoard {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRawCell(value: unknown): value is RawCell {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCellState(value: unknown): value is CellState {
  return typeof value === 'string' && CELL_STATE_VALUES.includes(value)
}

function parseBoard(value: unknown): Board {
  if (!isRawBoard(value)) {
    throw new Error('Invalid board response')
  }
  const { cells, size, solved } = value
  if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) {
    throw new Error('Invalid board size')
  }
  if (!Array.isArray(cells) || cells.length !== size * size) {
    throw new Error('Invalid board cells')
  }
  if (typeof solved !== 'boolean') {
    throw new Error('Invalid board solved flag')
  }

  const parsedCells: Array<BoardCell> = []
  for (const cell of cells) {
    if (!isRawCell(cell) || !isCellState(cell.state)) {
      throw new Error('Invalid cell state')
    }
    parsedCells.push({ state: cell.state })
  }
  return {
    cells: parsedCells,
    size,
    solved,
  }
}

async function readBoardResponse(response: Response): Promise<Board> {
  if (!response.ok) {
    throw new Error(`Board request failed with status ${String(response.status)}`)
  }
  const payload: unknown = await response.json()
  return parseBoard(payload)
}

export async function loadBoard(): Promise<Board> {
  const response = await fetch('/api/board', {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    method: 'GET',
  })
  return readBoardResponse(response)
}

export async function saveBoard(snapshot: BoardSnapshot): Promise<Board> {
  const response = await fetch('/api/board', {
    body: JSON.stringify(snapshot),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    method: 'PUT',
  })
  return readBoardResponse(response)
}

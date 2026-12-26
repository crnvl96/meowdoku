import type { BoardSnapshot } from '../../game/board'
import { parseBoardSnapshot } from '../../game/board'

export type StoredBoard = {
  readonly board: BoardSnapshot
  readonly pending: boolean
}

export const BOARD_STORAGE_KEY = 'meowdoku.board.v1'

type RawStoredBoard = {
  readonly cells?: unknown
  readonly pending?: unknown
  readonly size?: unknown
}

function isRawStoredBoard(value: unknown): value is RawStoredBoard {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseStoredBoard(value: unknown): StoredBoard | null {
  if (!isRawStoredBoard(value) || typeof value.pending !== 'boolean') {
    return null
  }
  const { pending } = value
  try {
    return {
      board: parseBoardSnapshot({ cells: value.cells, size: value.size }),
      pending,
    }
  } catch {
    return null
  }
}

export function readStoredBoard(): StoredBoard | null {
  try {
    const raw = window.localStorage.getItem(BOARD_STORAGE_KEY)
    if (raw === null) {
      return null
    }
    const parsed: unknown = JSON.parse(raw)
    return parseStoredBoard(parsed)
  } catch {
    return null
  }
}

export function storeBoard(board: BoardSnapshot, pending: boolean): void {
  try {
    window.localStorage.setItem(
      BOARD_STORAGE_KEY,
      JSON.stringify({ cells: board.cells, pending, size: board.size }),
    )
  } catch {
    // Storage can be unavailable or full; keep playing with in-memory state.
  }
}

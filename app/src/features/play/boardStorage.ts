import type { BoardSnapshot } from '../../api/board'
import { parseBoardSnapshot } from '../../api/board'

export type StoredBoard = {
  readonly board: BoardSnapshot
  readonly pending: boolean
}

const STORAGE_KEY = 'meowdoku.board.v1'

function parseStoredBoard(value: unknown): StoredBoard | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null
  }
  const { pending } = value as { readonly pending?: unknown }
  if (typeof pending !== 'boolean') {
    return null
  }
  try {
    return { board: parseBoardSnapshot(value), pending }
  } catch {
    return null
  }
}

export function readStoredBoard(): StoredBoard | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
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
      STORAGE_KEY,
      JSON.stringify({ cells: board.cells, pending, size: board.size }),
    )
  } catch {
    // Storage can be unavailable or full; keep playing with in-memory state.
  }
}

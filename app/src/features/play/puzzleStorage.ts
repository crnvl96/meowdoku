import type { Puzzle } from '../../game/puzzle'
import { parsePuzzle } from '../../game/puzzle'

export const PUZZLE_STORAGE_KEY = 'meowdoku.puzzle.v1'

export function readStoredPuzzle(): Puzzle | null {
  try {
    const raw = window.localStorage.getItem(PUZZLE_STORAGE_KEY)
    if (raw === null) {
      return null
    }
    const parsed: unknown = JSON.parse(raw)
    return parsePuzzle(parsed)
  } catch {
    return null
  }
}

export function storePuzzle(puzzle: Puzzle): void {
  try {
    window.localStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(puzzle))
  } catch {
    // Storage can be unavailable or full; keep playing with the in-memory puzzle.
  }
}

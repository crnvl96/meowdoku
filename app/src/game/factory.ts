import type { BoardSnapshot } from './board'
import { isValidBoardSize } from './board'
import { createCell } from './cell'
import type { Puzzle } from './puzzle'
import { generatePuzzle } from './puzzleGenerator'

export type { Puzzle } from './puzzle'
export { countPuzzleSolutions, parsePuzzle, solvePuzzle } from './puzzle'

export const BOARD_SIZE = 9

function assertValidSize(size: number): void {
  if (!isValidBoardSize(size)) {
    throw new Error(`Invalid board size: ${String(size)}`)
  }
}

export function createPuzzle(size: number, seed?: number): Puzzle {
  assertValidSize(size)
  return generatePuzzle(size, seed)
}

export function createBoard(size: number): BoardSnapshot {
  assertValidSize(size)
  return {
    cells: Array.from({ length: size * size }, () => createCell()),
    size,
  }
}

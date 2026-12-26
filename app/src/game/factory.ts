import type { Cell } from './cell'
import { createCell } from './cell'

export const BOARD_SIZE = 4

export type Difficulty = 'easy' | 'medium' | 'hard'

export type PuzzlePosition = {
  readonly row: number
  readonly col: number
}

export type Puzzle = {
  readonly id: string
  readonly size: number
  readonly regions: ReadonlyArray<number>
  readonly difficulty: Difficulty
  readonly solution: ReadonlyArray<PuzzlePosition>
}

export type BoardCell = Cell

export type BoardSnapshot = {
  readonly size: number
  readonly cells: ReadonlyArray<BoardCell>
}

export type Game = {
  readonly puzzle: Puzzle
  readonly board: BoardSnapshot
}

function assertValidSize(size: number): void {
  if (!Number.isInteger(size) || size <= 0) {
    throw new Error(`Invalid board size: ${String(size)}`)
  }
}

function pickRegionHeight(size: number): number {
  let regionHeight = 1
  for (let candidate = 1; candidate * candidate <= size; candidate += 1) {
    if (size % candidate === 0) {
      regionHeight = candidate
    }
  }
  return regionHeight
}

function createRegions(size: number): Array<number> {
  const regionHeight = pickRegionHeight(size)
  const regionWidth = size / regionHeight
  const regionColumns = size / regionWidth
  const regions: Array<number> = []

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const rowGroup = Math.floor(row / regionHeight)
      const columnGroup = Math.floor(column / regionWidth)
      regions.push(rowGroup * regionColumns + columnGroup)
    }
  }
  return regions
}

function createSolution(
  size: number,
  regions: ReadonlyArray<number>,
): Array<PuzzlePosition> | undefined {
  const columns: Array<number> = []
  const usedColumns = Array.from({ length: size }, () => false)
  const usedRegions = Array.from({ length: size }, () => false)

  const search = (row: number): boolean => {
    if (row === size) {
      return true
    }
    const previousColumn = columns[row - 1]
    const rowRegions = regions.slice(row * size, (row + 1) * size)

    for (const [column, region] of rowRegions.entries()) {
      if (usedColumns[column] === true) {
        continue
      }
      if (previousColumn !== undefined && Math.abs(column - previousColumn) <= 1) {
        continue
      }
      if (usedRegions[region] === true) {
        continue
      }

      usedColumns[column] = true
      usedRegions[region] = true
      columns[row] = column
      if (search(row + 1)) {
        return true
      }
      usedColumns[column] = false
      usedRegions[region] = false
      columns.pop()
    }
    return false
  }

  if (!search(0)) {
    return undefined
  }
  return columns.map((column, row) => ({ col: column, row }))
}

export function createPuzzle(size: number): Puzzle {
  assertValidSize(size)
  const regions = createRegions(size)
  const solution = createSolution(size, regions)
  if (solution === undefined) {
    throw new Error(`No valid puzzle exists for size ${String(size)}`)
  }
  return {
    difficulty: 'easy',
    id: `${String(size)}x${String(size)}-starter`,
    regions,
    size,
    solution,
  }
}

export function createBoard(size: number): BoardSnapshot {
  assertValidSize(size)
  return {
    cells: Array.from({ length: size * size }, () => createCell()),
    size,
  }
}

export function createGame(size: number = BOARD_SIZE): Game {
  const puzzle = createPuzzle(size)
  return {
    board: createBoard(puzzle.size),
    puzzle,
  }
}

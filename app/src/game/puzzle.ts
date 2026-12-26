import { isValidBoardSize } from './board'

export type Puzzle = {
  readonly size: number
  readonly regions: ReadonlyArray<number>
}

// One column per row, in row order.
export type PuzzleSolution = ReadonlyArray<number>

type RawPuzzle = {
  readonly regions?: unknown
  readonly size?: unknown
}

function isRawPuzzle(value: unknown): value is RawPuzzle {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parsePuzzle(value: unknown): Puzzle {
  if (!isRawPuzzle(value)) {
    throw new Error('Invalid puzzle')
  }
  const { regions, size } = value
  if (!isValidBoardSize(size)) {
    throw new Error('Invalid puzzle size')
  }
  if (!Array.isArray(regions) || regions.length !== size * size) {
    throw new Error('Invalid puzzle regions')
  }
  const parsedRegions: Array<number> = []
  const seenRegions = new Set<number>()
  for (const region of regions) {
    if (typeof region !== 'number' || !Number.isInteger(region) || region < 0 || region >= size) {
      throw new Error('Invalid puzzle regions')
    }
    parsedRegions.push(region)
    seenRegions.add(region)
  }
  if (seenRegions.size !== size) {
    throw new Error('Invalid puzzle regions')
  }
  return {
    regions: parsedRegions,
    size,
  }
}

export function solvePuzzle(puzzle: Puzzle, limit = 1): ReadonlyArray<PuzzleSolution> {
  const { regions, size } = puzzle
  const maxSolutions = Math.max(0, Math.floor(limit))
  if (maxSolutions === 0) {
    return []
  }
  const solutions: Array<PuzzleSolution> = []
  const columns = new Array<number>(size).fill(0)
  const usedColumns = new Array<boolean>(size).fill(false)
  const usedRegions = new Array<boolean>(size).fill(false)
  const cellCount = size * size

  const search = (row: number, previousColumn: number): void => {
    if (solutions.length >= maxSolutions) {
      return
    }
    if (row === size) {
      solutions.push(columns.slice())
      return
    }
    const rowStart = row * size
    for (let column = 0; column < size; column += 1) {
      if (usedColumns[column] === true) {
        continue
      }
      if (previousColumn >= 0 && Math.abs(column - previousColumn) <= 1) {
        continue
      }
      const index = rowStart + column
      if (index >= cellCount) {
        continue
      }
      const region = regions[index] as number
      if (usedRegions[region] === true) {
        continue
      }
      usedColumns[column] = true
      usedRegions[region] = true
      columns[row] = column
      search(row + 1, column)
      usedColumns[column] = false
      usedRegions[region] = false
      if (solutions.length >= maxSolutions) {
        return
      }
    }
  }

  search(0, -1)
  return solutions
}

export function countPuzzleSolutions(puzzle: Puzzle, limit = 2): number {
  return solvePuzzle(puzzle, limit).length
}

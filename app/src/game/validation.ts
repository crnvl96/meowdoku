import type { CellState } from './cell'
import { CELL_STATES } from './cell'
import type { BoardSnapshot, Difficulty, Puzzle, PuzzlePosition } from './factory'

const DIFFICULTIES: ReadonlyArray<string> = ['easy', 'medium', 'hard']
const CELL_STATE_VALUES: ReadonlyArray<string> = CELL_STATES

type RawCell = {
  readonly state?: unknown
}

type RawBoard = {
  readonly cells?: unknown
  readonly size?: unknown
}

type RawPosition = {
  readonly col?: unknown
  readonly row?: unknown
}

type RawPuzzle = {
  readonly difficulty?: unknown
  readonly id?: unknown
  readonly regions?: unknown
  readonly size?: unknown
  readonly solution?: unknown
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isUnknownArray(value: unknown): value is ReadonlyArray<unknown> {
  return Array.isArray(value)
}

function isRawCell(value: unknown): value is RawCell {
  return isObject(value)
}

function isRawBoard(value: unknown): value is RawBoard {
  return isObject(value)
}

function isRawPosition(value: unknown): value is RawPosition {
  return isObject(value)
}

function isRawPuzzle(value: unknown): value is RawPuzzle {
  return isObject(value)
}

function isCellState(value: unknown): value is CellState {
  return typeof value === 'string' && CELL_STATE_VALUES.includes(value)
}

export function isValidDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && DIFFICULTIES.includes(value)
}

function isValidPosition(value: unknown, size: number): value is PuzzlePosition {
  if (!isRawPosition(value)) {
    return false
  }
  const { col, row } = value
  return (
    typeof row === 'number' &&
    Number.isInteger(row) &&
    row >= 0 &&
    row < size &&
    typeof col === 'number' &&
    Number.isInteger(col) &&
    col >= 0 &&
    col < size
  )
}

function isValidSolution(
  size: number,
  regions: ReadonlyArray<number>,
  solution: ReadonlyArray<PuzzlePosition>,
): boolean {
  const usedRows = Array.from({ length: size }, () => false)
  const usedColumns = Array.from({ length: size }, () => false)
  const usedRegions = Array.from({ length: size }, () => false)

  for (const [index, position] of solution.entries()) {
    // Positions are bounds-checked and the region map has size² entries.
    const region = regions[position.row * size + position.col] as number
    if (
      usedRows[position.row] === true ||
      usedColumns[position.col] === true ||
      usedRegions[region] === true
    ) {
      return false
    }
    for (const other of solution.slice(0, index)) {
      if (Math.abs(position.row - other.row) <= 1 && Math.abs(position.col - other.col) <= 1) {
        return false
      }
    }
    usedRows[position.row] = true
    usedColumns[position.col] = true
    usedRegions[region] = true
  }
  return true
}

export function isValidPuzzle(value: unknown): value is Puzzle {
  if (!isRawPuzzle(value)) {
    return false
  }
  const { difficulty, id, regions, size, solution } = value
  if (typeof id !== 'string' || id.length === 0) {
    return false
  }
  if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) {
    return false
  }
  if (!isUnknownArray(regions) || regions.length !== size * size) {
    return false
  }

  const seenRegions = Array.from({ length: size }, () => false)
  const parsedRegions: Array<number> = []
  for (const region of regions) {
    if (typeof region !== 'number' || !Number.isInteger(region) || region < 0 || region >= size) {
      return false
    }
    parsedRegions.push(region)
    seenRegions[region] = true
  }
  if (seenRegions.includes(false)) {
    return false
  }

  if (!isValidDifficulty(difficulty)) {
    return false
  }
  if (!isUnknownArray(solution) || solution.length !== size) {
    return false
  }
  const positions: Array<PuzzlePosition> = []
  for (const candidate of solution) {
    if (!isValidPosition(candidate, size)) {
      return false
    }
    positions.push(candidate)
  }
  return isValidSolution(size, parsedRegions, positions)
}

export function isValidBoard(value: unknown): value is BoardSnapshot {
  if (!isRawBoard(value)) {
    return false
  }
  const { cells, size } = value
  if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) {
    return false
  }
  if (!isUnknownArray(cells) || cells.length !== size * size) {
    return false
  }
  return cells.every((cell) => isRawCell(cell) && isCellState(cell.state))
}

import type { BoardSnapshot } from './board'
import { isValidBoardSize } from './board'
import { createCell } from './cell'

export const BOARD_SIZE = 8

export type Puzzle = {
  readonly size: number
  readonly regions: ReadonlyArray<number>
}

function assertValidSize(size: number): void {
  if (!isValidBoardSize(size)) {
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
  const regionColumns = regionHeight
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

export function createPuzzle(size: number): Puzzle {
  assertValidSize(size)
  return {
    regions: createRegions(size),
    size,
  }
}

export function createBoard(size: number): BoardSnapshot {
  assertValidSize(size)
  return {
    cells: Array.from({ length: size * size }, () => createCell()),
    size,
  }
}

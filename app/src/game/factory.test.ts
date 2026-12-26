import { describe, expect, it } from 'vitest'

import {
  BOARD_SIZE,
  countPuzzleSolutions,
  createBoard,
  createPuzzle,
  parsePuzzle,
  solvePuzzle,
} from './factory'
import type { Puzzle, PuzzleSolution } from './puzzle'

function expectConnectedRegions(puzzle: Puzzle): void {
  const { regions, size } = puzzle
  for (let region = 0; region < size; region += 1) {
    const cells: Array<number> = []
    for (const [index, value] of regions.entries()) {
      if (value === region) {
        cells.push(index)
      }
    }
    expect(cells.length).toBeGreaterThan(0)
    const start = cells[0] as number
    const seen = new Set<number>([start])
    const stack = [start]
    while (stack.length > 0) {
      const current = stack.pop() as number
      const row = Math.floor(current / size)
      const column = current % size
      const neighbors: Array<number> = []
      if (row > 0) {
        neighbors.push(current - size)
      }
      if (row < size - 1) {
        neighbors.push(current + size)
      }
      if (column > 0) {
        neighbors.push(current - 1)
      }
      if (column < size - 1) {
        neighbors.push(current + 1)
      }
      for (const neighbor of neighbors) {
        if (regions[neighbor] === region && !seen.has(neighbor)) {
          seen.add(neighbor)
          stack.push(neighbor)
        }
      }
    }
    expect(seen.size).toBe(cells.length)
  }
}

function expectValidSolution(puzzle: Puzzle, solution: PuzzleSolution): void {
  const { regions, size } = puzzle
  expect(solution).toHaveLength(size)
  expect(new Set(solution).size).toBe(size)
  const regionsUsed = new Set<number>()
  for (const [row, column] of solution.entries()) {
    expect(Number.isInteger(column)).toBe(true)
    expect(column).toBeGreaterThanOrEqual(0)
    expect(column).toBeLessThan(size)
    const region = regions[row * size + column] as number
    expect(regionsUsed.has(region)).toBe(false)
    regionsUsed.add(region)
    const previous = solution[row - 1]
    if (previous !== undefined) {
      expect(Math.abs(column - previous)).toBeGreaterThan(1)
    }
  }
  expect(regionsUsed.size).toBe(size)
}

function expectUniquePuzzle(size: number, seed: number): Puzzle {
  const puzzle = createPuzzle(size, seed)
  expect(puzzle.size).toBe(size)
  expect(puzzle.regions).toHaveLength(size * size)
  expect(parsePuzzle(puzzle)).toEqual(puzzle)
  expectConnectedRegions(puzzle)
  expect(countPuzzleSolutions(puzzle, 2)).toBe(1)
  const solutions = solvePuzzle(puzzle, 2)
  expect(solutions).toHaveLength(1)
  expectValidSolution(puzzle, solutions[0] as PuzzleSolution)
  return puzzle
}

describe('factory', (): void => {
  it('uses an 8x8 board by default', (): void => {
    expect(BOARD_SIZE).toBe(8)
  })

  it('generates an unmarked board of the requested size', (): void => {
    expect(createBoard(4)).toEqual({
      cells: Array.from({ length: 16 }, () => ({ state: 'unmarked' })),
      size: 4,
    })
    expect(createBoard(9)).toEqual({
      cells: Array.from({ length: 81 }, () => ({ state: 'unmarked' })),
      size: 9,
    })
  })

  it.each([4, 5, 6, 7, 8, 9])('generates a unique connected puzzle for size %d', (size): void => {
    expectUniquePuzzle(size, size * 17 + 1)
  })

  it('is deterministic for a seed and varies across seeds', (): void => {
    const first = createPuzzle(8, 42)
    expect(createPuzzle(8, 42)).toEqual(first)
    expect(createPuzzle(8, 43)).not.toEqual(first)
  })

  it.each([0, 1, 2, 3, 10, -1, 1.5, Number.NaN])('rejects invalid size %s', (size): void => {
    expect(() => createBoard(size)).toThrow('Invalid board size')
    expect(() => createPuzzle(size)).toThrow('Invalid board size')
  })
})

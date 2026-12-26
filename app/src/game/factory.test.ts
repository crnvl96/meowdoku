import { describe, expect, it } from 'vitest'

import { BOARD_SIZE, createBoard, createGame, createPuzzle } from './factory'

function expectValidPuzzle(size: number): void {
  const puzzle = createPuzzle(size)

  expect(puzzle.id).toBe(`${String(size)}x${String(size)}-starter`)
  expect(puzzle.size).toBe(size)
  expect(puzzle.difficulty).toBe('easy')
  expect(puzzle.regions).toHaveLength(size * size)
  expect(puzzle.solution).toHaveLength(size)

  const regionCounts = Array.from({ length: size }, () => 0)
  for (const region of puzzle.regions) {
    expect(region).toBeGreaterThanOrEqual(0)
    expect(region).toBeLessThan(size)
    regionCounts[region] = (regionCounts[region] ?? 0) + 1
  }
  expect(regionCounts).toEqual(Array.from({ length: size }, () => size))

  const usedColumns = new Set<number>()
  const usedRegions = new Set<number>()
  for (const [row, position] of puzzle.solution.entries()) {
    expect(position.row).toBe(row)
    expect(position.col).toBeGreaterThanOrEqual(0)
    expect(position.col).toBeLessThan(size)
    expect(usedColumns.has(position.col)).toBe(false)
    usedColumns.add(position.col)

    const region = puzzle.regions[position.row * size + position.col]
    expect(region).toBeDefined()
    expect(usedRegions.has(region ?? -1)).toBe(false)
    usedRegions.add(region ?? -1)
  }

  for (const [index, position] of puzzle.solution.entries()) {
    for (const other of puzzle.solution.slice(index + 1)) {
      const touching =
        Math.abs(position.row - other.row) <= 1 && Math.abs(position.col - other.col) <= 1
      expect(touching).toBe(false)
    }
  }
}

describe('factory', (): void => {
  it('uses a 4x4 board by default', (): void => {
    expect(BOARD_SIZE).toBe(4)
    expect(createGame()).toEqual({
      board: createBoard(4),
      puzzle: createPuzzle(4),
    })
  })

  it('generates an unmarked board of the requested size', (): void => {
    expect(createBoard(4)).toEqual({
      cells: Array.from({ length: 16 }, () => ({ state: 'unmarked' })),
      size: 4,
    })
    expect(createBoard(2)).toEqual({
      cells: Array.from({ length: 4 }, () => ({ state: 'unmarked' })),
      size: 2,
    })
  })

  it('generates the 4x4 starter puzzle', (): void => {
    expect(createPuzzle(4)).toEqual({
      difficulty: 'easy',
      id: '4x4-starter',
      regions: [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3],
      size: 4,
      solution: [
        { col: 1, row: 0 },
        { col: 3, row: 1 },
        { col: 0, row: 2 },
        { col: 2, row: 3 },
      ],
    })
  })

  it.each([1, 4, 5, 6, 9])('generates a valid puzzle for size %d', (size): void => {
    expectValidPuzzle(size)
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects invalid size %s', (size): void => {
    expect(() => createBoard(size)).toThrow('Invalid board size')
    expect(() => createPuzzle(size)).toThrow('Invalid board size')
  })

  it.each([2, 3])('reports that no valid puzzle exists for size %d', (size): void => {
    expect(() => createPuzzle(size)).toThrow(`No valid puzzle exists for size ${String(size)}`)
  })
})

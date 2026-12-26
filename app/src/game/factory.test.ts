import { describe, expect, it } from 'vitest'

import { BOARD_SIZE, createBoard, createPuzzle } from './factory'

function expectValidPuzzle(size: number): void {
  const puzzle = createPuzzle(size)

  expect(puzzle.size).toBe(size)
  expect(puzzle.regions).toHaveLength(size * size)

  const regionCounts = Array.from({ length: size }, () => 0)
  for (const region of puzzle.regions) {
    expect(region).toBeGreaterThanOrEqual(0)
    expect(region).toBeLessThan(size)
    regionCounts[region] = (regionCounts[region] ?? 0) + 1
  }
  expect(regionCounts).toEqual(Array.from({ length: size }, () => size))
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

  it('generates the 8x8 starter puzzle', (): void => {
    expect(createPuzzle(8)).toEqual({
      regions: [
        0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 2, 2, 2, 2, 3, 3, 3,
        3, 4, 4, 4, 4, 5, 5, 5, 5, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7, 7, 6, 6, 6, 6, 7, 7,
        7, 7,
      ],
      size: 8,
    })
  })

  it.each([4, 5, 6, 7, 8, 9])('generates regions for size %d', (size): void => {
    expectValidPuzzle(size)
  })

  it.each([0, 1, 2, 3, 10, -1, 1.5, Number.NaN])('rejects invalid size %s', (size): void => {
    expect(() => createBoard(size)).toThrow('Invalid board size')
    expect(() => createPuzzle(size)).toThrow('Invalid board size')
  })
})

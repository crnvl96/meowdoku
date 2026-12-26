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
  it('uses a 4x4 board by default', (): void => {
    expect(BOARD_SIZE).toBe(4)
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
      regions: [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3],
      size: 4,
    })
  })

  it.each([1, 4, 5, 6, 9])('generates regions for size %d', (size): void => {
    expectValidPuzzle(size)
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects invalid size %s', (size): void => {
    expect(() => createBoard(size)).toThrow('Invalid board size')
    expect(() => createPuzzle(size)).toThrow('Invalid board size')
  })
})

import { describe, expect, it } from 'vitest'

import type { Puzzle } from './puzzle'
import { countPuzzleSolutions, parsePuzzle, solvePuzzle } from './puzzle'

const validPuzzle: Puzzle = {
  regions: [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3],
  size: 4,
}

describe('parsePuzzle', (): void => {
  it('parses a valid puzzle', (): void => {
    expect(parsePuzzle(validPuzzle)).toEqual(validPuzzle)
  })

  it.each([
    ['not an object', 'nope', 'Invalid puzzle'],
    ['null', null, 'Invalid puzzle'],
    ['array', [], 'Invalid puzzle'],
    ['size below minimum', { regions: [], size: 3 }, 'Invalid puzzle size'],
    ['size above maximum', { regions: [], size: 10 }, 'Invalid puzzle size'],
    [
      'wrong length',
      { regions: validPuzzle.regions.slice(0, -1), size: 4 },
      'Invalid puzzle regions',
    ],
    [
      'non-integer region',
      { regions: [0.5, ...validPuzzle.regions.slice(1)], size: 4 },
      'Invalid puzzle regions',
    ],
    [
      'region out of range',
      { regions: [4, ...validPuzzle.regions.slice(1)], size: 4 },
      'Invalid puzzle regions',
    ],
    [
      'missing region',
      {
        regions: validPuzzle.regions.map((region) => (region === 3 ? 0 : region)),
        size: 4,
      },
      'Invalid puzzle regions',
    ],
  ])('rejects %s', (_name, payload, message): void => {
    expect(() => parsePuzzle(payload)).toThrow(message)
  })
})

describe('solvePuzzle', (): void => {
  it('finds all solutions up to the requested limit', (): void => {
    const rowRegions: Puzzle = {
      regions: [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3],
      size: 4,
    }

    expect(countPuzzleSolutions(rowRegions, 2)).toBe(2)
    expect(solvePuzzle(rowRegions, 10)).toEqual([
      [1, 3, 0, 2],
      [2, 0, 3, 1],
    ])
    expect(solvePuzzle(rowRegions, 1)).toEqual([[1, 3, 0, 2]])
  })

  it('reports zero solutions when the region constraint cannot be satisfied', (): void => {
    const impossible: Puzzle = {
      regions: new Array<number>(16).fill(0),
      size: 4,
    }

    expect(countPuzzleSolutions(impossible, 2)).toBe(0)
    expect(solvePuzzle(impossible)).toEqual([])
  })

  it('returns no solutions for a non-positive limit', (): void => {
    expect(solvePuzzle(validPuzzle, 0)).toEqual([])
    expect(countPuzzleSolutions(validPuzzle, -1)).toBe(0)
  })
})

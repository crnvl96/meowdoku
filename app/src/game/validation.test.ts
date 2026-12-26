import { describe, expect, it } from 'vitest'

import { createBoard, createPuzzle } from './factory'
import { isValidBoard, isValidDifficulty, isValidPuzzle } from './validation'

const validPuzzle = createPuzzle(4)

describe('isValidDifficulty', (): void => {
  it('accepts known difficulty values', (): void => {
    expect(isValidDifficulty('easy')).toBe(true)
    expect(isValidDifficulty('medium')).toBe(true)
    expect(isValidDifficulty('hard')).toBe(true)
  })

  it('rejects unknown and non-string values', (): void => {
    expect(isValidDifficulty('impossible')).toBe(false)
    expect(isValidDifficulty(null)).toBe(false)
  })
})

describe('isValidPuzzle', (): void => {
  it('accepts a generated puzzle', (): void => {
    expect(isValidPuzzle(validPuzzle)).toBe(true)
  })

  it.each([null, [], 'puzzle'])('rejects non-object value %j', (value): void => {
    expect(isValidPuzzle(value)).toBe(false)
  })

  it('rejects invalid identifiers and sizes', (): void => {
    expect(isValidPuzzle({ ...validPuzzle, id: '' })).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, id: 4 })).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, size: '4' })).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, size: 1.5 })).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, size: 0 })).toBe(false)
  })

  it('rejects invalid region maps', (): void => {
    expect(isValidPuzzle({ ...validPuzzle, regions: 'regions' })).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, regions: [0] })).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        regions: ['0', ...validPuzzle.regions.slice(1)],
      }),
    ).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        regions: [0.5, ...validPuzzle.regions.slice(1)],
      }),
    ).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        regions: [-1, ...validPuzzle.regions.slice(1)],
      }),
    ).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        regions: [4, ...validPuzzle.regions.slice(1)],
      }),
    ).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, regions: Array(16).fill(0) })).toBe(false)
  })

  it('rejects invalid difficulties and solution shapes', (): void => {
    expect(isValidPuzzle({ ...validPuzzle, difficulty: 'impossible' })).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, solution: 'solution' })).toBe(false)
    expect(isValidPuzzle({ ...validPuzzle, solution: [] })).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        solution: [null, ...validPuzzle.solution.slice(1)],
      }),
    ).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        solution: [{ row: -1, col: 0 }, ...validPuzzle.solution.slice(1)],
      }),
    ).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        solution: [{ row: 0, col: 4 }, ...validPuzzle.solution.slice(1)],
      }),
    ).toBe(false)
  })

  it('rejects solutions that reuse a row, column, or region', (): void => {
    expect(
      isValidPuzzle({
        ...validPuzzle,
        solution: validPuzzle.solution.map((position, index) =>
          index === 1 ? { col: position.col, row: 0 } : position,
        ),
      }),
    ).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        solution: validPuzzle.solution.map((position, index) =>
          index === 1 ? { col: 1, row: position.row } : position,
        ),
      }),
    ).toBe(false)
    expect(
      isValidPuzzle({
        ...validPuzzle,
        solution: [
          { row: 0, col: 0 },
          { row: 1, col: 1 },
          { row: 2, col: 2 },
          { row: 3, col: 3 },
        ],
      }),
    ).toBe(false)
  })

  it('rejects a solution with touching cats', (): void => {
    expect(
      isValidPuzzle({
        ...validPuzzle,
        solution: [
          { row: 0, col: 1 },
          { row: 1, col: 2 },
          { row: 2, col: 0 },
          { row: 3, col: 3 },
        ],
      }),
    ).toBe(false)
  })
})

describe('isValidBoard', (): void => {
  it('accepts a generated board', (): void => {
    expect(isValidBoard(createBoard(4))).toBe(true)
  })

  it.each([null, [], 'board'])('rejects non-object value %j', (value): void => {
    expect(isValidBoard(value)).toBe(false)
  })

  it('rejects invalid sizes and cell collections', (): void => {
    expect(isValidBoard({ cells: [], size: '4' })).toBe(false)
    expect(isValidBoard({ cells: [], size: 1.5 })).toBe(false)
    expect(isValidBoard({ cells: [], size: 0 })).toBe(false)
    expect(isValidBoard({ cells: 'cells', size: 1 })).toBe(false)
    expect(isValidBoard({ cells: [], size: 1 })).toBe(false)
    expect(isValidBoard({ cells: [null], size: 1 })).toBe(false)
    expect(isValidBoard({ cells: [{ state: 'sleeping' }], size: 1 })).toBe(false)
  })
})

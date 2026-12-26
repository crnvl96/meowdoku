import { describe, expect, it } from 'vitest'

import type { BoardSnapshot, Puzzle } from './factory'
import { createBoard, createPuzzle } from './factory'
import { evaluateRules, isSolved } from './ruleset'

const puzzle = createPuzzle(4)

function boardWithCats(
  ...positions: ReadonlyArray<readonly [row: number, col: number]>
): BoardSnapshot {
  const cells = createBoard(4).cells.map((cell) => ({ ...cell }))
  for (const [row, col] of positions) {
    cells[row * 4 + col] = { state: 'occupied' }
  }
  return { cells, size: 4 }
}

describe('evaluateRules', (): void => {
  it('returns no violations for invalid board-puzzle pairs', (): void => {
    const invalidBoard = { cells: [], size: 1.5 }
    const shortBoard = { cells: [], size: 1 }
    const shortRegionsPuzzle: Puzzle = { ...puzzle, regions: [] }

    expect(evaluateRules(invalidBoard, puzzle)).toEqual([])
    expect(evaluateRules({ cells: [], size: 0 }, puzzle)).toEqual([])
    expect(evaluateRules(shortBoard, createPuzzle(1))).toEqual([])
    expect(evaluateRules(createBoard(4), shortRegionsPuzzle)).toEqual([])
    expect(evaluateRules(createBoard(1), puzzle)).toEqual([])
  })

  it('reports violations in row, column, region, touching order', (): void => {
    const board = boardWithCats([0, 1], [0, 3], [1, 3])
    const violations = evaluateRules(board, puzzle)

    expect(violations.map((violation) => violation.rule)).toEqual([
      'row',
      'column',
      'region',
      'touching',
    ])
  })
})

describe('isSolved', (): void => {
  it('rejects invalid or mismatched board-puzzle pairs', (): void => {
    expect(isSolved({ cells: [], size: 0 }, puzzle)).toBe(false)
    expect(isSolved(createBoard(1), puzzle)).toBe(false)
  })

  it('requires exactly one cat per row and no violations', (): void => {
    expect(isSolved(boardWithCats([0, 1], [1, 3], [2, 0]), puzzle)).toBe(false)
    expect(isSolved(boardWithCats([0, 0], [1, 1], [2, 2], [3, 3]), puzzle)).toBe(false)
  })
})

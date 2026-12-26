import { describe, expect, it } from 'vitest'

import type { BoardSnapshot } from './board'
import type { Puzzle } from './factory'
import { createBoard } from './factory'
import { evaluateBoard } from './ruleset'

const size = 4
const puzzle: Puzzle = {
  regions: [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3],
  size,
}
const invalidEvaluation = { occupiedCount: 0, solved: false, violations: [] }

function boardWithCats(
  ...positions: ReadonlyArray<readonly [row: number, col: number]>
): BoardSnapshot {
  const cells = createBoard(size).cells.map((cell) => ({ ...cell }))
  for (const [row, col] of positions) {
    cells[row * size + col] = { state: 'occupied' }
  }
  return { cells, size }
}

const solvedBoard = boardWithCats([0, 1], [1, 3], [2, 0], [3, 2])

describe('evaluateBoard', (): void => {
  it('rejects invalid board-puzzle pairs even when the board looks solved', (): void => {
    const wrongSizePuzzle: Puzzle = { ...puzzle, size: 3 }
    const shortRegionsPuzzle: Puzzle = { ...puzzle, regions: puzzle.regions.slice(0, -1) }

    expect(evaluateBoard({ cells: [], size: 0 }, { regions: [], size: 0 })).toEqual(
      invalidEvaluation,
    )
    expect(evaluateBoard(solvedBoard, wrongSizePuzzle)).toEqual(invalidEvaluation)
    expect(evaluateBoard(solvedBoard, shortRegionsPuzzle)).toEqual(invalidEvaluation)
    expect(evaluateBoard({ cells: solvedBoard.cells.slice(0, -1), size }, puzzle)).toEqual(
      invalidEvaluation,
    )
  })

  it('reports violations in row, column, region, touching order', (): void => {
    const board = boardWithCats([0, 1], [0, 3], [1, 3])
    const { violations } = evaluateBoard(board, puzzle)

    expect(violations.map((violation) => violation.rule)).toEqual([
      'row',
      'column',
      'region',
      'touching',
    ])
  })

  it('marks a board solved only with one cat per row, column, region, and no touching cats', (): void => {
    expect(evaluateBoard(solvedBoard, puzzle)).toEqual({
      occupiedCount: 4,
      solved: true,
      violations: [],
    })
    expect(evaluateBoard(boardWithCats([0, 1], [1, 3], [2, 0]), puzzle).solved).toBe(false)
    expect(evaluateBoard(boardWithCats([0, 0], [1, 1], [2, 2], [3, 3]), puzzle).solved).toBe(false)
  })
})

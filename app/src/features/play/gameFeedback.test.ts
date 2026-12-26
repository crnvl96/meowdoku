import { describe, expect, it } from 'vitest'

import type { BoardSnapshot } from '../../game/board'
import { createBoard } from '../../game/factory'
import type { Puzzle } from '../../game/factory'
import { GAME_STATUS_KINDS, getGameFeedback } from './gameFeedback'

const puzzle: Puzzle = {
  regions: [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3],
  size: 4,
}
const size = 4

function boardWithCats(
  positions: ReadonlyArray<readonly [row: number, col: number]>,
): BoardSnapshot {
  const cells = createBoard(size).cells.map((cell) => ({ ...cell }))
  for (const [row, col] of positions) {
    cells[row * size + col] = { state: 'occupied' }
  }
  return { cells, size }
}

describe('getGameFeedback', (): void => {
  it('defines the explicit game status kinds', (): void => {
    expect(GAME_STATUS_KINDS).toEqual(['playing', 'violation', 'solved'])
  })

  it('reports progress on an empty or partial board', (): void => {
    const empty = getGameFeedback(createBoard(size), puzzle)
    expect([...empty.invalidCells]).toEqual([])
    expect(empty.status).toEqual({ kind: 'playing', message: '0 of 4 cats placed.' })

    const partial = getGameFeedback(boardWithCats([[0, 1]]), puzzle)
    expect(partial.status).toEqual({ kind: 'playing', message: '1 of 4 cats placed.' })
  })

  it.each([
    {
      board: boardWithCats([
        [0, 1],
        [0, 3],
      ]),
      invalid: [1, 3],
      message: 'Two cats cannot share a row.',
    },
    {
      board: boardWithCats([
        [0, 1],
        [2, 1],
      ]),
      invalid: [1, 9],
      message: 'Two cats cannot share a column.',
    },
    {
      board: boardWithCats([
        [0, 0],
        [2, 2],
      ]),
      invalid: [0, 10],
      message: 'Each colored region can hold only one cat.',
      customPuzzle: {
        ...puzzle,
        regions: [0, 1, 1, 1, 1, 2, 2, 2, 1, 2, 0, 2, 3, 3, 3, 3],
      },
    },
    {
      board: boardWithCats([
        [1, 1],
        [2, 2],
      ]),
      invalid: [5, 10],
      message: 'Cats cannot touch, not even diagonally.',
    },
  ])(
    'reports the violated rule and marks offending cats',
    ({ board, customPuzzle, invalid, message }): void => {
      const feedback = getGameFeedback(board, customPuzzle ?? puzzle)

      expect([...feedback.invalidCells]).toEqual(invalid)
      expect(feedback.status).toEqual({ kind: 'violation', message })
    },
  )

  it('summarizes multiple rule breaks', (): void => {
    const feedback = getGameFeedback(
      boardWithCats([
        [0, 0],
        [0, 1],
      ]),
      puzzle,
    )

    expect(feedback.status).toEqual({
      kind: 'violation',
      message: 'Two cats cannot share a row. (3 rule breaks)',
    })
  })

  it('recognizes a solved board', (): void => {
    const feedback = getGameFeedback(
      boardWithCats([
        [0, 1],
        [1, 3],
        [2, 0],
        [3, 2],
      ]),
      puzzle,
    )

    expect([...feedback.invalidCells]).toEqual([])
    expect(feedback.status).toEqual({
      kind: 'solved',
      message: 'Puzzle solved! Every row, column, and region has one cat.',
    })
  })
})

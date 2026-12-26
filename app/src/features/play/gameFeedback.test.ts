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
    expect(GAME_STATUS_KINDS).toEqual(['playing', 'solved'])
  })

  it('reports filled regions on an empty or partial board', (): void => {
    const empty = getGameFeedback(createBoard(size), puzzle)
    expect([...empty.invalidCells]).toEqual([])
    expect([...empty.filledRegions]).toEqual([])
    expect(empty.status).toEqual({ kind: 'playing' })

    const partial = getGameFeedback(boardWithCats([[0, 1]]), puzzle)
    expect([...partial.filledRegions]).toEqual([0])
    expect(partial.status).toEqual({ kind: 'playing' })
  })

  it.each([
    {
      board: boardWithCats([
        [0, 1],
        [0, 3],
      ]),
      filled: [0, 1],
      invalid: [1, 3],
    },
    {
      board: boardWithCats([
        [0, 1],
        [2, 1],
      ]),
      filled: [0, 2],
      invalid: [1, 9],
    },
    {
      board: boardWithCats([
        [0, 0],
        [2, 2],
      ]),
      customPuzzle: {
        ...puzzle,
        regions: [0, 1, 1, 1, 1, 2, 2, 2, 1, 2, 0, 2, 3, 3, 3, 3],
      },
      filled: [0],
      invalid: [0, 10],
    },
    {
      board: boardWithCats([
        [1, 1],
        [2, 2],
      ]),
      filled: [0, 3],
      invalid: [5, 10],
    },
  ])(
    'marks offending cats and filled regions while keeping the playing status',
    ({ board, customPuzzle, filled, invalid }): void => {
      const feedback = getGameFeedback(board, customPuzzle ?? puzzle)

      expect([...feedback.filledRegions]).toEqual(filled)
      expect([...feedback.invalidCells]).toEqual(invalid)
      expect(feedback.status).toEqual({ kind: 'playing' })
    },
  )

  it('marks every offending cat across multiple rule breaks', (): void => {
    const feedback = getGameFeedback(
      boardWithCats([
        [0, 0],
        [0, 1],
      ]),
      puzzle,
    )

    expect([...feedback.filledRegions]).toEqual([0])
    expect([...feedback.invalidCells]).toEqual([0, 1])
    expect(feedback.status).toEqual({ kind: 'playing' })
  })

  it('ignores occupied cells when the board and puzzle do not match', (): void => {
    const feedback = getGameFeedback(
      {
        cells: [{ state: 'occupied' }],
        size: 1,
      },
      puzzle,
    )

    expect([...feedback.filledRegions]).toEqual([])
    expect(feedback.status).toEqual({ kind: 'playing' })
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

    expect([...feedback.filledRegions]).toEqual([0, 1, 2, 3])
    expect([...feedback.invalidCells]).toEqual([])
    expect(feedback.status).toEqual({
      kind: 'solved',
      message: 'Puzzle solved! Every row, column, and region has one cat.',
    })
  })
})

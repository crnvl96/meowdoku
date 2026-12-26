import type { BoardSnapshot } from '../../game/board'
import type { Puzzle } from '../../game/factory'
import type { BoardEvaluation } from '../../game/ruleset'
import { evaluateBoard } from '../../game/ruleset'

export const GAME_STATUS_KINDS = ['playing', 'solved'] as const

export type GameStatusKind = (typeof GAME_STATUS_KINDS)[number]

export type GameStatus =
  | { readonly kind: 'playing'; readonly message: string }
  | { readonly kind: 'solved'; readonly message: string }

export type GameFeedback = {
  readonly invalidCells: ReadonlySet<number>
  readonly status: GameStatus
}

function createStatus(evaluation: BoardEvaluation, size: number): GameStatus {
  const { occupiedCount, solved } = evaluation
  if (solved) {
    return {
      kind: 'solved',
      message: 'Puzzle solved! Every row, column, and region has one cat.',
    }
  }
  return {
    kind: 'playing',
    message: `${String(occupiedCount)} of ${String(size)} cats placed.`,
  }
}

export function getGameFeedback(board: BoardSnapshot, puzzle: Puzzle): GameFeedback {
  const evaluation = evaluateBoard(board, puzzle)
  const invalidCells = new Set<number>()
  for (const violation of evaluation.violations) {
    for (const index of violation.cells) {
      invalidCells.add(index)
    }
  }

  return {
    invalidCells,
    status: createStatus(evaluation, puzzle.size),
  }
}

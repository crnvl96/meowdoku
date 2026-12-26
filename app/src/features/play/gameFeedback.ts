import type { BoardSnapshot } from '../../game/board'
import { isValidBoardSize } from '../../game/board'
import type { Puzzle } from '../../game/factory'
import type { BoardEvaluation } from '../../game/ruleset'
import { evaluateBoard } from '../../game/ruleset'

export const GAME_STATUS_KINDS = ['playing', 'solved'] as const

export type GameStatusKind = (typeof GAME_STATUS_KINDS)[number]

export type GameStatus =
  | { readonly kind: 'playing' }
  | { readonly kind: 'solved'; readonly message: string }

export type GameFeedback = {
  readonly filledRegions: ReadonlySet<number>
  readonly invalidCells: ReadonlySet<number>
  readonly status: GameStatus
}

function createStatus(evaluation: BoardEvaluation): GameStatus {
  if (evaluation.solved) {
    return {
      kind: 'solved',
      message: 'Puzzle solved! Every row, column, and region has one cat.',
    }
  }
  return { kind: 'playing' }
}

function getFilledRegions(board: BoardSnapshot, puzzle: Puzzle): ReadonlySet<number> {
  const filledRegions = new Set<number>()
  if (
    !isValidBoardSize(board.size) ||
    board.size !== puzzle.size ||
    board.cells.length !== board.size * board.size ||
    puzzle.regions.length !== board.size * board.size
  ) {
    return filledRegions
  }
  for (const [index, cell] of board.cells.entries()) {
    if (cell.state !== 'occupied') {
      continue
    }
    const region = puzzle.regions[index]
    if (region !== undefined && region >= 0 && region < puzzle.size) {
      filledRegions.add(region)
    }
  }
  return filledRegions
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
    filledRegions: getFilledRegions(board, puzzle),
    invalidCells,
    status: createStatus(evaluation),
  }
}

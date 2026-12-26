import type { BoardSnapshot } from '../../game/board'
import type { Puzzle } from '../../game/factory'
import type { BoardEvaluation, RuleName } from '../../game/ruleset'
import { evaluateBoard } from '../../game/ruleset'

export const GAME_STATUS_KINDS = ['playing', 'violation', 'solved'] as const

export type GameStatusKind = (typeof GAME_STATUS_KINDS)[number]

export type GameStatus =
  | { readonly kind: 'playing'; readonly message: string }
  | { readonly kind: 'violation'; readonly message: string }
  | { readonly kind: 'solved'; readonly message: string }

export type GameFeedback = {
  readonly invalidCells: ReadonlySet<number>
  readonly status: GameStatus
}

const violationMessages: Record<RuleName, string> = {
  column: 'Two cats cannot share a column.',
  region: 'Each colored region can hold only one cat.',
  row: 'Two cats cannot share a row.',
  touching: 'Cats cannot touch, not even diagonally.',
}

function createStatus(evaluation: BoardEvaluation, size: number): GameStatus {
  const { occupiedCount, solved, violations } = evaluation
  if (solved) {
    return {
      kind: 'solved',
      message: 'Puzzle solved! Every row, column, and region has one cat.',
    }
  }
  const firstViolation = violations[0]
  if (firstViolation === undefined) {
    return {
      kind: 'playing',
      message: `${String(occupiedCount)} of ${String(size)} cats placed.`,
    }
  }
  const message = violationMessages[firstViolation.rule]
  return {
    kind: 'violation',
    message:
      violations.length === 1 ? message : `${message} (${String(violations.length)} rule breaks)`,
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

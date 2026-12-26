import type { BoardSnapshot, Puzzle } from '../../game/factory'
import type { RuleName, Violation } from '../../game/ruleset'
import { evaluateRules, isSolved } from '../../game/ruleset'

export type GameStatusKind = 'playing' | 'violation' | 'solved'

export type GameStatus = {
  readonly kind: GameStatusKind
  readonly message: string
}

export type GameFeedback = {
  readonly invalidCells: ReadonlySet<number>
  readonly solved: boolean
  readonly status: GameStatus
  readonly violations: ReadonlyArray<Violation>
}

const violationMessages: Record<RuleName, string> = {
  column: 'Two cats cannot share a column.',
  region: 'Each colored region can hold only one cat.',
  row: 'Two cats cannot share a row.',
  touching: 'Cats cannot touch, not even diagonally.',
}

function createStatus(
  solved: boolean,
  violations: ReadonlyArray<Violation>,
  occupiedCount: number,
  size: number,
): GameStatus {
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
  const violations = evaluateRules(board, puzzle)
  const solved = isSolved(board, puzzle)
  const invalidCells = new Set<number>()
  for (const violation of violations) {
    for (const position of violation.cells) {
      invalidCells.add(position.row * board.size + position.col)
    }
  }
  const occupiedCount = board.cells.filter((cell) => cell.state === 'occupied').length

  return {
    invalidCells,
    solved,
    status: createStatus(solved, violations, occupiedCount, puzzle.size),
    violations,
  }
}

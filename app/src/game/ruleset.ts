import type { BoardPosition, BoardSnapshot } from './board'
import { cellPosition, isValidBoardSize } from './board'
import type { Puzzle } from './factory'

export type RuleName = 'row' | 'column' | 'region' | 'touching'

export type Violation = {
  readonly rule: RuleName
  readonly cells: readonly [number, number]
}

export type BoardEvaluation = {
  readonly occupiedCount: number
  readonly solved: boolean
  readonly violations: ReadonlyArray<Violation>
}

type OccupiedCell = BoardPosition & {
  readonly index: number
  readonly region: number
}

function hasValidBoardPuzzlePair(board: BoardSnapshot, puzzle: Puzzle): boolean {
  const { size } = board
  if (!isValidBoardSize(size) || size !== puzzle.size) {
    return false
  }
  const expectedCells = size * size
  return board.cells.length === expectedCells && puzzle.regions.length === expectedCells
}

function occupiedCells(board: BoardSnapshot, puzzle: Puzzle): Array<OccupiedCell> {
  const cells: Array<OccupiedCell> = []
  for (const [index, cell] of board.cells.entries()) {
    if (cell.state === 'occupied') {
      cells.push({
        ...cellPosition(index, board.size),
        index,
        region: puzzle.regions[index] as number,
      })
    }
  }
  return cells
}

function appendPairViolations(
  violations: Array<Violation>,
  rule: RuleName,
  cells: ReadonlyArray<OccupiedCell>,
  matches: (first: OccupiedCell, second: OccupiedCell) => boolean,
): void {
  for (const [index, first] of cells.entries()) {
    for (const second of cells.slice(index + 1)) {
      if (matches(first, second)) {
        violations.push({ cells: [first.index, second.index], rule })
      }
    }
  }
}

export function evaluateBoard(board: BoardSnapshot, puzzle: Puzzle): BoardEvaluation {
  if (!hasValidBoardPuzzlePair(board, puzzle)) {
    return { occupiedCount: 0, solved: false, violations: [] }
  }
  const cells = occupiedCells(board, puzzle)
  const violations: Array<Violation> = []

  appendPairViolations(violations, 'row', cells, (first, second) => first.row === second.row)
  appendPairViolations(violations, 'column', cells, (first, second) => first.col === second.col)
  appendPairViolations(
    violations,
    'region',
    cells,
    (first, second) => first.region === second.region,
  )
  appendPairViolations(
    violations,
    'touching',
    cells,
    (first, second) =>
      Math.abs(first.row - second.row) <= 1 && Math.abs(first.col - second.col) <= 1,
  )
  return {
    occupiedCount: cells.length,
    solved: cells.length === puzzle.size && violations.length === 0,
    violations,
  }
}

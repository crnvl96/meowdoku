import type { BoardSnapshot, Puzzle, PuzzlePosition } from './factory'

export type RuleName = 'row' | 'column' | 'region' | 'touching'

export type Violation = {
  readonly rule: RuleName
  readonly cells: readonly [PuzzlePosition, PuzzlePosition]
}

function hasValidBoardPuzzlePair(board: BoardSnapshot, puzzle: Puzzle): boolean {
  const { size } = board
  if (!Number.isInteger(size) || size <= 0 || size !== puzzle.size) {
    return false
  }
  const expectedCells = size * size
  return board.cells.length === expectedCells && puzzle.regions.length === expectedCells
}

function occupiedPositions(board: BoardSnapshot): Array<PuzzlePosition> {
  const positions: Array<PuzzlePosition> = []
  for (const [index, cell] of board.cells.entries()) {
    if (cell.state === 'occupied') {
      positions.push({
        col: index % board.size,
        row: Math.floor(index / board.size),
      })
    }
  }
  return positions
}

function appendPairViolations(
  violations: Array<Violation>,
  rule: RuleName,
  positions: ReadonlyArray<PuzzlePosition>,
  matches: (first: PuzzlePosition, second: PuzzlePosition) => boolean,
): void {
  for (const [index, first] of positions.entries()) {
    for (const second of positions.slice(index + 1)) {
      if (matches(first, second)) {
        violations.push({ cells: [first, second], rule })
      }
    }
  }
}

export function evaluateRules(board: BoardSnapshot, puzzle: Puzzle): Array<Violation> {
  if (!hasValidBoardPuzzlePair(board, puzzle)) {
    return []
  }
  const positions = occupiedPositions(board)
  const violations: Array<Violation> = []

  appendPairViolations(violations, 'row', positions, (first, second) => first.row === second.row)
  appendPairViolations(violations, 'column', positions, (first, second) => first.col === second.col)
  appendPairViolations(violations, 'region', positions, (first, second) => {
    const firstRegion = puzzle.regions[first.row * board.size + first.col]
    const secondRegion = puzzle.regions[second.row * board.size + second.col]
    return firstRegion === secondRegion
  })
  appendPairViolations(
    violations,
    'touching',
    positions,
    (first, second) =>
      Math.abs(first.row - second.row) <= 1 && Math.abs(first.col - second.col) <= 1,
  )
  return violations
}

export function isSolved(board: BoardSnapshot, puzzle: Puzzle): boolean {
  if (!hasValidBoardPuzzlePair(board, puzzle)) {
    return false
  }
  if (occupiedPositions(board).length !== puzzle.size) {
    return false
  }
  return evaluateRules(board, puzzle).length === 0
}

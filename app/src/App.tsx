import type { ReactElement } from 'react'
import { useEffect, useRef, useState } from 'react'

import type { BoardSnapshot } from './api/board'
import { loadBoard, saveBoard } from './api/board'
import { Cell } from './components/Cell/Cell'
import { nextCellState } from './game/cell'
import { BOARD_SIZE, createBoard, createPuzzle } from './game/factory'
import type { RuleName } from './game/ruleset'
import { evaluateRules, isSolved } from './game/ruleset'

import styles from './App.module.css'

const violationMessages: Record<RuleName, string> = {
  column: 'Two cats cannot share a column.',
  region: 'Each colored region can hold only one cat.',
  row: 'Two cats cannot share a row.',
  touching: 'Cats cannot touch, not even diagonally.',
}

function App(): ReactElement {
  const [puzzle] = useState(() => createPuzzle(BOARD_SIZE))
  const [board, setBoard] = useState<BoardSnapshot>(() => createBoard(puzzle.size))
  const hasEdited = useRef(false)

  useEffect(() => {
    let active = true
    void loadBoard()
      .then((loaded) => {
        if (!active || hasEdited.current) {
          return
        }
        setBoard({ cells: loaded.cells, size: loaded.size })
      })
      .catch(() => {
        // Keep the local board playable if the server cannot be reached.
      })
    return () => {
      active = false
    }
  }, [])

  const handlePress = (index: number): void => {
    hasEdited.current = true
    const cells = board.cells.map((cell, cellIndex) =>
      cellIndex === index ? { state: nextCellState(cell.state) } : cell,
    )
    const nextBoard: BoardSnapshot = { cells, size: board.size }
    setBoard(nextBoard)
    void saveBoard(nextBoard).catch(() => {
      // Keep the local marks when saving fails.
    })
  }

  const violations = evaluateRules(board, puzzle)
  const solved = isSolved(board, puzzle)
  const invalidIndices = new Set<number>()
  for (const violation of violations) {
    for (const position of violation.cells) {
      invalidIndices.add(position.row * board.size + position.col)
    }
  }
  const occupiedCount = board.cells.filter((cell) => cell.state === 'occupied').length
  const firstViolation = violations[0]
  const status = solved
    ? 'Puzzle solved! Every row, column, and region has one cat.'
    : firstViolation === undefined
      ? `${String(occupiedCount)} of ${String(puzzle.size)} cats placed.`
      : violations.length === 1
        ? violationMessages[firstViolation.rule]
        : `${violationMessages[firstViolation.rule]} (${String(violations.length)} rule breaks)`
  const statusKind = solved ? 'solved' : firstViolation === undefined ? 'playing' : 'violation'

  return (
    <main className={styles['app']}>
      <h1 className={styles['visuallyHidden']}>Meowdoku</h1>
      <div
        className={styles['board']}
        style={{ gridTemplateColumns: `repeat(${String(board.size)}, minmax(0, 1fr))` }}
      >
        {board.cells.map((cell, index) => {
          const row = Math.floor(index / board.size) + 1
          const column = (index % board.size) + 1
          const label = `Row ${String(row)}, column ${String(column)}`
          return (
            <Cell
              invalid={invalidIndices.has(index)}
              key={label}
              label={label}
              onPress={() => {
                handlePress(index)
              }}
              region={puzzle.regions[index]}
              state={cell.state}
            />
          )
        })}
      </div>
      <p aria-live="polite" className={styles['status']} data-status={statusKind} role="status">
        {status}
      </p>
    </main>
  )
}

export default App

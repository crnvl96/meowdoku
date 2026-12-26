import type { ReactElement } from 'react'
import { useEffect, useRef, useState } from 'react'

import type { BoardSnapshot } from './api/board'
import { loadBoard, saveBoard } from './api/board'
import { Cell } from './components/Cell/Cell'
import { createCell, nextCellState } from './game/cell'

import styles from './App.module.css'

const DEFAULT_BOARD_SIZE = 4

function createBoard(size: number): BoardSnapshot {
  return {
    cells: Array.from({ length: size * size }, () => createCell()),
    size,
  }
}

function App(): ReactElement {
  const [board, setBoard] = useState<BoardSnapshot>(() => createBoard(DEFAULT_BOARD_SIZE))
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
              key={label}
              label={label}
              onPress={() => {
                handlePress(index)
              }}
              state={cell.state}
            />
          )
        })}
      </div>
    </main>
  )
}

export default App

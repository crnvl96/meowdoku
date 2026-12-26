import type { ReactElement } from 'react'
import { useEffect, useRef, useState } from 'react'

import { loadBoard, saveBoard } from './api/board'
import { Cell } from './components/Cell/Cell'
import type { Cell as CellModel } from './game/cell'
import { createCell, nextCellState } from './game/cell'

import styles from './App.module.css'

function App(): ReactElement {
  const [cell, setCell] = useState<CellModel>(createCell)
  const [size, setSize] = useState(1)
  const hasEdited = useRef(false)

  useEffect(() => {
    let active = true
    void loadBoard()
      .then((board) => {
        if (!active || hasEdited.current) {
          return
        }
        setSize(board.size)
        const firstCell = board.cells[0]
        if (firstCell !== undefined) {
          setCell({ state: firstCell.state })
        }
      })
      .catch(() => {
        // Keep the local cell playable if the server cannot be reached.
      })
    return () => {
      active = false
    }
  }, [])

  const handlePress = (): void => {
    hasEdited.current = true
    const nextState = nextCellState(cell.state)
    setCell({ state: nextState })
    void saveBoard({ cells: [{ state: nextState }], size }).catch(() => {
      // Keep the local mark when saving fails.
    })
  }

  return (
    <main className={styles['app']}>
      <h1 className={styles['visuallyHidden']}>Meowdoku</h1>
      <div className={styles['cellFrame']}>
        <Cell onPress={handlePress} state={cell.state} />
      </div>
    </main>
  )
}

export default App

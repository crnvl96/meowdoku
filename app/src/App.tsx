import type { ReactElement } from 'react'
import { useState } from 'react'

import { Cell } from './components/Cell/Cell'
import type { Cell as CellModel, CellState } from './game/cell'
import { createCell, nextCellState } from './game/cell'

import styles from './App.module.css'

const stateLabels: Record<CellState, string> = {
  excluded: 'X',
  occupied: 'Cat',
  unmarked: 'Empty',
}

function App(): ReactElement {
  const [cell, setCell] = useState<CellModel>(createCell)

  const handlePress = (): void => {
    setCell((current) => ({ state: nextCellState(current.state) }))
  }

  return (
    <main className={styles['app']}>
      <div className={styles['content']}>
        <header className={styles['header']}>
          <h1 className={styles['title']}>Meowdoku</h1>
          <p className={styles['tagline']}>One cat per row, column and region.</p>
        </header>

        <section aria-labelledby="cell-state-title" className={styles['showcase']}>
          <h2 className={styles['sectionTitle']} id="cell-state-title">
            Cell
          </h2>
          <div className={styles['stage']}>
            <div className={styles['cellFrame']}>
              <Cell onPress={handlePress} state={cell.state} />
            </div>
            <span aria-live="polite" className={styles['stateLabel']}>
              {stateLabels[cell.state]}
            </span>
            <span className={styles['hint']}>Tap to cycle</span>
          </div>
        </section>
      </div>
    </main>
  )
}

export default App

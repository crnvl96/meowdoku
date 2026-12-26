import type { ReactElement } from 'react'
import { useState } from 'react'

import { Cell } from './components/Cell/Cell'
import type { Cell as CellModel } from './game/cell'
import { createCell, nextCellState } from './game/cell'

import styles from './App.module.css'

function App(): ReactElement {
  const [cell, setCell] = useState<CellModel>(createCell)

  const handlePress = (): void => {
    setCell((current) => ({ state: nextCellState(current.state) }))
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
